-- Case-insensitive invite code lookups
-- This migration updates lookup_vehicle and claim_vehicle functions to use case-insensitive comparison

create or replace function public.lookup_vehicle(code text)
returns table (mark text, model text, year int)
language sql stable security definer set search_path = public as $$
  select mark, model, year::int from vehicles where lower(invite_code) = lower(code) and used is not true
$$;

grant execute on function public.lookup_vehicle(text) to authenticated;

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
