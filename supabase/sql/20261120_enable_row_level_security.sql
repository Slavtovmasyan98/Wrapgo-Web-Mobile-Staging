-- C2: Enable Row Level Security with owner-only policies

-- Enable RLS on all public tables
alter table public.drivers                 enable row level security;
alter table public.fleet_signed_contracts  enable row level security;
alter table public.driver_location_updates enable row level security;
alter table public.vehicles                enable row level security;
alter table public.campaigns               enable row level security;
alter table public.wrap_services           enable row level security;

-- Drivers: only read/write own row
create policy drivers_own on public.drivers for all to authenticated
  using (userid = (select auth.uid())) with check (userid = (select auth.uid()));

-- Contracts: read and update by email (temporary until M10)
create policy contracts_own_read on public.fleet_signed_contracts for select to authenticated
  using (driver_email = (select auth.jwt()->>'email'));

-- Temporary: the current app sets status itself. Remove in task M10.
create policy contracts_own_update on public.fleet_signed_contracts for update to authenticated
  using (driver_email = (select auth.jwt()->>'email'))
  with check (driver_email = (select auth.jwt()->>'email'));

-- Location updates: read/write own records (supports both userid and email)
create policy location_own on public.driver_location_updates for all to authenticated
  using (user_id = (select auth.uid()) or driver_email = (select auth.jwt()->>'email'))
  with check (user_id = (select auth.uid()));

-- Vehicles: read all, but only update/claim own (temporary until M8)
create policy vehicles_read on public.vehicles for select to authenticated using (true);
create policy vehicles_claim on public.vehicles for update to authenticated
  using (signeddriveremail is null or signeddriveremail = (select auth.jwt()->>'email'))
  with check (signeddriveremail = (select auth.jwt()->>'email'));

-- Campaigns and services: read-only for all authenticated users
create policy campaigns_read on public.campaigns for select to authenticated using (true);
create policy services_read  on public.wrap_services for select to authenticated using (true);
