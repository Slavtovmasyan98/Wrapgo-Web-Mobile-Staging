-- C3a: Restrict storage writes to the owner's folder

-- Allow writes only to storage paths that match the caller's identity
-- Supports three folder formats:
-- 1. vehicle-documents/{userid}/ - Phase 2 format using user ID
-- 2. vehicle-documents/{email}/ - Current app format using email
-- 3. vehicle-documents/{carid}/ - Wrap photo folder using car ID

create policy documents_own_folder on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))))
  with check (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))));
