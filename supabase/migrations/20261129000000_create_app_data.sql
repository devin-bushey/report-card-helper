-- One row per teacher holding their whole AppData. Applied to the project on 2026-11-29.
create table public.app_data (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  rev integer not null default 1,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_data enable row level security;

create policy "Teachers manage their own data" on public.app_data
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.app_data from anon;
grant select, insert, update, delete on public.app_data to authenticated;
