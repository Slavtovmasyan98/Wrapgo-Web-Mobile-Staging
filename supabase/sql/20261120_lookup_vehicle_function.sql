create or replace function public.lookup_vehicle(code text)
returns table (mark text, model text, year int)
language sql stable security definer set search_path = public as $$
  select mark, model, year::int from vehicles where lower(invite_code) = lower(code) and used is not true
$$;

grant execute on function public.lookup_vehicle(text) to authenticated;
