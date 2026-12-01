-- ============================================================
-- ZEVORA WORKSPACE - PROFILE SELF-INSERT & REALTIME TABLES
-- Mengizinkan founder terautentikasi membuat baris profilnya sendiri
-- apabila akun auth.users dibuat sebelum migrasi awal, serta menambahkan
-- tabel projects dan project_payments ke publikasi realtime.
-- ============================================================

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'self_insert_profile'
  ) then
    create policy "self_insert_profile" on public.profiles
      for insert to authenticated
      with check ((select auth.uid()) = id);
  end if;
end $$;

do $$
begin
  begin
    alter publication supabase_realtime add table public.projects;
  exception
    when duplicate_object then null;
  end;

  begin
    alter publication supabase_realtime add table public.project_payments;
  exception
    when duplicate_object then null;
  end;
end $$;
