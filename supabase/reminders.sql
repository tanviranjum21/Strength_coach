-- Reminders on the phone and by email. Run in Supabase after schema.sql: SQL Editor, paste, Run. Safe to run again.
-- Every 5 minutes the database looks for people whose workout starts within 30 minutes, for a workout that was left
-- halfway, and for people who want a push
-- in the morning, after a workout they missed, in the evening while the day is open, or before bedtime.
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
alter table private.push_queue add column if not exists url text not null default './';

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

-- The day from which all of a day's list has to be done. Same as WHOLE_DAYS_FROM in src/domain/streak.js.
create or replace function private.whole_days_from() returns date language sql immutable set search_path = '' as $$ select date '2026-12-27' $$;

-- Days that count. Same rule as getKeptDays() in src/domain/streak.js. The app marks a day as full.
create or replace function private.days_kept(uid uuid) returns date[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct d), '{}') from (
    select d from unnest(private.trained(uid) || private.steps_kept(uid)) d where d < private.whole_days_from()
    union all
    select (data->>'date')::date from public.entries
    where user_id = uid and path like 'data/users/' || uid || '/lists/days/%' and data->>'full' = 'true'
      and data->>'date' between (current_date - 3000)::text and (current_date + 1)::text) x
$$;

-- Same rule as getStreakState() in src/domain/streak.js: one missed day is fine, and each one after it uses up a saved rest
-- day. Every seventh finished day saves one, up to two. `used` is the last day that one covered.
create or replace function private.streak_state(uid uuid, r jsonb, today date) returns table (streak int, saved int, used date)
language plpgsql stable set search_path = '' as $$
declare trained date[] := private.trained(uid); kept date[] := private.days_kept(uid); days int[]; d date; finished int := 0; missed int := 0;
begin
  select coalesce(array_agg(distinct x::int), '{}') into days from jsonb_array_elements_text(coalesce(r->'days', '[]')) x where x ~ '^[0-6]$';
  select least(min(x), private.whole_days_from()) into d from unnest(private.steps_kept(uid)) x;
  streak := private.streak(trained, days, (r->>'since')::date, case when d > today then today else d - 1 end); saved := 0;
  while d <= today loop
    if d = any (kept) then
      streak := streak + 1; missed := 0; finished := finished + 1;
      if finished % 7 = 0 then saved := least(2, saved + 1); end if;
    elsif d <> today then
      missed := missed + 1;
      if missed > 1 and streak > 0 then
        if saved > 0 then saved := saved - 1; used := d; else streak := 0; end if;
      end if;
    end if;
    d := d + 1;
  end loop;
  return next;
end $$;

create or replace function private.day_streak(uid uuid, r jsonb, today date) returns int
language sql stable set search_path = '' as $$ select streak from private.streak_state(uid, r, today) $$;

-- What the next workout is called. The names are repeated from src/domain/splits.js.
create or replace function private.workout_name(uid uuid, p jsonb) returns text
language plpgsql stable set search_path = '' as $$
declare nd int := (p->>'days')::int; k int; w text;
begin
  -- With yoga in the week, the app decides on the day which one is up.
  if p->>'train' = 'yoga' then return 'Your yoga'; elsif p->>'train' = 'mix' then return 'Your training'; end if;
  -- The names below belong to the default way to split a week.
  if coalesce(p->>'style', '') not in ('', case nd when 4 then 'ul' when 5 then 'mix' else 'full' end) then return 'Your workout'; end if;
  select ((data->>'day')::int + 1) % nd into k from public.entries
    where user_id = uid and path like 'data/users/' || uid || '/lists/sessions/%' and data->>'status' in ('done', 'moved') and (data->>'days')::int = nd
    order by coalesce(data->>'firstStart', data->>'start')::numeric desc limit 1;
  w := (case nd when 2 then array['Full body A','Full body B'] when 3 then array['Full body A','Full body B','Full body C']
    when 4 then array['Upper A','Lower A','Upper B','Lower B'] when 5 then array['Upper','Lower','Push','Pull','Legs'] end)[coalesce(k, 0) + 1];
  return coalesce(w, 'Your workout');
end $$;

