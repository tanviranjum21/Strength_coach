-- Email reminders. Run in Supabase after schema.sql: SQL Editor, paste, Run. Safe to run again.
-- Every 5 minutes the database looks for people whose workout starts within 30 minutes and emails them through Brevo.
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

create or replace function private.trained(uid uuid) returns date[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct (data->>'date')::date), '{}') from public.entries
  where user_id = uid and path like 'data/users/' || uid || '/lists/sessions/%' and data->>'status' = 'done'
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

-- The email one person should get at a given moment, or no row.
create or replace function private.reminder_for(uid uuid, at timestamptz)
returns table (for_day date, subject text, headline text, body text)
language plpgsql stable set search_path = '' as $$
declare
  p jsonb; r jsonb; l private.reminder_log; who text; days int[]; t time; now_l timestamp; today date; on_at timestamptz;
  done date[]; n int; d date; start_l timestamp; rescue boolean := false; hit boolean := false; nd int; k int; w text; clock text; runs text;
begin
  select data into p from public.entries where user_id = uid and path = 'data/users/' || uid || '/profile';
  r := p->'rem';
  if r is null or (r->>'email') is distinct from 'true' then return; end if;
  -- Lifting is on hold until they see a doctor, so never urge them to train.
  if (p->>'hold') = 'true' then return; end if;
  select * into l from private.reminder_log where user_id = uid;
  on_at := least(to_timestamp((r->>'at')::bigint / 1000.0), at);
  if l.stopped_at >= on_at then return; end if;
  select array_agg(x::int) into days from jsonb_array_elements_text(r->'days') x;
  if days is null then return; end if;
  t := (r->>'time')::time; now_l := at at time zone (r->>'tz'); today := now_l::date; done := private.trained(uid);
  -- Three quiet weeks: stop writing until they train or switch reminders on again.
  if greatest((select max(x) from unnest(done) x), on_at::date) < today - 21 then return; end if;
  n := private.streak(done, days, (r->>'since')::date, today);
  foreach d in array array[today, today + 1] loop
    start_l := d + t;
    if now_l < start_l - interval '30 minutes' or now_l >= start_l + interval '15 minutes' or l.last_for >= d or d = any (done) then continue; end if;
    if extract(dow from d)::int = any (days) then hit := true; exit; end if;
    if n > 0 and extract(dow from d - 1)::int = any (days) and d - 1 >= (r->>'since')::date and not (d - 1) = any (done) then hit := true; rescue := true; exit; end if;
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
  w := coalesce(w, 'Your workout'); clock := to_char(t, 'HH24:MI'); runs := n || '-workout streak';
  for_day := d;
  if rescue then
    subject := 'Last chance to save your ' || runs;
    headline := 'Hey ' || who || ', your streak ends tonight';
    body := 'You missed yesterday, and that is fine. Do ' || w || ' today and your ' || runs || ' carries on.';
  elsif n = 0 then
    subject := (array['Hey ' || who || ', ' || w || ' is at ' || clock, 'Ready to start a streak, ' || who || '?', w || ' at ' || clock || '. Just show up.'])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', it is almost time';
    body := w || ' starts at ' || clock || '. Finish it and your streak begins.';
  else
    subject := (array['Keep your ' || runs || ' going, ' || who, w || ' at ' || clock || '. Make it ' || (n + 1) || '.', 'Hey ' || who || ', your ' || runs || ' is waiting'])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', you are on a ' || runs;
    body := w || ' starts at ' || clock || '. Finish it to make it ' || (n + 1) || '.';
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
      select * into m from private.reminder_for(u.id, now());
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
language sql security definer set search_path = '' as $$
  update private.reminder_log set stopped_at = now() where token = t;
  update public.entries e set data = jsonb_set(e.data, '{rem,email}', 'false') from private.reminder_log g
    where g.token = t and e.user_id = g.user_id and e.path = 'data/users/' || g.user_id || '/profile' and e.data ? 'rem';
$$;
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

revoke all on all functions in schema private from public, anon, authenticated;
select cron.schedule('workout-reminders', '*/5 * * * *', 'select private.send_reminders()');
