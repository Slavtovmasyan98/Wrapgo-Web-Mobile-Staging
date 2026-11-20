-- Phase 3: C3b. Make the storage bucket private and read through signed URLs
-- Closes the security gap where selfies and vehicle documents are publicly readable
-- Updates existing URLs to use bare paths instead of public URLs

-- Update driver table to store bare paths instead of public URLs
update public.drivers
   set selfie = regexp_replace(selfie, '^.*/object/public/documents/', '')
 where selfie like '%/object/public/documents/%';

-- Update vehicle table to store bare paths
update public.vehicles
   set left_img = regexp_replace(left_img, '^.*/object/public/documents/', '')
 where left_img like '%/object/public/documents/%';

update public.vehicles
   set right_img = regexp_replace(right_img, '^.*/object/public/documents/', '')
 where right_img like '%/object/public/documents/%';

update public.vehicles
   set registration_front = regexp_replace(registration_front, '^.*/object/public/documents/', '')
 where registration_front like '%/object/public/documents/%';

update public.vehicles
   set registration_back = regexp_replace(registration_back, '^.*/object/public/documents/', '')
 where registration_back like '%/object/public/documents/%';

-- Note: Making the bucket private must be done in the Supabase dashboard
-- Dashboard > Storage > documents > Edit > Uncheck "Make this storage public"
-- The RLS policy documents_own_folder from task C3a already grants access to owners