-- Same rules as in src/domain/life.js and src/domain/lean.js: training moves off a marked day, and a first stretch of the
-- programme or a week that was agreed to be lighter asks for less.
create or replace function private.is_day_off(uid uuid, p jsonb, d date) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.entries where user_id = uid and path = 'data/users/' || uid || '/lists/days/' || d
    and (data->>'life' in ('night', 'off') or (data->>'life' = 'fasting' and coalesce(p->'health', '[]') ? 't2')))
$$;

create or replace function private.week_goal(p jsonb, today date) returns int
language plpgsql immutable set search_path = '' as $$
declare train text := coalesce(p->>'train', 'lift'); lifts int; yoga int;
begin
  lifts := case when train in ('yoga', 'none') then 0 else (p->>'days')::int end;
  yoga := case train when 'yoga' then coalesce((p->>'yogaDays')::int, 3) when 'mix' then coalesce((p->>'yogaDays')::int, 2) else 0 end;
  if p->'prog'->>'since' is not null and (today - (p->'prog'->>'since')::date) / 7 < (case p->'prog'->>'weeks' when '8' then 2 else 3 end) then lifts := least(lifts, 2); end if;
  return case when p->'weekly'->>'monday' = date_trunc('week', today)::date::text and p->'weekly'->>'isHalf' = 'true' then ceil((lifts + yoga) / 2.0) else lifts + yoga end;
end $$;

-- The workout that somebody moved to this day, or null. Same field as in src/domain/pause.js.
create or replace function private.moved_to(uid uuid, d date) returns text
language sql stable set search_path = '' as $$
  select 'The rest of ' || left(regexp_replace(data->>'name', '[^[:alnum:] ]', '', 'g'), 30) from public.entries
  where user_id = uid and path like 'data/users/' || uid || '/lists/sessions/%' and data->>'status' = 'moved' and data->>'to' = d::text limit 1
$$;

create or replace function private.count_days(n int) returns text
language sql immutable set search_path = '' as $$ select n || case n when 1 then ' day' else ' days' end $$;

-- What one person should be sent at a given moment, or no row. The channel is 'email' or 'push'.
drop function if exists private.reminder_for(uuid, timestamptz);
create or replace function private.reminder_for(uid uuid, at timestamptz, channel text)
returns table (for_day date, subject text, headline text, body text)
language plpgsql stable set search_path = '' as $$
declare
  p jsonb; r jsonb; l private.reminder_log; who text; days int[]; t time; now_l timestamp; today date; on_at timestamptz;
  done date[]; n int; d date; last_sent date; start_l timestamp; hit boolean := false; w text; clock text; runs text; call text; mv text;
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
    if now_l < start_l - interval '30 minutes' or now_l >= start_l + interval '15 minutes' or last_sent >= d or d = any (done) or private.is_day_off(uid, p, d) then continue; end if;
    -- Today's workout was moved, or they take a break.
    if exists (select 1 from public.entries where user_id = uid and path = 'data/users/' || uid || '/lists/days/' || d and data->>'pause' is not null) then continue; end if;
    mv := private.moved_to(uid, d);
    if mv is not null or extract(dow from d)::int = any (days) then hit := true; exit; end if;
  end loop;
  if not hit then return; end if;
  -- The week's training is done, so the app has nothing to train today either.
  if mv is null and (select count(*) from unnest(done) x where x >= date_trunc('week', d)::date) >= private.week_goal(p, d) then return; end if;

  -- Only letters, spaces, hyphens and apostrophes, so a name cannot carry a link or markup into the email.
  select left(trim(regexp_replace(coalesce(nullif(p->>'name', ''), u.raw_user_meta_data->>'name', ''), '[^[:alpha:] ''-]', '', 'g')), 30) into who from auth.users u where u.id = uid;
  call := coalesce(', ' || nullif(who, ''), ''); who := coalesce(nullif(who, ''), 'there');
  w := coalesce(mv, private.workout_name(uid, p));
  clock := to_char(t, 'HH24:MI'); runs := n || '-day streak';
  for_day := d;
  if n = 0 then
    subject := (array[w || ' at ' || clock || call, 'A new streak starts at ' || clock || call, 'Shoes on' || call || '. ' || w || ' at ' || clock])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', it is almost time';
    body := w || ' starts at ' || clock || '. The first five minutes are the hard ones. After that you are just training.';
  else
    subject := (array[w || ' at ' || clock || '. Your ' || n || '-day streak is on the line', 'Your ' || n || '-day streak is waiting' || call, 'Shoes on' || call || '. Today can be day ' || (n + 1)])[1 + (d - date '2026-01-01') % 3];
    headline := 'Hey ' || who || ', you are on a ' || runs;
    body := w || ' starts at ' || clock || '. Not up for all of it? Say so in the app and it gets lighter.';
  end if;
  return next;
