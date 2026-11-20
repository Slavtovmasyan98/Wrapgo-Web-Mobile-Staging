-- Phase 3: M10. Submit wrap photos through one database function
-- Creates a unified transaction for updating vehicle and contract in one step
-- Prevents partial updates that leave contracts in inconsistent states

create or replace function public.submit_wrap_photos(p_contract bigint, p_left text, p_right text)
returns void language plpgsql security definer set search_path = public as $$
declare mail text := auth.jwt()->>'email';
begin
  if p_left is null or p_right is null then raise exception 'both photos are required'; end if;

  update vehicles set left_img = p_left, right_img = p_right where signeddriveremail = mail;
  if not found then raise exception 'no vehicle assigned'; end if;

  update fleet_signed_contracts set status = 'under review', signed_at = now()
   where contract_id = p_contract and driver_email = mail and lower(trim(status)) = 'in progress';
  if not found then raise exception 'contract not eligible'; end if;
end $$;

grant execute on function public.submit_wrap_photos(bigint, text, text) to authenticated;

-- Remove the temporary policy that allowed drivers to update contract status
-- This was needed during Phase 2 while the app set status itself
-- From task C2: drop policy contracts_own_update on public.fleet_signed_contracts;
