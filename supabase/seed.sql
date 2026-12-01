-- ============================================================
-- ZEVORA SEED HELPER (3 FOUNDER)
-- ============================================================
-- Langkah:
-- 1. Matikan Public Signup di Supabase Auth Settings (Authentication -> Providers -> Email).
-- 2. Invite 3 founder via Supabase Dashboard (Authentication -> Users -> Invite User).
-- 3. Trigger otomatis di migrasi akan membuat baris di public.profiles.
-- 4. Ganti email di bawah dengan email masing-masing founder, lalu jalankan di SQL Editor
--    untuk menyetel nama lengkap dan label keahlian awal mereka.

/*
update public.profiles p
set
  full_name = v.full_name,
  specialties = v.specialties,
  daily_status = v.daily_status
from (
  values
    ('akmal@zevora.id', 'Akmal Syailendra Santosa', array['Fullstack', 'Frontend', 'UI/UX'], 'Siap kerjakan sprint'),
    ('mikail@zevora.id', 'Mikail Ivan Prasetya', array['Fullstack', 'Backend', 'Database'], 'Siap kerjakan sprint'),
    ('hanif@zevora.id', 'Hanif Sudrajat', array['Fullstack', 'Frontend', 'DevOps'], 'Siap kerjakan sprint')
) as v(email, full_name, specialties, daily_status)
join auth.users u on lower(u.email) = lower(v.email)
where p.id = u.id;
*/
