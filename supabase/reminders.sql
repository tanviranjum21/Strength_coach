-- Reminders on the phone and by email. Run in Supabase after schema.sql: SQL Editor, paste, Run. Safe to run again.
-- Every 5 minutes the database looks for people whose workout starts within 30 minutes, and for people who want a nudge
-- in the morning, before their streak ends in the evening, or before bedtime.
-- Phone notifications work as soon as this has run. Emails also need private.setup_email(), further down.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Which day each person was last emailed about, and the code in their "stop" link. Not reachable from the website.
create table if not exists private.reminder_log (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  last_for date,
  stopped_at timestamptz
);
alter table private.reminder_log add column if not exists push_last_for date;
alter table private.reminder_log add column if not exists push_test_at timestamptz;
-- The last day of each kind of nudge, such as {"morning": "2026-01-31"}.
alter table private.reminder_log add column if not exists nudges jsonb not null default '{}';

-- Notifications waiting for api/push.mjs to collect them.
create table if not exists private.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null,
  made_at timestamptz not null default now()
);

-- Days with a finished workout or yoga. Kegels do not count. Same rule as getTrainedDays() in src/domain/training.js.
create or replace function private.trained(uid uuid) returns date[]
language sql stable set search_path = '' as $$
  -- The last eight years are plenty, and keep the work small whatever somebody has saved.
  select coalesce(array_agg(distinct (data->>'date')::date), '{}') from public.entries
  where user_id = uid and data->>'date' between (current_date - 3000)::text and (current_date + 1)::text and (
    (path like 'data/users/' || uid || '/lists/sessions/%' and data->>'status' = 'done')
    or (path like 'data/users/' || uid || '/lists/practice/%' and data->>'kind' = 'yoga'))
$$;

-- Same rule as getWorkoutStreak() in src/domain/streak.js: each training day adds one, rest days are safe, and a chosen day may be done one day late.
create or replace function private.streak(done date[], days int[], since date, today date) returns int
language plpgsql immutable set search_path = '' as $$
declare d date := today; anchor date := today; n int := 0;
begin
  for i in 0..3000 loop
    if d = any (done) then n := n + 1; anchor := d; end if;
    if cardinality(days) > 0 and d >= since then
      if extract(dow from d)::int = any (days) and d <= today - 2 and not d = any (done) and not (d + 1) = any (done) then return n; end if;
      anchor := least(anchor, since);
    elsif anchor - d >= 7 and not d = any (done) then return n;
    end if;
    d := d - 1;
  end loop;
  return n;
end $$;

-- Days with a small step kept.
create or replace function private.steps_kept(uid uuid) returns date[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct (data->>'date')::date), '{}') from public.entries
  where user_id = uid and path like 'data/users/' || uid || '/lists/days/%'
    and data->>'date' between (current_date - 3000)::text and (current_date + 1)::text
    and jsonb_typeof(data->'kept') = 'object' and jsonb_path_exists(data, '$.kept.* ? (@ == true)')
$$;

-- Same rule as getStreak() in src/domain/streak.js: missing one day is fine, two in a row start it again.
create or replace function private.day_streak(uid uuid, r jsonb, today date) returns int
language plpgsql stable set search_path = '' as $$
declare trained date[] := private.trained(uid); steps date[] := private.steps_kept(uid); days int[]; first_day date; d date := today; n int := 0; missed int := 0;
begin
  select coalesce(array_agg(distinct x::int), '{}') into days from jsonb_array_elements_text(coalesce(r->'days', '[]')) x where x ~ '^[0-6]$';
  select min(x) into first_day from unnest(steps) x;
  if first_day is null then return private.streak(trained, days, (r->>'since')::date, today); end if;
  while d >= first_day loop
    if d = any (steps) or d = any (trained) then n := n + 1; missed := 0;
    elsif d <> today then
      missed := missed + 1;
      if missed = 2 then return n; end if;
    end if;
    d := d - 1;
  end loop;
  return n + private.streak(trained, days, (r->>'since')::date, first_day - 1);
