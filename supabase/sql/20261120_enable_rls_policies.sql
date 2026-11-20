-- C2: Enable Row Level Security with owner-only policies
-- This migration enables RLS on all tables and creates owner-only access policies

-- Enable Row Level Security on all public tables
alter table public.drivers                 enable row level security;
alter table public.fleet_signed_contracts  enable row level security;
alter table public.driver_location_updates enable row level security;
alter table public.vehicles                enable row level security;
alter table public.campaigns               enable row level security;
alter table public.wrap_services           enable row level security;

-- Drivers: each user can only access their own row
create policy drivers_own on public.drivers for all to authenticated
  using (userid = (select auth.uid())) with check (userid = (select auth.uid()));

-- Fleet Signed Contracts: drivers can read and update (temporarily) their own contracts
-- Task M10 will remove the update policy once wrap photos are submitted through a function
create policy contracts_own_read on public.fleet_signed_contracts for select to authenticated
  using (driver_email = (select auth.jwt()->>'email'));

create policy contracts_own_update on public.fleet_signed_contracts for update to authenticated
  using (driver_email = (select auth.jwt()->>'email'))
  with check (driver_email = (select auth.jwt()->>'email'));

-- Driver Location Updates: authenticated users can insert their own updates
-- or updates with their user_id
create policy location_own on public.driver_location_updates for all to authenticated
  using (user_id = (select auth.uid()) or driver_email = (select auth.jwt()->>'email'))
  with check (user_id = (select auth.uid()));

-- Vehicles: temporary read-only for all authenticated users (task M8 will tighten this)
-- Users can claim vehicles if not yet claimed
create policy vehicles_read on public.vehicles for select to authenticated using (true);
create policy vehicles_claim on public.vehicles for update to authenticated
  using (signeddriveremail is null or signeddriveremail = (select auth.jwt()->>'email'))
  with check (signeddriveremail = (select auth.jwt()->>'email'));

-- Campaigns and Services: read-only for all authenticated users
create policy campaigns_read on public.campaigns for select to authenticated using (true);
create policy services_read  on public.wrap_services for select to authenticated using (true);
