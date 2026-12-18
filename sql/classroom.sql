-- Brain Storm: classroom plan for tuition centres and schools.
-- Run this ONE file in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
--
-- What it adds:
--   1. profiles.role ('kid' | 'teacher' | 'centre', default 'kid')
--   2. profiles.centre_until (timestamptz, null = no licence)
--   3. a stronger profiles guard: only an admin can change role or centre_until
--   4. classes and class_members tables (one class per kid, max 30 kids per class)
--   5. teacher functions: create class, list classes, class overview, class kids,
--      remove kid, view results of kids in the teacher's own class
--   6. kid functions: join class with a code, leave class, my class
--   7. admin functions: set role, set/end licence, teacher/centre list, classes list
--   8. my_plan() and results guard now treat kids in a licensed class as unlocked
--   9. admin summary/kids list only count kids and show class-licensed kids as unlocked
--
-- All functions are security definer and check the signed-in user.
-- No price is stored here. A licence is activated by the admin for any end date.

-- ---------------------------------------------------------------------------
-- 1. Role and licence columns on profiles
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists role text not null default 'kid';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('kid', 'teacher', 'centre'));
update public.profiles set role = 'kid' where role is null;

alter table public.profiles add column if not exists centre_until timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Guard on profiles: only an admin can change protected columns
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
     or new.created_at is distinct from old.created_at
     or new.role is distinct from old.role
     or new.centre_until is distinct from old.centre_until then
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
-- 3. Classes and class members
-- ---------------------------------------------------------------------------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  code text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists classes_teacher_idx on public.classes (teacher_id);
create unique index if not exists classes_code_idx on public.classes (code);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  kid_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, kid_id),
  constraint class_members_one_class unique (kid_id)
);
create index if not exists class_members_class_idx on public.class_members (class_id);
create index if not exists class_members_kid_idx on public.class_members (kid_id);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
revoke all on public.classes from anon, authenticated;
revoke all on public.class_members from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Teacher: create a class
-- ---------------------------------------------------------------------------
drop function if exists public.create_class(text);
create function public.create_class(p_name text)
returns table (
  id uuid,
  name text,
  code text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_name text;
  v_code text;
  v_id uuid;
  v_created timestamptz;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_try integer := 0;
  v_i integer;
begin
  if v_uid is null then
    raise exception 'not allowed';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role is null or v_role not in ('teacher', 'centre') then
    raise exception 'not allowed: only a teacher or centre account can make a class';
  end if;

  v_name := left(nullif(trim(coalesce(p_name, '')), ''), 60);
  if v_name is null then
    raise exception 'class name is required';
  end if;

  loop
    v_code := 'BS-';
    for v_i in 1..4 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes c where c.code = v_code);
    v_try := v_try + 1;
    if v_try >= 50 then
      raise exception 'could not make a class code';
    end if;
  end loop;

  insert into public.classes as c (teacher_id, name, code)
  values (v_uid, v_name, v_code)
  returning c.id, c.name, c.code, c.created_at
    into v_id, v_name, v_code, v_created;

  return query select v_id, v_name, v_code, v_created;
end;
$$;

