-- Brain Storm: plan rules (7-day trial, free plan, USD 9 unlock) and admin page.
-- Run this ONE file in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
-- Run it before the new plan and admin features can work.
--
-- What it adds:
--   1. profiles.unlocked_at          one-time unlock time (null = not unlocked)
--   2. a profiles guard              kids cannot unlock themselves or make themselves admin
--   3. results.mode and results.created_at
--   4. results plan guard            blocks adult results and over-limit free tests
--   5. my_plan()                     returns plan, trial_ends_at, unlocked_at
--   6. admin_set_unlocked()          owner marks an account unlocked, or undoes it
--   7. admin_plan_summary()          summary tiles for admin.html
--   8. admin_kids_overview()         kids table for admin.html
--   9. admin_kid_results()           results for one kid (adds mode and date)
--
-- The browser copy of the plan rules is in plan.js. Keep these numbers the same:
--   trial = 7 days, free Kids test = 10 questions, free limit = 1 test per day,
--   history limit on free = 3 results.

-- ---------------------------------------------------------------------------
-- 1. Unlock column on profiles
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists unlocked_at timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Guard on profiles: only an admin can change unlocked_at or is_admin
-- ---------------------------------------------------------------------------
create or replace function public.profiles_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.unlocked_at is distinct from old.unlocked_at
     or new.is_admin is distinct from old.is_admin
     or new.created_at is distinct from old.created_at then
    if auth.uid() is not null
       and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_plan_guard on public.profiles;
create trigger profiles_plan_guard
before update on public.profiles
for each row execute function public.profiles_plan_guard();

-- ---------------------------------------------------------------------------
-- 3. Results: test mode and server insert time
-- ---------------------------------------------------------------------------
alter table public.results add column if not exists mode text;
update public.results set mode = 'kid' where mode is null;
alter table public.results alter column mode set default 'kid';
alter table public.results alter column mode set not null;

alter table public.results drop constraint if exists results_mode_check;
alter table public.results
  add constraint results_mode_check check (mode in ('kid', 'adult'));

alter table public.results add column if not exists created_at timestamptz;
update public.results set created_at = coalesce(taken_at, now()) where created_at is null;
alter table public.results alter column created_at set default now();
alter table public.results alter column created_at set not null;

create index if not exists results_user_created on public.results (user_id, created_at);

-- ---------------------------------------------------------------------------
-- 4. Guard on results: server-side plan limits
--    Trial and unlocked: full test, adult test, no daily limit.
--    Free: kid test only, total must be 10, at most 1 test per server day,
--          no topic report (topics are cleared).
-- ---------------------------------------------------------------------------
create or replace function public.results_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_created timestamptz;
  v_unlocked timestamptz;
  v_trial_end timestamptz;
  v_plan text;
  v_today integer;
begin
  new.created_at := now();
  if new.mode is null then new.mode := 'kid'; end if;
  if new.mode not in ('kid', 'adult') then raise exception 'plan limit: unknown test mode'; end if;

  select p.created_at, p.unlocked_at
    into v_created, v_unlocked
  from public.profiles p
  where p.id = new.user_id;

  if not found then
    raise exception 'not allowed';
  end if;

  v_trial_end := v_created + interval '7 days';
  if v_unlocked is not null then
    v_plan := 'unlocked';
  elsif now() < v_trial_end then
    v_plan := 'trial';
  else
    v_plan := 'free';
  end if;

  if v_plan = 'free' then
    if new.mode = 'adult' then
      raise exception 'plan limit: Brain Storm Pro needs the unlock';
    end if;
    if coalesce(new.total, 0) <> 10 then
      raise exception 'plan limit: the free plan has the 10-question test';
    end if;
    new.topics := '{}'::jsonb;
    select count(*)
      into v_today
    from public.results r
    where r.user_id = new.user_id
      and r.created_at >= date_trunc('day', now());
    if v_today >= 1 then
      raise exception 'daily limit: the free plan allows 1 test per day';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists results_plan_guard on public.results;
create trigger results_plan_guard
before insert on public.results
for each row execute function public.results_plan_guard();

