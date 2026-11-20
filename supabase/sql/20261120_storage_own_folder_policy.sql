-- C3a: Restrict storage writes to the owner's folder
-- This migration creates a storage policy that restricts uploads to authenticated users' own folders

create policy documents_own_folder on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))))
  with check (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))));