end $$;

-- The pushes between reminders: in the morning, two hours after a workout that did not happen, in the evening while the day
-- is still open, late when a streak would end that night, and before bedtime. Each is written from what this person did.
-- How somebody feels, their health and a private reason for being here never appear in one.
create or replace function private.nudge_for(uid uuid, at timestamptz)
returns table (kind text, for_day date, title text, body text)
language plpgsql stable set search_path = '' as $$
declare
  p jsonb; r jsonb; l private.reminder_log; day jsonb; nm text; who text; now_l timestamp; today date; d date; k text;
  active date[]; kept date[]; trained date[]; days int[]; last_day date; on_day date; gap int; n int; total int; goal int; week int;
  morning time; bed time; t time; evening timestamp; habits text[]; todo text[]; todo_text text; step text; w text; clock text; why text; pick int;
  lifts boolean; due boolean; at_risk boolean; is_full boolean; mv text; saved int; used date; reward text; to_reward int;
begin
  select data into p from public.entries where user_id = uid and path = 'data/users/' || uid || '/profile';
  r := p->'rem';
  if r is null or (r->>'pushStreak') is distinct from 'true' then return; end if;
  select * into l from private.reminder_log where user_id = uid;
  now_l := at at time zone (r->>'tz'); today := now_l::date;
  morning := coalesce(nullif(r->>'morning', ''), '08:00')::time;
  t := coalesce(nullif(r->>'time', ''), '18:00')::time; clock := to_char(t, 'HH24:MI');
  select coalesce(array_agg(x), '{}') into habits from jsonb_array_elements_text(coalesce(p->'habits', '["water","walk"]')) x;
  select coalesce(array_agg(distinct x::int), '{}') into days from jsonb_array_elements_text(coalesce(r->'days', '[]')) x where x ~ '^[0-6]$';
  bed := case when 'bed' = any (habits) then coalesce(nullif(p->>'bedAt', ''), '22:30')::time end;

  -- Look at the clock before reading anybody's log.
  if now_l >= today + morning and now_l < today + morning + interval '30 minutes' then k := 'morning'; d := today;
  elsif t <= time '16:30' and now_l >= today + t + interval '2 hours' and now_l < today + t + interval '2 hours 30 minutes' then k := 'missed'; d := today;
  elsif now_l::time >= time '21:15' and now_l::time < time '21:35' then k := 'late'; d := today;
  elsif now_l::time >= time '19:30' and now_l::time < time '21:15' then k := 'evening'; d := today;
  end if;
  if bed is not null and (k is null or k in ('evening', 'late')) then
    foreach d in array array[today, today + 1] loop
      if now_l >= d + bed - interval '30 minutes' and now_l < d + bed - interval '10 minutes' then
        if k is null or (l.nudges->>k)::date >= today then k := 'bed'; end if;
        exit;
      end if;
    end loop;
    if k is distinct from 'bed' then d := today; end if;
  end if;
  if k is null or (l.nudges->>k)::date >= d then return; end if;

  trained := private.trained(uid); active := private.steps_kept(uid) || trained; kept := private.days_kept(uid);
  select max(x) into last_day from unnest(active) x;
  total := cardinality(kept); is_full := today = any (kept);
  on_day := least(to_timestamp((r->>'pushAt')::bigint / 1000.0), at)::date;
  gap := today - coalesce(last_day, on_day);
  -- Quieter the longer somebody is away, and silent after three weeks.
  if gap > 21 or (gap > 4 and (k <> 'morning' or gap not in (5, 7, 10, 14, 21))) then return; end if;
  if k <> 'bed' and is_full then return; end if;
  -- Nobody wants a push in the middle of a workout or right after one. One that was left alone gets pause_for() first.
  if k <> 'morning' and exists (select 1 from public.entries where user_id = uid and path like 'data/users/' || uid || '/lists/sessions/%' and data->>'date' = today::text
    and (to_timestamp((data->>'last')::numeric / 1000.0) > at - interval '40 minutes' or to_timestamp((data->>'later')::numeric / 1000.0) > at)) then return; end if;
  select data into day from public.entries where user_id = uid and path = 'data/users/' || uid || '/lists/days/' || today;
  -- They said they need a break today, or were asked already.
  if day->>'pause' = 'break' and k not in ('morning', 'bed') then return; end if;
  if k = 'evening' and (l.nudges->>'pause')::date = today then return; end if;

  select s.streak, s.saved, s.used into n, saved, used from private.streak_state(uid, r, today) s;
  at_risk := n > 0 and saved = 0 and not (today - 1) = any (kept);
  -- What they promised themselves, and how many finished days are left.
  reward := left(trim(regexp_replace(p->'reward'->>'name', '[^[:alnum:] ''-]', '', 'g')), 40);
  to_reward := case when p->'reward'->>'at' ~ '^[0-9]{1,4}$' then (p->'reward'->>'at')::int - total end;
  lifts := coalesce(p->>'train', '') not in ('yoga', 'none') and (p->>'hold') is distinct from 'true';
  goal := private.week_goal(p, today);
  select count(*) into week from unnest(trained) x where x >= date_trunc('week', today)::date;
  -- Same days as isTrainingDay() in src/domain/steps.js, but only where somebody chose them.
  mv := case when lifts then private.moved_to(uid, today) end;
  due := (mv is not null or goal > week) and day->>'pause' is null and (p->>'hold') is distinct from 'true' and not today = any (trained) and not private.is_day_off(uid, p, today) and (mv is not null or extract(dow from today)::int = any (days)
    or (extract(dow from today - 1)::int = any (days) and today - 1 >= (r->>'since')::date and not (today - 1) = any (trained)
      and not exists (select 1 from public.entries where user_id = uid and path = 'data/users/' || uid || '/lists/days/' || (today - 1) and data->>'pause' = 'moved')));
  if k = 'missed' and not due then return; end if;
  -- They asked for as little as possible.
  if k in ('missed', 'late') and p->>'chat' = 'quiet' then return; end if;
  -- Somebody who trained before breakfast needs no morning call, and one reminder about the same workout is enough.
  if k = 'morning' and (today = any (trained) or (due and r->>'push' = 'true' and abs(extract(epoch from t - morning)) <= 5400)) then return; end if;
  if k = 'late' and not at_risk then return; end if;
  if k = 'evening' then
    -- After the workout they planned, not during it.
    evening := today + case when due and t > time '17:00' then least(t + interval '2 hours', time '20:45') else time '19:30' end;
    if t > time '21:00' and due then evening := today + time '19:30'; end if;
    if now_l < evening or now_l >= evening + interval '60 minutes' then return; end if;
  end if;

  select left(trim(regexp_replace(coalesce(nullif(p->>'name', ''), u.raw_user_meta_data->>'name', ''), '[^[:alpha:] ''-]', '', 'g')), 30) into nm from auth.users u where u.id = uid;
  who := coalesce(', ' || nullif(nm, ''), '');
  w := coalesce(mv, private.workout_name(uid, p));
  select coalesce(array_agg(case x when 'train' then case when today = any (trained) then 'the rest of your workout' else lower(left(w, 1)) || substr(w, 2) end when 'cardio' then 'cardio' when 'walk' then 'a walk' when 'water' then 'a glass of water'
      when 'protein' then 'protein with a meal' when 'veg' then 'one portion of veg' when 'breathe' then 'two minutes of breathing' when 'stretch' then 'two minutes of stretching' when 'outside' then 'five minutes of daylight' when 'plate' then 'one plate with half veg' when 'drink' then 'one sugary drink to swap' when 'own' then 'your own habit' when 'phone' then 'one question' when 'bed' then 'one question' when 'up' then 'one question' end), '{}')
    into todo from (select x, min(i) i from (select case when v like 'own-%' then 'own' else v end x, i from jsonb_array_elements_text(case jsonb_typeof(day->'left') when 'array' then day->'left' else '[]' end) with ordinality y(v, i)) q
    where x in ('train','cardio','walk','water','protein','veg','breathe','stretch','outside','plate','drink','phone','own','bed','up') group by x order by 2) z;
  todo_text := case cardinality(todo) when 0 then null when 1 then todo[1] when 2 then todo[1] || ' and ' || todo[2] else todo[1] || ', ' || todo[2] || ' and ' || (cardinality(todo) - 2) || ' more' end;
  -- Same limits as isHabitSafe() in src/domain/steps.js.
  step := case
    when lifts then 'A short list and you are done.'
    when 'walk' = any (habits) and (p->>'hold') is distinct from 'true' then 'Start with ten minutes of walking.'
    when 'water' = any (habits) and not coalesce(p->'health', '[]') ? 'heart' then 'Start with a glass of water.'
    when 'breathe' = any (habits) then 'Start with two minutes of slow breathing.'
    when 'veg' = any (habits) then 'Start with one piece of fruit.'
    when 'protein' = any (habits) then 'Start with protein in one meal.'
    else 'Start with one small step.' end;
  -- One closing line a day, and every third day one about the reason they came with.
  why := ' ' || (array['Five minutes in, you will be glad you started.', 'Nobody ever regrets having done it.', 'Do it for the you of tonight.', 'Small and done beats big and planned.', 'Your body keeps count, and so do I.'])[1 + (d - date '2026-01-01') % 5];
  if (d - date '2026-01-01') % 3 = 0 then why := coalesce(case p->>'why'
    when 'strong' then ' Strong is built on ordinary days like this one.'
    when 'healthy' then ' A healthy life is made of days like this one.'
    when 'calm' then ' You always feel better after.'
    when 'flexible' then ' Bodies that move a little every day stay easy to move.' end, why); end if;
  pick := (d - date '2026-01-01') % 4;
  kind := k; for_day := d;

  if k = 'bed' then
    title := (array['Half an hour to bedtime', 'Tomorrow starts tonight' || who, 'Phone down' || who || '. Bed soon', 'Your bed called' || who])[1 + pick];
    body := (array['Plug the phone in somewhere else and dim the lights.', 'Bed by ' || to_char(bed, 'HH24:MI') || '. In the morning I will ask how it went.', 'Whatever is left can wait until tomorrow.', 'Muscles grow while you sleep. Lights out by ' || to_char(bed, 'HH24:MI') || '.'])[1 + pick];
  elsif k = 'late' then
    title := (array['Last call for your ' || n || '-day streak' || who, 'Your ' || n || '-day streak ends tonight', 'Do not let your ' || n || '-day streak go' || who, 'Still time to save your ' || n || '-day streak'])[1 + pick];
    body := coalesce(upper(left(todo_text, 1)) || substr(todo_text, 2) || ', and it is safe.', 'Finish today and it is safe.') || ' Not up to all of it? Tell me how you are in the app and I ask for less.';
  elsif k = 'missed' then
    title := (array['Did ' || clock || ' get away from you' || who || '?', w || ' is still waiting' || who, 'It is not too late' || who, 'Plan B for ' || lower(left(w, 1)) || substr(w, 2) || who || '?'])[1 + pick];
    body := (array['Only 20 minutes left in you? Tell me at the start and I make it fit.', 'Short on time? I can make it 20 minutes.', 'A short workout beats none. I can fit it into 10 or 20 minutes.', 'Same workout, less time. Pick 20 minutes and go.'])[1 + pick]
      || case when n > 0 then ' It keeps your ' || n || '-day streak alive.' else '' end;
  elsif k = 'evening' and todo_text is not null then
    title := case when at_risk then 'Tonight decides your ' || n || '-day streak' || who
      when cardinality(todo) = 1 then (array['So close' || who || '. One thing left', 'One more to go' || who, 'You are one step away' || who, 'Do not stop at almost' || who])[1 + pick]
      else (array['You started today' || who || '. Finish it', cardinality(todo) || ' to go' || who, 'Halfway does not count' || who, 'Good start' || who || '. Now the rest'])[1 + pick] end;
    body := upper(left(todo_text, 1)) || substr(todo_text, 2) || '. Then today counts and your streak ' || case n when 0 then 'begins.' else 'goes to ' || (n + 1) || '.' end;
  elsif k = 'evening' then
    title := case when at_risk then 'Tonight decides your ' || n || '-day streak' || who
      when due then (array[w || ' is still on the list' || who, 'The hardest part is starting' || who, 'Future you is asking' || who, 'Got 20 minutes' || who || '?'])[1 + pick]
      else (array['I have not seen you today' || who, 'Today is still open' || who, 'Your streak is asking for you' || who, 'Five minutes to spare' || who || '?'])[1 + pick] end;
    if n = 0 and pick = 2 and not due then title := 'A good evening to begin' || who; end if;
    body := case when due then 'I can fit ' || lower(left(w, 1)) || substr(w, 2) || ' into 20 minutes.' else step end
      || case when n > 0 then ' Finish today and your streak goes to ' || (n + 1) || '.' else ' Finish today and a new streak begins.' end;
  elsif total = 0 and last_day is null and gap <= 1 then
    title := 'Day one' || who || '. Let us go';
    body := case when due then w || ' at ' || clock || ', and a few small steps.' else step end || ' Finish today’s list and your streak begins.';
  elsif gap >= 5 then
    title := (array['No catching up' || who || '. Just today', case when total > 1 then 'Your ' || total || ' finished days still count' || who else 'Shall we try again' || who || '?' end, 'Life happens' || who || '. Back to it', 'I kept your place' || who])[1 + pick];
    body := 'One easy day is all it takes to be back. ' || step;
  elsif mv is not null and due then
    title := (array['Today you finish what you started' || who, 'You picked today' || who, 'Unfinished business today' || who, 'It waited for you' || who])[1 + pick];
    body := mv || ' at ' || clock || '. ' || case when n > 0 then 'Then the rest of your list, and your streak goes to ' || (n + 1) || '.' else 'You are closer than you think.' end;
  elsif n > 0 and used = today - 1 then
    title := 'A saved rest day kept your ' || n || '-day streak' || who;
    body := case when saved = 0 then 'It was your last one. ' else 'Good to have you back. ' end
      || case when due then w || ' at ' || clock || '.' else step end || ' Finish today and your streak goes to ' || (n + 1) || '.';
  elsif at_risk then
    title := (array['Yesterday got away' || who || '. Today cannot', 'Keep your ' || n || '-day streak alive' || who, 'Save your ' || n || '-day streak' || who, 'One miss is fine' || who || '. Two is not'])[1 + pick];
    body := case when due then w || ' at ' || clock || '.' else step end || ' Finish today and your streak goes to ' || (n + 1) || '.';
  elsif reward <> '' and to_reward between 1 and 3 then
    title := case to_reward when 1 then 'Finish today and it is yours' || who else to_reward || ' days until your reward' || who end;
    body := reward || '. ' || case when due then w || ' at ' || clock || ', then the rest of your list.' else step end;
  elsif total + 1 in (3, 7, 14, 21, 30, 45, 66, 100, 150, 200, 365) then
    title := 'Today makes ' || (total + 1) || ' finished days' || who;
    body := case when due then w || ' at ' || clock || ', then the rest of your list.' else step end || ' A milestone is waiting at the end.';
  elsif due then
    title := (array[w || ' today' || who, 'Today is a training day' || who, 'Get your kit ready' || who, case when n > 0 then 'Day ' || (n + 1) || who || '. ' || w else 'A new streak starts with ' || lower(left(w, 1)) || substr(w, 2) end])[1 + pick];
    body := w || ' at ' || clock || '. It is number ' || (week + 1) || ' of ' || goal || ' this week.' || why;
  else
    title := (array['Good morning' || who || case when n > 0 then '. ' || private.count_days(n) || ' and counting' else '' end, case when n > 0 then 'Make it ' || (n + 1) || ' today' || who else 'A new streak starts today' || who end, 'Easy day today' || who, 'Small steps today' || who])[1 + pick];
    body := case when goal > 0 and week >= goal then 'All ' || goal || ' sessions done this week. ' when goal > 0 and lifts then 'No workout today. ' else '' end || step || why;
  end if;
  return next;