end $$;

-- What one person should be sent at a given moment, or no row. The channel is 'email' or 'push'.
drop function if exists private.reminder_for(uuid, timestamptz);
create or replace function private.reminder_for(uid uuid, at timestamptz, channel text)
returns table (for_day date, subject text, headline text, body text)
language plpgsql stable set search_path = '' as $$
declare
  p jsonb; r jsonb; l private.reminder_log; who text; days int[]; t time; now_l timestamp; today date; on_at timestamptz;
  done date[]; n int; d date; last_sent date; start_l timestamp; hit boolean := false; nd int; k int; w text; clock text; runs text;
begin
  select data into p from public.entries where user_id = uid and path = 'data/users/' || uid || '/profile';
  r := p->'rem';
  if r is null then return; end if;
  if channel = 'email' and (r->>'email') is distinct from 'true' then return; end if;
  if channel = 'push' and (r->>'push') is distinct from 'true' then return; end if;
  if p->>'train' = 'none' then return; end if;
  -- Lifting is on hold until they see a doctor, so never urge them to train.
  if (p->>'hold') = 'true' then return; end if;
  select * into l from private.reminder_log where user_id = uid;
  on_at := least(to_timestamp((r->>case channel when 'push' then 'pushAt' else 'at' end)::bigint / 1000.0), at);
  if channel = 'email' and l.stopped_at >= on_at then return; end if;
  last_sent := case channel when 'push' then l.push_last_for else l.last_for end;
  select array_agg(distinct x::int) into days from jsonb_array_elements_text(r->'days') x where x ~ '^[0-6]$';
  if days is null then return; end if;
  t := (r->>'time')::time; now_l := at at time zone (r->>'tz'); today := now_l::date;
  -- Most people are not due, so look at the clock before reading anybody's log.
  if not exists (select 1 from unnest(array[today, today + 1]) x where now_l >= x + t - interval '30 minutes' and now_l < x + t + interval '15 minutes') then return; end if;
  done := private.trained(uid);
  -- Three quiet weeks: stop writing until they train or switch reminders on again.
  if greatest((select max(x) from unnest(done) x), on_at::date) < today - 21 then return; end if;
  n := private.day_streak(uid, r, today);
  foreach d in array array[today, today + 1] loop
    start_l := d + t;
    if now_l < start_l - interval '30 minutes' or now_l >= start_l + interval '15 minutes' or last_sent >= d or d = any (done) then continue; end if;
    if extract(dow from d)::int = any (days) then hit := true; exit; end if;
  end loop;
  if not hit then return; end if;

  -- Only letters, spaces, hyphens and apostrophes, so a name cannot carry a link or markup into the email.
  select left(trim(regexp_replace(coalesce(nullif(p->>'name', ''), u.raw_user_meta_data->>'name', ''), '[^[:alpha:] ''-]', '', 'g')), 30) into who from auth.users u where u.id = uid;
  who := coalesce(nullif(who, ''), 'there');
  nd := (p->>'days')::int;
  select ((data->>'day')::int + 1) % nd into k from public.entries
    where user_id = uid and path like 'data/users/' || uid || '/lists/sessions/%' and data->>'status' = 'done' and (data->>'days')::int = nd
    order by (data->>'start')::numeric desc limit 1;
  w := (case nd when 2 then array['Full body A','Full body B'] when 3 then array['Full body A','Full body B','Full body C']
    when 4 then array['Upper A','Lower A','Upper B','Lower B'] when 5 then array['Upper','Lower','Push','Pull','Legs'] end)[coalesce(k, 0) + 1];
  -- The names above belong to the default way to split a week.
  if coalesce(p->>'style', '') not in ('', case nd when 4 then 'ul' when 5 then 'mix' else 'full' end) then w := null; end if;
  -- With yoga in the week, the app decides on the day which one is up.
  w := case p->>'train' when 'yoga' then 'Your yoga' when 'mix' then 'Your training' else coalesce(w, 'Your workout') end;
  clock := to_char(t, 'HH24:MI'); runs := n || '-day streak';
  for_day := d;
  if n = 0 then
    subject := (array['Hey ' || who || ', ' || w || ' is at ' || clock, 'Ready to start a streak, ' || who || '?', w || ' at ' || clock || '. Just show up.'])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', it is almost time';
    body := w || ' starts at ' || clock || '. Finish it and your streak begins.';
  else
    subject := (array['Keep your ' || runs || ' going, ' || who, w || ' at ' || clock || '. Just show up.', 'Hey ' || who || ', your ' || runs || ' is waiting'])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', you are on a ' || runs;
    body := w || ' starts at ' || clock || '. Not up for all of it? Say so in the app and it gets lighter.';
  end if;
  return next;
