-- C1a: Deploy the send_service_visit function and table

create table public.service_visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  service_id bigint not null,
  contract_id bigint,
  visit_at timestamptz not null,
  created_at timestamptz not null default now());

alter table public.service_visits enable row level security;

create policy visits_own_read on public.service_visits for select to authenticated
  using (user_id = (select auth.uid()));
