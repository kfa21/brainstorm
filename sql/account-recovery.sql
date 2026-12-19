-- Brain Storm: account recovery and Google sign-in support.
-- Run this ONE file in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
--
-- What it adds:
--   1. handle_new_user() now also accepts Google sign-up metadata.
--      A Google sign-up has no username, so the trigger makes a safe
--      username from the email name plus a short unique suffix.
--      Email sign-up with username and display_name works as before.
--
-- The site also needs Supabase dashboard settings (not SQL):
--   - Auth > Providers > Email: turn OFF "Secure email change" so a user
--     with a username-only account can confirm a new recovery email.
--   - Auth > Providers > Google: enable Google with your client ID and secret.
--   - Auth > URL Configuration: allow https://kfa21.github.io/brainstorm/recover.html
--   - Auth > SMTP: use your own mail server for reliable reset emails.
-- See README.md, section "Accounts".

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_username text := lower(btrim(coalesce(v_meta->>'username', '')));
  v_display text;
  v_base text;
  v_id text := replace(new.id::text, '-', '');
  v_try integer := 0;
begin
  -- Email sign-up gives a username. Google sign-up does not, so make one.
  if v_username !~ '^[a-z0-9][a-z0-9_.]{2,19}$' then
    v_base := lower(split_part(coalesce(new.email, ''), '@', 1));
    v_base := regexp_replace(v_base, '[^a-z0-9]', '', 'g');
    if length(v_base) < 3 then
      v_base := 'user';
    end if;
    v_base := left(v_base, 12);
    loop
      v_username := v_base || '_' || substr(v_id, 1 + v_try, greatest(3, 7 - v_try));
      exit when not exists (select 1 from public.profiles p where p.username = v_username);
      v_try := v_try + 1;
      exit when v_try > 6;
    end loop;
  end if;

  v_display := btrim(coalesce(
    v_meta->>'display_name',
    v_meta->>'full_name',
    v_meta->>'name',
    ''
  ));
  if v_display = '' then
    v_display := v_username;
  end if;
  v_display := left(v_display, 20);

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, v_display)
  on conflict (id) do update
    set username = coalesce(nullif(public.profiles.username, ''), excluded.username),
        display_name = coalesce(nullif(public.profiles.display_name, ''), excluded.display_name);

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