end $$;

-- A nudge for the small steps: in the morning, before a streak ends in the evening, and before bedtime.
-- How somebody feels, their health and a private reason for being here never appear in one.
create or replace function private.nudge_for(uid uuid, at timestamptz)
returns table (kind text, for_day date, title text, body text)
language plpgsql stable set search_path = '' as $$
declare
  p jsonb; r jsonb; l private.reminder_log; who text; now_l timestamp; today date; kept date[]; last_day date; gap int; n int; total int; on_day date;
  morning time; bed time; habits text[]; step text; k text; d date; pick int;
begin
  select data into p from public.entries where user_id = uid and path = 'data/users/' || uid || '/profile';
  r := p->'rem';
  if r is null or (r->>'pushStreak') is distinct from 'true' then return; end if;
  select * into l from private.reminder_log where user_id = uid;
  now_l := at at time zone (r->>'tz'); today := now_l::date;
  morning := coalesce(nullif(r->>'morning', ''), '08:00')::time;
  select coalesce(array_agg(x), '{}') into habits from jsonb_array_elements_text(coalesce(p->'habits', '["water","walk"]')) x;
  bed := case when 'bed' = any (habits) then coalesce(nullif(p->>'bedAt', ''), '22:30')::time end;

  if now_l >= today + morning and now_l < today + morning + interval '30 minutes' then k := 'morning'; d := today;
  elsif now_l::time >= time '19:30' and now_l::time < time '20:00' then k := 'evening'; d := today;
  elsif bed is not null then
    foreach d in array array[today, today + 1] loop
      if now_l >= d + bed - interval '30 minutes' and now_l < d + bed - interval '10 minutes' then k := 'bed'; exit; end if;
    end loop;
  end if;
  if k is null or (l.nudges->>k)::date >= d then return; end if;

  kept := private.steps_kept(uid) || private.trained(uid);
  select max(x), count(distinct x) into last_day, total from unnest(kept) x;
  on_day := least(to_timestamp((r->>'pushAt')::bigint / 1000.0), at)::date;
  gap := today - coalesce(last_day, on_day);
  -- Quieter the longer somebody is away, and silent after three weeks.
  if gap > 21 or (gap > 4 and (k <> 'morning' or gap not in (5, 7, 10, 14, 21))) then return; end if;
  if k <> 'bed' and today = any (kept) then return; end if;
  n := private.day_streak(uid, r, today);
  if k = 'evening' and n = 0 then return; end if;

  select left(trim(regexp_replace(coalesce(nullif(p->>'name', ''), u.raw_user_meta_data->>'name', ''), '[^[:alpha:] ''-]', '', 'g')), 30) into who from auth.users u where u.id = uid;
  who := coalesce(', ' || nullif(who, ''), '');
  -- Same limits as isHabitSafe() in src/domain/steps.js.
  step := case
    when 'water' = any (habits) and not coalesce(p->'health', '[]') ? 'heart' then 'A glass of water is enough to start.'
    when 'walk' = any (habits) and (p->>'hold') is distinct from 'true' then 'Ten minutes of walking is enough.'
    when 'breathe' = any (habits) then 'Two minutes of slow breathing is enough.'
    when 'veg' = any (habits) then 'One piece of fruit is enough to start.'
    when 'protein' = any (habits) then 'Protein with one meal is enough.'
    else 'One small step is enough.' end;
  pick := (d - date '2026-01-01') % 3;
  kind := k; for_day := d;
  if k = 'bed' then
    title := (array['Half an hour to bedtime', 'Tomorrow starts tonight' || who, 'Time to wind down'])[1 + pick];
    body := (array['Plug the phone in somewhere else and dim the lights.', 'Bed by ' || to_char(bed, 'HH24:MI') || '. In the morning I will ask how it went.', 'Whatever is left can wait until tomorrow.'])[1 + pick];
  elsif k = 'evening' then
    title := case when gap >= 2 then 'Tonight saves your ' || n || case n when 1 then ' day' else ' days' end else 'There is still time today' || who end;
    body := step || ' Rough day? Choosing to rest counts too.';
  elsif total = 0 then
    title := 'Good morning. Day one is here' || who; body := step;
  elsif gap >= 5 then
    title := (array['No catching up' || who || '. Just today', 'Your ' || total || case total when 1 then ' day is' else ' days are' end || ' still yours', 'Life happens' || who || '. Start again small'])[1 + pick];
    body := step || ' Nothing you missed has to be made up.';
  elsif gap >= 2 and n > 0 then
    title := 'Yesterday got away. That is fine'; body := step || ' It keeps your ' || n || case n when 1 then ' day.' else ' days.' end;
  elsif gap >= 2 then
    title := 'A fresh start' || who; body := step;
  elsif total + 1 in (3, 7, 14, 21, 30, 45, 66, 100, 150, 200, 365) then
    title := 'Today makes ' || (total + 1) || ' days' || who; body := step || ' Then a milestone is yours.';
  else
    title := (array['Good morning' || who || '. Day ' || (total + 1), n || case n when 1 then ' day' else ' days' end || ' in a row. Here is today', 'One small step' || who])[1 + pick];
    body := step || case p->>'why'
      when 'strong' then ' Strong is built on ordinary days like this one.'
      when 'healthy' then ' A healthier life is made of mornings like this.'
      when 'calm' then ' Take the day one breath at a time.'
      when 'flexible' then ' A body that moves a little each day stays easier to move.'
      else ' The rest of the day is yours.' end;
  end if;
  return next;
