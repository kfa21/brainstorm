-- Brain Storm: contact page messages.
-- Run this once in the Supabase SQL editor (project kqifndeycnohvjtcqixt).
-- Anyone may send one message. Only an admin can read or delete messages.
-- There is no reply email address on the site, so messages wait in the owner
-- admin page until the owner reads them.

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  topic text not null check (char_length(topic) between 1 and 60),
  name text not null default '' check (char_length(name) <= 80),
  reply_email text check (reply_email is null or (char_length(reply_email) <= 254 and position('@' in reply_email) > 1)),
  message text not null check (char_length(message) between 5 and 2000)
);

create index if not exists contact_messages_created_at on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

-- Anyone may send a message. No one may read messages except an admin.
drop policy if exists "contact_messages send" on public.contact_messages;
create policy "contact_messages send" on public.contact_messages
  for insert to anon, authenticated
  with check (
    char_length(topic) between 1 and 60
    and char_length(name) <= 80
    and char_length(message) between 5 and 2000
  );

drop policy if exists "contact_messages admin read" on public.contact_messages;
create policy "contact_messages admin read" on public.contact_messages
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

drop policy if exists "contact_messages admin delete" on public.contact_messages;
create policy "contact_messages admin delete" on public.contact_messages
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

revoke all on public.contact_messages from anon, authenticated;
grant insert on public.contact_messages to anon, authenticated;
grant select, delete on public.contact_messages to authenticated;
