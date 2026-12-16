-- Brain Storm: IQ-style score on results, and admin list of all kids.
-- Run this once in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
-- It does not change the row rules (RLS): a kid still reads only their own rows.
-- The two admin functions check profiles.is_admin and are the only way an admin
-- reads other kids' data.

-- 1. IQ-style score: mean 100, standard deviation 15, 15/25 = 100.
alter table public.results add column if not exists iq_score integer;

update public.results
set iq_score = greatest(40, least(160,
      round(100 + 75.0 * (score::numeric / nullif(total, 0) - 0.6))::int))
where iq_score is null;

create or replace function public.results_set_iq_score()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.iq_score := greatest(40, least(160,
    round(100 + 75.0 * (coalesce(new.score, 0)::numeric / nullif(new.total, 0) - 0.6))::int));
  return new;
end;
$$;

drop trigger if exists results_set_iq_score on public.results;
create trigger results_set_iq_score
before insert or update of score, total on public.results
for each row execute function public.results_set_iq_score();

-- 2. Admin list: every kid with tests count, best score and last test date.
create or replace function public.admin_list_kids()
returns table (
  id uuid,
  username text,
  display_name text,
  tests bigint,
  best_score integer,
  best_total integer,
  best_iq integer,
  last_taken timestamptz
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
           count(r.id),
           max(r.score),
           max(r.total),
           max(r.iq_score),
           max(r.taken_at)
    from public.profiles p
    left join public.results r on r.user_id = p.id
    group by p.id, p.username, p.display_name
    order by p.username;
end;
$$;

-- 3. Admin results for one kid.
-- Drop first: create or replace cannot change the return type (id is bigint, not uuid).
drop function if exists public.admin_kid_results(uuid);
create or replace function public.admin_kid_results(kid uuid)
returns table (
  id bigint,
  score integer,
  total integer,
  iq_score integer,
  taken_at timestamptz,
  seconds integer,
  band text,
  topics jsonb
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
    select r.id, r.score, r.total, r.iq_score, r.taken_at, r.seconds, r.band, r.topics
    from public.results r
    where r.user_id = kid
    order by r.taken_at desc
    limit 50;
end;
$$;

revoke all on function public.admin_list_kids() from public, anon;
grant execute on function public.admin_list_kids() to authenticated;
revoke all on function public.admin_kid_results(uuid) from public, anon;
grant execute on function public.admin_kid_results(uuid) to authenticated;