end $$;

create or replace function private.secret(n text) returns text
language sql stable set search_path = '' as $$ select decrypted_secret from vault.decrypted_secrets where name = n $$;

create or replace function private.send_email(addr text, subject text, headline text, body text, stop_link text) returns void
language plpgsql set search_path = '' as $$
declare site text := 'https://my-strength-coach.vercel.app/';
begin
  perform net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', private.secret('brevo_key'), 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object(
      'sender', jsonb_build_object('name', 'Strength coach', 'email', private.secret('reminder_sender')),
      'to', jsonb_build_array(jsonb_build_object('email', addr)),
      'subject', subject,
      'textContent', headline || E'\n\n' || body || E'\n\nOpen your workout: ' || site || E'\n\nStop these reminders: ' || stop_link,
      'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#17110f"><div style="background:#c4122f;color:#fff;padding:28px 24px"><h1 style="margin:0;font-size:28px;line-height:1.15">' || headline || '</h1></div><div style="padding:24px"><p style="font-size:18px;line-height:1.5;margin:0 0 24px">' || body || '</p><a href="' || site || '" style="display:inline-block;background:#ffd21f;color:#17110f;font-size:18px;font-weight:bold;padding:14px 26px;border-radius:6px;text-decoration:none">Open my workout</a><p style="font-size:13px;color:#665852;margin:32px 0 0">You get this because reminders were turned on for this address at Strength coach. <a href="' || stop_link || '" style="color:#665852">Stop these reminders</a></p></div></div>'));