-- ---------------------------------------------------------------------------
-- 5. my_plan(): the signed-in kid's plan
-- ---------------------------------------------------------------------------
create or replace function public.my_plan()
returns table (
  plan text,
  trial_ends_at timestamptz,
  unlocked_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_created timestamptz;
  v_unlocked timestamptz;
  v_trial_end timestamptz;
  v_plan text;
begin
  if auth.uid() is null then
    return query select 'free'::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  select p.created_at, p.unlocked_at
    into v_created, v_unlocked
  from public.profiles p
  where p.id = auth.uid();

  if not found then
    return query select 'free'::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  v_trial_end := v_created + interval '7 days';
  if v_unlocked is not null then
    v_plan := 'unlocked';
  elsif now() < v_trial_end then
    v_plan := 'trial';
  else
    v_plan := 'free';
  end if;

  return query select v_plan, v_trial_end, v_unlocked;
end;
$$;

revoke all on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Admin: mark unlocked / undo unlock
-- ---------------------------------------------------------------------------
drop function if exists public.admin_set_unlocked(uuid, boolean);
create function public.admin_set_unlocked(kid uuid, p_unlocked boolean)
returns table (
  id uuid,
  unlocked_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;

  update public.profiles p
     set unlocked_at = case
           when coalesce(p_unlocked, false) then coalesce(p.unlocked_at, now())
           else null
         end
   where p.id = kid;

  if not found then
    raise exception 'kid not found';
  end if;

  return query
    select p.id, p.unlocked_at
    from public.profiles p
    where p.id = kid;
end;
$$;

revoke all on function public.admin_set_unlocked(uuid, boolean) from public, anon;
grant execute on function public.admin_set_unlocked(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Admin: summary tiles
-- ---------------------------------------------------------------------------
drop function if exists public.admin_plan_summary();
drop function if exists public.admin_plan_summary(date);
create function public.admin_plan_summary(p_day date default current_date)
returns table (
  total_kids bigint,
  unlocked_accounts bigint,
  trial_accounts bigint,
  trials_ending_soon bigint,
  checkins_today bigint,
  games_tests_today bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;

  return query
    select
      (select count(*) from public.profiles p where not p.is_admin),
      (select count(*) from public.profiles p where not p.is_admin and p.unlocked_at is not null),
      (select count(*) from public.profiles p
        where not p.is_admin and p.unlocked_at is null
          and now() < p.created_at + interval '7 days'),
      (select count(*) from public.profiles p
        where not p.is_admin and p.unlocked_at is null
          and now() < p.created_at + interval '7 days'
          and p.created_at + interval '7 days' <= now() + interval '3 days'),
      (select count(*) from public.point_events e
         join public.profiles p on p.id = e.user_id
        where not p.is_admin and e.kind = 'checkin' and e.day = p_day),
      (select count(*) from public.point_events e
         join public.profiles p on p.id = e.user_id
        where not p.is_admin and e.kind in ('game', 'iq') and e.day = p_day);
end;
$$;

revoke all on function public.admin_plan_summary(date) from public, anon;
grant execute on function public.admin_plan_summary(date) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Admin: kids overview table
-- ---------------------------------------------------------------------------
drop function if exists public.admin_kids_overview();
drop function if exists public.admin_kids_overview(date);
create function public.admin_kids_overview(p_day date default current_date)
returns table (
  id uuid,
  username text,
  display_name text,
  plan text,
  trial_ends_at timestamptz,
  unlocked_at timestamptz,
  overall_score bigint,
  points_today bigint,
  tests bigint,
  best_iq integer,
  last_activity timestamptz,
  checked_in_today boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;

  return query
    select p.id,
           p.username,
           p.display_name,
           (case
              when p.unlocked_at is not null then 'unlocked'
              when now() < p.created_at + interval '7 days' then 'trial'
              else 'free'
            end)::text,
           p.created_at + interval '7 days',
           p.unlocked_at,
           coalesce((select sum(e.points) from public.point_events e where e.user_id = p.id), 0),
           coalesce((select sum(e.points) from public.point_events e
                      where e.user_id = p.id and e.day = p_day), 0),
           (select count(*) from public.results r where r.user_id = p.id),
           (select max(r.iq_score) from public.results r where r.user_id = p.id),
           greatest(
             (select max(r.taken_at) from public.results r where r.user_id = p.id),
             (select max(e.created_at) from public.point_events e where e.user_id = p.id)
           ),
           exists (select 1 from public.point_events e
                    where e.user_id = p.id and e.kind = 'checkin' and e.day = p_day)
    from public.profiles p
    where not p.is_admin
    order by p.username;
end;
$$;

revoke all on function public.admin_kids_overview(date) from public, anon;
grant execute on function public.admin_kids_overview(date) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Admin: results for one kid (replaces the old version to add mode)
-- ---------------------------------------------------------------------------
drop function if exists public.admin_kid_results(uuid);
create function public.admin_kid_results(kid uuid)
returns table (
  id bigint,
  score integer,
  total integer,
  iq_score integer,
  taken_at timestamptz,
  seconds integer,
  band text,
  topics jsonb,
  mode text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;
  return query
    select r.id, r.score, r.total, r.iq_score, r.taken_at, r.seconds, r.band, r.topics, r.mode, r.created_at
    from public.results r
    where r.user_id = kid
    order by r.taken_at desc
    limit 200;
end;
$$;

revoke all on function public.admin_kid_results(uuid) from public, anon;
grant execute on function public.admin_kid_results(uuid) to authenticated;
