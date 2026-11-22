-- M8: Add claim_vehicle function and stop exposing all vehicle columns

create or replace function public.claim_vehicle(code text)
returns table (mark text, model text, year int, plate text)
language sql security definer set search_path = public as $$
  update vehicles
     set used = true, signeddriveremail = auth.jwt()->>'email'
   where lower(invite_code) = lower(code)
     and (used is not true or signeddriveremail = auth.jwt()->>'email')
  returning mark, model, year::int, plate
$$;

revoke execute on function public.claim_vehicle(text) from anon, public;
grant execute on function public.claim_vehicle(text) to authenticated;

-- Note: After Phase 2 release is adopted and old builds are gone,
-- replace the vehicles_read policy from C2 with an owner-only one:
-- drop policy vehicles_read on public.vehicles;
-- create policy vehicles_own_read on public.vehicles for select to authenticated
--   using (signeddriveremail = (select auth.jwt()->>'email'));
