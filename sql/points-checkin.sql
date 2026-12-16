-- Brain Storm: points, daily check-in and the admin columns for them.
-- Run this once in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
-- A kid reads and adds only their own point rows. An admin reads all.
-- The guard trigger sets the points and caps the rows per day, so editing
-- the page cannot make up a big score.

-- 1. Point events: one row for each finished game, IQ test or check-in.
create table if not exists public.point_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('game', 'iq', 'checkin')),
  points integer not null check (points > 0 and points <= 50),
  day date not null,
  created_at timestamptz not null default now()
);

create index if not exists point_events_user_day on public.point_events (user_id, day);
create unique index if not exists point_events_one_checkin_day
  on public.point_events (user_id, day) where kind = 'checkin';

alter table public.point_events enable row level security;

drop policy if exists "point_events read own or admin" on public.point_events;
create policy "point_events read own or admin" on public.point_events
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
  );

drop policy if exists "point_events add own" on public.point_events;
create policy "point_events add own" on public.point_events
  for insert to authenticated
  with check (user_id = auth.uid());

revoke all on public.point_events from anon;
grant select, insert on public.point_events to authenticated;
grant usage, select on sequence public.point_events_id_seq to authenticated;

-- 2. Guard: set the points for the kind, keep the day near today, cap the day.
create or replace function public.point_events_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  new.day := coalesce(new.day, current_date);
  if new.day < current_date - 1 or new.day > current_date + 1 then
    raise exception 'day out of range';
  end if;
  if new.kind = 'checkin' then
    new.points := 5;
  elsif new.kind = 'game' then
    new.points := greatest(5, least(8, coalesce(new.points, 5)));
    select count(*) into n from public.point_events
      where user_id = new.user_id and kind = 'game' and day = new.day;
    if n >= 20 then raise exception 'daily limit reached'; end if;
  elsif new.kind = 'iq' then
    new.points := greatest(15, least(20, coalesce(new.points, 15)));
    select count(*) into n from public.point_events
      where user_id = new.user_id and kind = 'iq' and day = new.day;
    if n >= 10 then raise exception 'daily limit reached'; end if;
  else
    raise exception 'unknown kind';
  end if;
  return new;
end;
$$;

drop trigger if exists point_events_guard on public.point_events;
create trigger point_events_guard
before insert on public.point_events
for each row execute function public.point_events_guard();

-- 3. My points: overall score, points today, check-in points, streak.
create or replace function public.my_points(p_day date default current_date)
returns table (
  overall_score bigint,
  points_today bigint,
  checkin_points bigint,
  streak integer,
  checked_in_today boolean
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  d date;
  prev date;
  run integer := 0;
  today_checked boolean := false;
begin
  select coalesce(sum(points), 0),
         coalesce(sum(points) filter (where day = p_day), 0),
         coalesce(sum(points) filter (where kind = 'checkin'), 0)
    into overall_score, points_today, checkin_points
  from public.point_events
  where user_id = auth.uid();

  select exists (
    select 1 from public.point_events
    where user_id = auth.uid() and kind = 'checkin' and day = p_day
  ) into today_checked;

  select max(day) into d
  from public.point_events
  where user_id = auth.uid() and kind = 'checkin' and day <= p_day;

  if d is not null and d >= p_day - 1 then
    run := 1;
    prev := d;
    loop
      select max(day) into d
      from public.point_events
      where user_id = auth.uid() and kind = 'checkin' and day < prev;
      exit when d is null or d <> prev - 1;
      run := run + 1;
      prev := d;
    end loop;
  end if;

  streak := run;
  checked_in_today := today_checked;
  return next;
end;
$$;

revoke all on function public.my_points(date) from public, anon;
grant execute on function public.my_points(date) to authenticated;

-- 4. Admin list: add overall score, points today and today's check-in.
drop function if exists public.admin_list_kids();
drop function if exists public.admin_list_kids(date);

create function public.admin_list_kids(p_day date default current_date)
returns table (
  id uuid,
  username text,
  display_name text,
  tests bigint,
  best_score integer,
  best_total integer,
  best_iq integer,
  last_taken timestamptz,
  overall_score bigint,
  points_today bigint,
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
    select p.id, p.username, p.display_name,
           (select count(*) from public.results r where r.user_id = p.id),
           (select max(r.score) from public.results r where r.user_id = p.id),
           (select max(r.total) from public.results r where r.user_id = p.id),
           (select max(r.iq_score) from public.results r where r.user_id = p.id),
           (select max(r.taken_at) from public.results r where r.user_id = p.id),
           coalesce((select sum(e.points) from public.point_events e where e.user_id = p.id), 0),
           coalesce((select sum(e.points) from public.point_events e where e.user_id = p.id and e.day = p_day), 0),
           exists (select 1 from public.point_events e where e.user_id = p.id and e.kind = 'checkin' and e.day = p_day)
    from public.profiles p
    order by p.username;
end;
$$;

revoke all on function public.admin_list_kids(date) from public, anon;
grant execute on function public.admin_list_kids(date) to authenticated;
