-- Run once in Supabase: SQL Editor, paste, Run. Safe to run again.
-- One row per saved item (plan, workout, weigh-in...), owned by the person who saved it.
create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null check (char_length(path) between 1 and 200),
  data jsonb not null check (octet_length(data::text) < 262144),
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);

-- People can only ever see and change their own rows. Visitors who are not signed in get nothing.
alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;
grant select, insert, update, delete on public.entries to authenticated;
drop policy if exists "own rows" on public.entries;
create policy "own rows" on public.entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Far more than anyone needs, and little enough that one account cannot fill the database for everybody.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.check_entries_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from (select distinct user_id from new_rows) n
    cross join lateral (
      select count(*) as amount, sum(pg_column_size(e.data)) as bytes from public.entries e where e.user_id = n.user_id
    ) used
    where used.amount > 20000 or used.bytes > 20 * 1024 * 1024
  ) then raise exception 'This account is full' using errcode = 'check_violation'; end if;
  return null;
end $$;
revoke all on function private.check_entries_limit() from public, anon, authenticated;
drop trigger if exists entries_limit_insert on public.entries;
create trigger entries_limit_insert after insert on public.entries
  referencing new table as new_rows for each statement execute function private.check_entries_limit();
drop trigger if exists entries_limit_update on public.entries;
create trigger entries_limit_update after update on public.entries
  referencing new table as new_rows for each statement execute function private.check_entries_limit();

-- Lets a signed-in person delete their own account. Their rows go with it.
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as
$$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
