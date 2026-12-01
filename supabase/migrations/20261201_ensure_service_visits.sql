-- Ensure service_visits exists (fixes PGRST205 from send_service_visit)

create table if not exists public.service_visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  service_id bigint not null,
  contract_id bigint,
  visit_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.service_visits enable row level security;

drop policy if exists visits_own_read on public.service_visits;
create policy visits_own_read on public.service_visits for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.service_visits to authenticated;
grant all on public.service_visits to service_role;

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