revoke all on function public.create_class(text) from public, anon;
grant execute on function public.create_class(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Teacher: list my classes
-- ---------------------------------------------------------------------------
drop function if exists public.teacher_classes();
create function public.teacher_classes()
returns table (
  id uuid,
  name text,
  code text,
  created_at timestamptz,
  kid_count bigint,
  licensed boolean,
  licence_until timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_admin boolean := false;
begin
  if v_uid is null then
    raise exception 'not allowed';
  end if;
  select p.role, coalesce(p.is_admin, false) into v_role, v_admin
  from public.profiles p where p.id = v_uid;
  if v_role is null then
    raise exception 'not allowed';
  end if;
  if v_role not in ('teacher', 'centre') and not v_admin then
    raise exception 'not allowed';
  end if;

  return query
    select c.id, c.name, c.code, c.created_at,
           (select count(*) from public.class_members cm where cm.class_id = c.id),
           (t.centre_until is not null and t.centre_until > now()),
           t.centre_until
    from public.classes c
    join public.profiles t on t.id = c.teacher_id
    where c.teacher_id = v_uid or v_admin
    order by c.created_at desc, c.name;
end;
$$;

revoke all on function public.teacher_classes() from public, anon;
grant execute on function public.teacher_classes() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Teacher: class tiles and overview
-- ---------------------------------------------------------------------------
drop function if exists public.teacher_class_overview(uuid);
drop function if exists public.teacher_class_overview(uuid, date);
create function public.teacher_class_overview(p_class_id uuid, p_day date default current_date)
returns table (
  id uuid,
  name text,
  code text,
  teacher_id uuid,
  licence_until timestamptz,
  licensed boolean,
  kid_count bigint,
  visible_kids integer,
  active_today bigint,
  checkins_today bigint,
  games_tests_today bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;

  if not exists (
    select 1 from public.classes c
    where c.id = p_class_id
      and (c.teacher_id = auth.uid()
           or exists (select 1 from public.profiles a where a.id = auth.uid() and a.is_admin))
  ) then
    raise exception 'not allowed';
  end if;

  return query
    select c.id, c.name, c.code, c.teacher_id, t.centre_until,
           (t.centre_until is not null and t.centre_until > now()),
           (select count(*) from public.class_members cm where cm.class_id = c.id),
           case when t.centre_until is not null and t.centre_until > now() then 30 else 3 end,
           (select count(distinct e.user_id)
              from public.point_events e
              join public.class_members cm on cm.kid_id = e.user_id
             where cm.class_id = c.id and e.day = p_day),
           (select count(*)
              from public.point_events e
              join public.class_members cm on cm.kid_id = e.user_id
             where cm.class_id = c.id and e.kind = 'checkin' and e.day = p_day),
           (select count(*)
              from public.point_events e
              join public.class_members cm on cm.kid_id = e.user_id
             where cm.class_id = c.id and e.kind in ('game', 'iq') and e.day = p_day)
    from public.classes c
    join public.profiles t on t.id = c.teacher_id
    where c.id = p_class_id;
end;
$$;

revoke all on function public.teacher_class_overview(uuid, date) from public, anon;
grant execute on function public.teacher_class_overview(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Teacher: kids in a class (trial shows at most 3, licence shows up to 30)
-- ---------------------------------------------------------------------------
drop function if exists public.teacher_class_kids(uuid);
drop function if exists public.teacher_class_kids(uuid, date);
create function public.teacher_class_kids(p_class_id uuid, p_day date default current_date)
returns table (
  id uuid,
  username text,
  display_name text,
  plan text,
  trial_ends_at timestamptz,
  unlocked_at timestamptz,
  overall_score bigint,
  points_today bigint,
  checked_in_today boolean,
  last_activity timestamptz,
  best_iq integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_licensed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;

  if not exists (
    select 1 from public.classes c
    where c.id = p_class_id
      and (c.teacher_id = auth.uid()
           or exists (select 1 from public.profiles a where a.id = auth.uid() and a.is_admin))
  ) then
    raise exception 'not allowed';
  end if;

  select (t.centre_until is not null and t.centre_until > now())
    into v_licensed
  from public.classes c
  join public.profiles t on t.id = c.teacher_id
  where c.id = p_class_id;
  v_licensed := coalesce(v_licensed, false);

  return query
    select p.id,
           p.username,
           p.display_name,
           (case
              when v_licensed or p.unlocked_at is not null then 'unlocked'
              when now() < p.created_at + interval '7 days' then 'trial'
              else 'free'
            end)::text,
           p.created_at + interval '7 days',
           p.unlocked_at,
           coalesce((select sum(e.points) from public.point_events e where e.user_id = p.id), 0),
           coalesce((select sum(e.points) from public.point_events e
                      where e.user_id = p.id and e.day = p_day), 0),
           exists (select 1 from public.point_events e
                    where e.user_id = p.id and e.kind = 'checkin' and e.day = p_day),
           greatest(
             (select max(r.taken_at) from public.results r where r.user_id = p.id),
             (select max(e.created_at) from public.point_events e where e.user_id = p.id)
           ),
           (select max(r.iq_score) from public.results r
             where r.user_id = p.id and coalesce(r.mode, 'kid') = 'kid')
    from public.class_members cm
    join public.profiles p on p.id = cm.kid_id
    where cm.class_id = p_class_id
    order by coalesce(nullif(p.display_name, ''), p.username), p.username
    limit case when v_licensed then 30 else 3 end;
end;
$$;

revoke all on function public.teacher_class_kids(uuid, date) from public, anon;
grant execute on function public.teacher_class_kids(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Teacher: results for a kid in the teacher's own class
-- ---------------------------------------------------------------------------
drop function if exists public.teacher_kid_results(uuid);
create function public.teacher_kid_results(kid uuid)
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
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;

  if not exists (
    select 1 from public.profiles a where a.id = auth.uid() and a.is_admin
  ) and not exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.kid_id = kid and c.teacher_id = auth.uid()
  ) then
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

revoke all on function public.teacher_kid_results(uuid) from public, anon;
grant execute on function public.teacher_kid_results(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Teacher: remove a kid from a class
-- ---------------------------------------------------------------------------
drop function if exists public.teacher_remove_kid(uuid, uuid);
create function public.teacher_remove_kid(p_class_id uuid, kid uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_found boolean := false;
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;

  if not exists (
    select 1 from public.classes c
    where c.id = p_class_id
      and (c.teacher_id = auth.uid()
           or exists (select 1 from public.profiles a where a.id = auth.uid() and a.is_admin))
  ) then
    raise exception 'not allowed';
  end if;

  delete from public.class_members cm
  where cm.class_id = p_class_id and cm.kid_id = kid;
  v_found := found;
  return v_found;
end;
$$;

revoke all on function public.teacher_remove_kid(uuid, uuid) from public, anon;
grant execute on function public.teacher_remove_kid(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Kid: join a class with a code
-- ---------------------------------------------------------------------------
drop function if exists public.join_class(text);
create function public.join_class(p_code text)
returns table (
  class_id uuid,
  class_name text,
  teacher_username text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_admin boolean := false;
  v_code text;
  v_class_id uuid;
  v_class_name text;
  v_teacher_username text;
  v_existing uuid;
  v_count bigint;
begin
  if v_uid is null then
    raise exception 'not allowed';
  end if;

  select p.role, coalesce(p.is_admin, false) into v_role, v_admin
  from public.profiles p where p.id = v_uid;
  if v_role is null or v_role <> 'kid' or v_admin then
    raise exception 'not allowed: only a kid account can join a class';
  end if;

  v_code := upper(trim(coalesce(p_code, '')));
  if v_code = '' then
    raise exception 'class code not found';
  end if;

  select c.id, c.name, t.username
    into v_class_id, v_class_name, v_teacher_username
  from public.classes c
  join public.profiles t on t.id = c.teacher_id
  where c.code = v_code;
  if not found then
    raise exception 'class code not found';
  end if;

  select cm.class_id into v_existing
  from public.class_members cm where cm.kid_id = v_uid;
  if v_existing is not null then
    if v_existing = v_class_id then
      return query select v_class_id, v_class_name, v_teacher_username;
      return;
    end if;
    raise exception 'already in a class';
  end if;

  select count(*) into v_count
  from public.class_members cm where cm.class_id = v_class_id;
  if v_count >= 30 then
    raise exception 'class full';
  end if;

  begin
    insert into public.class_members (class_id, kid_id) values (v_class_id, v_uid);
  exception when unique_violation then
    raise exception 'already in a class';
  end;

  return query select v_class_id, v_class_name, v_teacher_username;
end;
$$;

revoke all on function public.join_class(text) from public, anon;
grant execute on function public.join_class(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Kid: leave my class
-- ---------------------------------------------------------------------------
drop function if exists public.leave_class();
create function public.leave_class()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_found boolean := false;
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;
  delete from public.class_members cm where cm.kid_id = auth.uid();
  v_found := found;
  return v_found;
end;
$$;

revoke all on function public.leave_class() from public, anon;
grant execute on function public.leave_class() to authenticated;

-- ---------------------------------------------------------------------------
-- 12. Kid: my class (only my own class name and teacher username)
-- ---------------------------------------------------------------------------
drop function if exists public.my_class();
create function public.my_class()
returns table (
  class_id uuid,
  class_name text,
  teacher_username text,
  joined_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;
  return query
    select c.id, c.name, t.username, cm.joined_at
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    join public.profiles t on t.id = c.teacher_id
    where cm.kid_id = auth.uid();
end;
$$;

revoke all on function public.my_class() from public, anon;
grant execute on function public.my_class() to authenticated;

-- ---------------------------------------------------------------------------
-- 13. Admin: set role (kid / teacher / centre)
-- ---------------------------------------------------------------------------
drop function if exists public.admin_set_role(uuid, text);
create function public.admin_set_role(kid uuid, p_role text)
returns table (
  id uuid,
  role text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;
  if p_role is null or p_role not in ('kid', 'teacher', 'centre') then
    raise exception 'unknown role';
  end if;
  if not exists (select 1 from public.profiles p where p.id = kid) then
    raise exception 'account not found';
  end if;

  if p_role <> 'kid' then
    delete from public.class_members cm where cm.kid_id = kid;
  end if;

  update public.profiles p
     set role = p_role,
         centre_until = case when p_role = 'kid' then null else p.centre_until end
   where p.id = kid;

  return query select p.id, p.role from public.profiles p where p.id = kid;
end;
$$;

revoke all on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. Admin: set, edit or end a centre licence
-- ---------------------------------------------------------------------------
drop function if exists public.admin_set_licence(uuid, timestamptz);
create function public.admin_set_licence(p_teacher uuid, p_until timestamptz)
returns table (
  id uuid,
  centre_until timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'not allowed';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_teacher and p.role in ('teacher', 'centre')
  ) then
    raise exception 'teacher not found';
  end if;

  update public.profiles p set centre_until = p_until where p.id = p_teacher;

  return query select p.id, p.centre_until from public.profiles p where p.id = p_teacher;
end;
$$;

revoke all on function public.admin_set_licence(uuid, timestamptz) from public, anon;
grant execute on function public.admin_set_licence(uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 15. Admin: teacher and centre accounts with licence and class counts
-- ---------------------------------------------------------------------------
drop function if exists public.admin_teachers_overview();
create function public.admin_teachers_overview()
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  centre_until timestamptz,
  licensed boolean,
  class_count bigint,
  kid_count bigint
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
    select p.id, p.username, p.display_name, p.role, p.centre_until,
           (p.centre_until is not null and p.centre_until > now()),
           (select count(*) from public.classes c where c.teacher_id = p.id),
           (select count(*)
              from public.class_members cm
              join public.classes c on c.id = cm.class_id
             where c.teacher_id = p.id)
    from public.profiles p
    where p.role in ('teacher', 'centre') and not p.is_admin
    order by p.username;
end;
$$;

revoke all on function public.admin_teachers_overview() from public, anon;
grant execute on function public.admin_teachers_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- 16. Admin: all classes with kid count and licence end date
-- ---------------------------------------------------------------------------
drop function if exists public.admin_classes_overview();
create function public.admin_classes_overview()
returns table (
  id uuid,
  name text,
  code text,
  teacher_id uuid,
  teacher_username text,
  teacher_display_name text,
  teacher_role text,
  kid_count bigint,
  licence_until timestamptz,
  licensed boolean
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
    select c.id, c.name, c.code, c.teacher_id, t.username, t.display_name, t.role,
           (select count(*) from public.class_members cm where cm.class_id = c.id),
           t.centre_until,
           (t.centre_until is not null and t.centre_until > now())
    from public.classes c
    join public.profiles t on t.id = c.teacher_id
    order by c.created_at desc, c.name;
end;
$$;

revoke all on function public.admin_classes_overview() from public, anon;
grant execute on function public.admin_classes_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- 17. Plan functions: a licensed class unlocks the kids in that class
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
  v_role text;
  v_created timestamptz;
  v_unlocked timestamptz;
  v_trial_end timestamptz;
  v_plan text;
  v_class_licensed boolean := false;
begin
  if auth.uid() is null then
    return query select 'free'::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  select p.role, p.created_at, p.unlocked_at
    into v_role, v_created, v_unlocked
  from public.profiles p
  where p.id = auth.uid();

  if not found then
    return query select 'free'::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  v_trial_end := v_created + interval '7 days';
  if v_role in ('teacher', 'centre') then
    return query select 'free'::text, v_trial_end, v_unlocked;
    return;
  end if;

  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    join public.profiles t on t.id = c.teacher_id
    where cm.kid_id = auth.uid()
      and t.centre_until is not null
      and t.centre_until > now()
  ) into v_class_licensed;

  if v_unlocked is not null or v_class_licensed then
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

create or replace function public.results_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_created timestamptz;
  v_unlocked timestamptz;
  v_trial_end timestamptz;
  v_plan text;
  v_class_licensed boolean := false;
  v_today integer;
begin
  new.created_at := now();
  if new.mode is null then new.mode := 'kid'; end if;
  if new.mode not in ('kid', 'adult') then raise exception 'plan limit: unknown test mode'; end if;

  select p.role, p.created_at, p.unlocked_at
    into v_role, v_created, v_unlocked
  from public.profiles p
  where p.id = new.user_id;

  if not found then
    raise exception 'not allowed';
  end if;
  if v_role in ('teacher', 'centre') then
    raise exception 'not allowed: teacher accounts do not take tests';
  end if;

  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    join public.profiles t on t.id = c.teacher_id
    where cm.kid_id = new.user_id
      and t.centre_until is not null
      and t.centre_until > now()
  ) into v_class_licensed;

  v_trial_end := v_created + interval '7 days';
  if v_unlocked is not null or v_class_licensed then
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

-- ---------------------------------------------------------------------------
-- 18. Admin summary and kids list: only role 'kid', class licence counts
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
      (select count(*) from public.profiles p
        where not p.is_admin and p.role = 'kid'),
      (select count(*) from public.profiles p
        where not p.is_admin and p.role = 'kid'
          and (p.unlocked_at is not null
               or exists (
                 select 1 from public.class_members cm
                 join public.classes c on c.id = cm.class_id
                 join public.profiles t on t.id = c.teacher_id
                 where cm.kid_id = p.id and t.centre_until is not null and t.centre_until > now()
               ))),
      (select count(*) from public.profiles p
        where not p.is_admin and p.role = 'kid'
          and p.unlocked_at is null
          and not exists (
            select 1 from public.class_members cm
            join public.classes c on c.id = cm.class_id
            join public.profiles t on t.id = c.teacher_id
            where cm.kid_id = p.id and t.centre_until is not null and t.centre_until > now()
          )
          and now() < p.created_at + interval '7 days'),
      (select count(*) from public.profiles p
        where not p.is_admin and p.role = 'kid'
          and p.unlocked_at is null
          and not exists (
            select 1 from public.class_members cm
            join public.classes c on c.id = cm.class_id
            join public.profiles t on t.id = c.teacher_id
            where cm.kid_id = p.id and t.centre_until is not null and t.centre_until > now()
          )
          and now() < p.created_at + interval '7 days'
          and p.created_at + interval '7 days' <= now() + interval '3 days'),
      (select count(*) from public.point_events e
         join public.profiles p on p.id = e.user_id
        where not p.is_admin and p.role = 'kid' and e.kind = 'checkin' and e.day = p_day),
      (select count(*) from public.point_events e
         join public.profiles p on p.id = e.user_id
        where not p.is_admin and p.role = 'kid' and e.kind in ('game', 'iq') and e.day = p_day);
end;
$$;

revoke all on function public.admin_plan_summary(date) from public, anon;
grant execute on function public.admin_plan_summary(date) to authenticated;

drop function if exists public.admin_kids_overview();
drop function if exists public.admin_kids_overview(date);
create function public.admin_kids_overview(p_day date default current_date)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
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
           p.role,
           (case
              when p.unlocked_at is not null
                   or exists (
                     select 1 from public.class_members cm
                     join public.classes c on c.id = cm.class_id
                     join public.profiles t on t.id = c.teacher_id
                     where cm.kid_id = p.id and t.centre_until is not null and t.centre_until > now()
                   ) then 'unlocked'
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
    where not p.is_admin and p.role = 'kid'
    order by p.username;
end;
$$;

revoke all on function public.admin_kids_overview(date) from public, anon;
grant execute on function public.admin_kids_overview(date) to authenticated;

-- Make the new functions and columns show up in the API at once.
notify pgrst, 'reload schema';