end $$;

create or replace function private.send_reminders() returns void
language plpgsql set search_path = '' as $$
declare u record; m record; tok uuid;
begin
  if private.secret('brevo_key') is null or private.secret('reminder_sender') is null then return; end if;
  for u in select a.id, a.email from auth.users a join public.entries e on e.user_id = a.id and e.path = 'data/users/' || a.id || '/profile'
           where a.email is not null and a.email_confirmed_at is not null and e.data->'rem'->>'email' = 'true' loop
    begin -- one person's bad data must not stop everyone else's reminder
      select * into m from private.reminder_for(u.id, now(), 'email');
      if found then
        insert into private.reminder_log as g (user_id, last_for) values (u.id, m.for_day)
          on conflict (user_id) do update set last_for = excluded.last_for returning g.token into tok;
        perform private.send_email(u.email, m.subject, m.headline, m.body, 'https://my-strength-coach.vercel.app/stop.html#' || tok);
      end if;
    exception when others then raise warning 'reminder skipped for %: %', u.id, sqlerrm;
    end;
  end loop;
end $$;

-- The "stop" link in each email. Works without signing in, and says nothing about whether the code was real.
create or replace function public.stop_reminders(t uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.reminder_log set stopped_at = now() where token = t;
  begin -- So the app shows it too. Stopping counts even when this cannot be saved.
    update public.entries e set data = jsonb_set(e.data, '{rem,email}', 'false') from private.reminder_log g
      where g.token = t and e.user_id = g.user_id and e.path = 'data/users/' || g.user_id || '/profile' and e.data ? 'rem';
  exception when others then raise warning 'reminders stopped, but not shown in the app: %', sqlerrm;
  end;
end $$;
revoke all on function public.stop_reminders(uuid) from public;
grant execute on function public.stop_reminders(uuid) to anon, authenticated;

-- Stores your Brevo key encrypted, and sends you a test email.
create or replace function private.setup_email(key text, sender text) returns text
language plpgsql set search_path = '' as $$
declare s record; i uuid;
begin
  if key !~ '^xkeysib-' then raise exception 'The key should start with xkeysib-. Copy it from the API keys tab in Brevo, not the SMTP tab.'; end if;
  if sender !~ '^[^@ ]+@[^@ ]+\.[^@ ]+$' then raise exception 'The second value should be your email address.'; end if;
  for s in select * from (values ('brevo_key', trim(key)), ('reminder_sender', trim(sender))) v(n, val) loop
    select id into i from vault.secrets where name = s.n;
    if i is null then perform vault.create_secret(s.val, s.n); else perform vault.update_secret(i, s.val); end if;
  end loop;
  perform private.send_email(trim(sender), 'Your reminders are working', 'Your reminders are working', 'This is the test email from your Strength coach setup.', 'https://my-strength-coach.vercel.app/');
  return 'Saved. Check your inbox and spam folder for a test email.';
end $$;

-- Asks the website to send what is waiting. pg_net makes the call once this transaction is done.
create or replace function private.call_push() returns void
language sql set search_path = '' as $$
  select net.http_post(
    url := 'https://my-strength-coach.vercel.app/api/push',
    headers := jsonb_build_object('content-type', 'application/json'),
    body := jsonb_build_object('token', private.secret('push_token')),
    timeout_milliseconds := 20000);
$$;

create or replace function private.send_pushes() returns void
language plpgsql set search_path = '' as $$
declare u record; m record;
begin
  delete from private.push_queue where made_at < now() - interval '30 minutes'; -- Too late to be of use.
  for u in select e.user_id as id from public.entries e where e.path = 'data/users/' || e.user_id || '/profile'
           and (e.data->'rem'->>'push' = 'true' or e.data->'rem'->>'pushStreak' = 'true')
           and exists (select 1 from public.entries x where x.user_id = e.user_id and x.path like 'data/users/' || e.user_id || '/lists/devices/%') loop
    begin -- one person's bad data must not stop everyone else's reminder
      select * into m from private.reminder_for(u.id, now(), 'push');
      if found then
        insert into private.reminder_log as g (user_id, push_last_for) values (u.id, m.for_day)
          on conflict (user_id) do update set push_last_for = excluded.push_last_for;
        insert into private.push_queue (user_id, title, body) values (u.id, m.subject, m.body);
      end if;
      select * into m from private.nudge_for(u.id, now());
      if found then
        insert into private.reminder_log as g (user_id, nudges) values (u.id, jsonb_build_object(m.kind, m.for_day))
          on conflict (user_id) do update set nudges = g.nudges || excluded.nudges;
        insert into private.push_queue (user_id, title, body) values (u.id, m.title, m.body);
      end if;
    exception when others then raise warning 'notification skipped for %: %', u.id, sqlerrm;
    end;
  end loop;
  if exists (select 1 from private.push_queue) then perform private.call_push(); end if;
end $$;

-- Made here and never shown, so there is nothing to copy. Only this database and its own calls know it.
do $$ begin
  if private.secret('push_token') is null then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_token');
  end if;
end $$;

-- For api/push.mjs only: hands over what is waiting, once and in small portions, to whoever holds the token.
create or replace function public.claim_pushes(t text)
returns table (endpoint text, p256dh text, auth text, title text, body text, url text)
language sql volatile security definer set search_path = '' as $$
  with taken as (delete from private.push_queue where id in (
    select id from private.push_queue where t = private.secret('push_token') order by id limit 50 for update skip locked) returning *)
  select e.data->>'endpoint', e.data->>'p256dh', e.data->>'auth', q.title, q.body, './'
  from taken q cross join lateral (
    -- The newest ten, so that one account cannot hold up everybody else's reminders.
    select data from public.entries where user_id = q.user_id and path like 'data/users/' || q.user_id || '/lists/devices/%' and octet_length(data::text) < 4096
    order by updated_at desc limit 10
  ) e
$$;

-- Phones that removed the app or took back permission.
create index if not exists entries_devices on public.entries using hash ((data->>'endpoint')) where path like 'data/users/%/lists/devices/%';
create or replace function public.forget_devices(t text, endpoints text[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.entries where t = private.secret('push_token')
    and path like 'data/users/%/lists/devices/%' and data->>'endpoint' = any (endpoints[1:200])
$$;
revoke all on function public.claim_pushes(text), public.forget_devices(text, text[]) from public;
grant execute on function public.claim_pushes(text), public.forget_devices(text, text[]) to anon, authenticated;

-- Lets the app see that this file has been run.
create or replace function public.push_ready() returns boolean language sql stable set search_path = '' as $$ select true $$;

-- "Send a test" in the app: only to the person's own phones, and at most once in 20 seconds.
create or replace function public.send_test_push() returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'signed-out'; end if;
  if not exists (select 1 from public.entries where user_id = me and path like 'data/users/' || me || '/lists/devices/%') then return 'no-device'; end if;
  insert into private.reminder_log as g (user_id, push_test_at) values (me, now())
    on conflict (user_id) do update set push_test_at = excluded.push_test_at where g.push_test_at is null or g.push_test_at <= now() - interval '20 seconds';
  if not found then return 'wait'; end if;
  insert into private.push_queue (user_id, title, body) values (me, 'Notifications are working', 'This is how your coach will remind you.');
  perform private.call_push();
  return 'sent';
end $$;
revoke all on function public.send_test_push() from public, anon;
grant execute on function public.send_test_push() to authenticated;

revoke all on table private.push_queue, private.reminder_log from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
select cron.schedule('workout-reminders', '*/5 * * * *', 'select private.send_reminders()');
select cron.schedule('phone-notifications', '*/5 * * * *', 'select private.send_pushes()');
