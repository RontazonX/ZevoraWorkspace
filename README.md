# Zevora Management Workspace 

Platform internal monitoring pekerjaan, pembagian tugas, Quick Links Vault, pelacakan termin pembayaran, dan Client Progress Portal untuk 3 founder **Zevora**:

- **Akmal Syailendra Santosa**
- **Mikail Ivan Prasetya**
- **Hanif Sudrajat**

## Stack & Design System

- **Framework:** Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Estetika & Interaksi:** Apple HIG (macOS & iOS), Motion (`framer-motion` spring `stiffness: 400, damping: 30` + `whileTap={{ scale: 0.96 }}`), Lucide Icons (`strokeWidth={1.75}`), `vaul` (mobile bottom sheet), dan `cmdk` (`Cmd + K` Spotlight).
- **Backend & Database:** Supabase (PostgreSQL + Auth + Realtime + RLS) dengan **Mode Preview Lokal** otomatis jika `.env.local` belum diisi.

## Cara Menjalankan (Lokal)

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Tanpa `.env.local`, Zevora langsung berjalan dalam **Mode Preview Lokal** (`localStorage`) lengkap dengan profil 3 founder dan template proyek `[Contoh]` yang dapat disunting atau dikosongkan dalam 1 klik.

## Menghubungkan ke Supabase (Produksi Tim)

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Jalankan file migrasi SQL di SQL Editor Supabase:
   `supabase/migrations/20261130000000_zevora_init.sql`
3. Matikan *Public Signup* di **Authentication -> Providers -> Email**, lalu undang 3 akun founder melalui **Authentication -> Users -> Invite User**.
4. Daftarkan ketiga UUID founder ke tabel `public.profiles` menggunakan template pada `supabase/seed.sql`.
5. Salin `.env.example` menjadi `.env.local`, lalu isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` (khusus server-side untuk `/portal/[token]`).
6. Jalankan ulang `npm run dev`.