end $$;

-- Somebody started a workout and has not ticked a set for half an hour, or asked for more time and that is over. The app
-- offers to carry on, more time, a break or another day (src/domain/pause.js). Once a day, and never about why.
create index if not exists entries_sessions_touched on public.entries (user_id, updated_at) where path like 'data/users/%/lists/sessions/%';
create or replace function private.pause_for(uid uuid, at timestamptz)
returns table (kind text, for_day date, title text, body text)
language plpgsql stable set search_path = '' as $$
declare
  s jsonb; p jsonb; nudges jsonb; now_l timestamp; today date; last_at timestamptz; later_at timestamptz; who text; w text; done int; total int; needed int; pick int;
begin
  select data into s from public.entries where user_id = uid and path like 'data/users/%/lists/sessions/%' and updated_at > at - interval '3 hours'
    and data->>'status' in ('active', 'done') order by (data->>'start')::numeric desc limit 1;
  if s is null then return; end if;
  select data into p from public.entries where user_id = uid and path = 'data/users/' || uid || '/profile';
  if p->>'hold' = 'true' then return; end if;
  now_l := at at time zone (p->'rem'->>'tz'); today := now_l::date;
  if s->>'date' is distinct from today::text then return; end if;
  if exists (select 1 from public.entries where user_id = uid and path = 'data/users/' || uid || '/lists/days/' || today and data->>'pause' is not null) then return; end if;

  -- Same share of sets as countSets() in src/domain/training.js.
  select count(*), count(*) filter (where x->>'done' = 'true') into total, done from jsonb_array_elements(s->'ex') e, jsonb_array_elements(e->'sets') x;
  needed := ceil(total * 0.75) - done;
  if total = 0 or (s->>'status' = 'done' and needed <= 0) then return; end if;

  last_at := to_timestamp((s->>'last')::numeric / 1000.0); later_at := to_timestamp((s->>'later')::numeric / 1000.0);
  if later_at > last_at then
    if at < later_at or at >= later_at + interval '30 minutes' then return; end if;
    kind := 'later-' || to_char(later_at at time zone (p->'rem'->>'tz'), 'HH24');
  else
    if at < last_at + interval '30 minutes' or at >= last_at + interval '75 minutes' or now_l::time > time '22:30' then return; end if;
    if p->'rem'->>'pushStreak' is distinct from 'true' or p->>'chat' = 'quiet' then return; end if;
    kind := 'pause';
  end if;
  select g.nudges into nudges from private.reminder_log g where user_id = uid;
  if (nudges->>kind)::date >= today then return; end if;

  select left(trim(regexp_replace(coalesce(nullif(p->>'name', ''), u.raw_user_meta_data->>'name', ''), '[^[:alpha:] ''-]', '', 'g')), 30) into who from auth.users u where u.id = uid;
  who := coalesce(', ' || nullif(who, ''), '');
  w := left(regexp_replace(coalesce(s->>'name', 'your workout'), '[^[:alnum:] ]', '', 'g'), 30);
  pick := (today - date '2026-01-01') % 4; for_day := today;
  if needed <= 0 then
    title := 'You did enough' || who || '. Finish it?';
    body := done || ' of ' || total || ' sets of ' || w || ' are ticked, and that counts. Tap to finish it.';
  elsif kind <> 'pause' then
    title := (array['Ready for the rest' || who || '?', 'Back to it' || who || '?', 'That was your extra time' || who, 'Shall we finish it' || who || '?'])[1 + pick];
    body := needed || case needed when 1 then ' more set' else ' more sets' end || ' of ' || w || ' and it counts. Not today after all? Tap and pick another day.';
  else
    title := (array['Is everything alright' || who || '?', 'You stopped halfway' || who || '. All good?', 'Just checking on you' || who, 'Are you OK' || who || '?'])[1 + pick];
    body := case when done = 0 then 'You opened ' || w || ' and have not ticked a set yet.'
      when needed <= 3 then 'Only ' || needed || case needed when 1 then ' more set' else ' more sets' end || ' of ' || w || ' and it counts.'
      else 'You did ' || done || ' of ' || total || ' sets of ' || w || '.' end || ' Need more time, a break today, or another day? Tap and tell me.';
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
      select * into m from private.pause_for(u.id, now());
      if found then
        insert into private.reminder_log as g (user_id, nudges) values (u.id, jsonb_build_object(m.kind, m.for_day))
          on conflict (user_id) do update set nudges = g.nudges || excluded.nudges;
        -- Opens the screen with the answers on it.
        insert into private.push_queue (user_id, title, body, url) values (u.id, m.title, m.body, './#today');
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
  select e.data->>'endpoint', e.data->>'p256dh', e.data->>'auth', q.title, q.body, q.url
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
