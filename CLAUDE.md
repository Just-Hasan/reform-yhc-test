# Re:Form - Sistem Re:Track Human Capital

## Cakupan Proyek
- **Fokus**: Human Capital yayasan pendidikan di Banjarmasin
- **Fitur utama**: Re:Track (pelacakan pekerjaan HC)
- **Pengguna**: Tim Human Capital (Super Admin, HCM, Karyawan)
- **Zona waktu**: WITA (Asia/Makassar, UTC+8)

## Di Luar Cakupan
- Kalender bersama / pembagian pekerjaan ke kalender
- Analytics, Time to Hire
- Beranda dengan analitik

## Model RBAC

| Peran | Keterangan | Wewenang |
|-------|------------|----------|
| **super_admin** | 1+ orang | Wewenang penuh, manajemen pengguna, assign peran |
| **hcm** | 1 orang | Persetujuan pekerjaan HC |
| **karyawan** | N orang | Pekerjaan sendiri |

**Catatan**: Peran disimpan di tabel `public.profil` (BUKAN di `user_metadata`).

## Aturan Bahasa (Wajib Bahasa Indonesia)

### Penamaan
- **Database**: `snake_case` (contoh: `nama_pekerjaan`, `dibuat_di`)
- **Berkas/folder**: `kebab-case` (contoh: `login-form.tsx`, `pekerjaan-baru/`)
- **TypeScript**: `camelCase` untuk variabel/fungsi, `PascalCase` untuk komponen/tipe
- **Enum values**: `snake_case` Indonesia (contoh: `belum_mulai`, `sedang_jalan`)

### Pengecualian (Tetap Bahasa Inggris)
- Kata kunci SQL/TypeScript/framework
- Nama API library (metode Supabase, React, Zod, dll.)
- Awalan hook: `use`, `use-`
- Nama berkas khusus Next.js: `page.tsx`, `layout.tsx`, `route.ts`, `middleware.ts`
- Direktif: `'use client'`, `'use server'`

### Contoh
```typescript
// Fungsi
function ambilDaftarPekerjaan() { }
function hitungPersentase(tahap: Tahap[]) { }

// Komponen
function KartuPekerjaan() { }
function FormulirPekerjaan() { }
function EditorTahap() { }

// Enum
type StatusTahap = 'belum_mulai' | 'sedang_jalan' | 'tertunda' | 'selesai' | 'dibatalkan';
```

## Struktur Folder

```
app/
├── layout.tsx           # Root layout
├── page.tsx             # Homepage (redirect ke /pekerjaan jika login)
├── login/page.tsx       # Halaman login
├── register/page.tsx    # Halaman register
├── pekerjaan/           # Daftar pekerjaan
│   ├── page.tsx
│   ├── baru/page.tsx    # Form pekerjaan baru
│   └── [id]/page.tsx   # Detail pekerjaan
├── persetujuan/         # Antrean persetujuan HCM
│   └── page.tsx
└── api/                # API routes (jika perlu)

components/
├── ui/                 # Komponen shadcn
├── login-form.tsx
├── register-form.tsx
└── ...

lib/
├── supabase/
│   ├── index.ts        # Barrel export
│   ├── peramban.ts     # Klien browser
│   ├── server.ts       # Klien server
│   ├── autentikasi.ts  # Login, register, logout
│   ├── profil.ts       # Helper profil & peran
│   └── types.ts       # TypeScript types
├── lingkungan.ts        # Validasi env
└── utils.ts            # Utilitas

supabase/
├── migrations/         # Migrasi SQL (berurutan)
├── seed.sql           # Data contoh
└── verifikasi_akses.sql # Skrip tes RLS

docs/re-track/
└── PROGRES.md         # Dokumentasi progres
```

## Perintah

```bash
npm run dev     # Development
npm run build   # Build produksi
npm run lint    # Linting
npm test        # Testing (jika ada)
```

## Spesifikasi Re:Track

### Jenis Pekerjaan

| Jenis | Keterangan |
|-------|------------|
| **harian** | Selesai dalam satu hari, wajib ada hasil, perlu persetujuan HCM |
| **proyek** | Bertahap dengan tahap (sub-tasks), perlu persetujuan HCM |
| **kolaborasi** | Melibatkan pihak luar, wajib pihak & lingkup, perlu persetujuan HCM |

### Aturan Privasi
- Pekerjaan bisa ditandai `privat = true`
- Pekerjaan privat hanya terlihat oleh: pembuat, penanggung jawab, kolaborator, HCM
- Semua HC bisa melihat pekerjaan non-privat

### Aturan Persentase
- Selesai = 100%
- Tahap dibatalkan dikeluarkan dari penyebut
- Rumus: `(jumlah_selesai / total_tahap_non_batal) * 100`

### Kategori
1. administrasi
2. rekrutmen
3. l&d
4. stratejik
5. performance
6. od & culture
7. hcm
8. umum

## Keamanan

- **RLS wajib** di semua tabel
- Peran di database (BUKAN `user_metadata`)
- Kunci service_role TIDAK di kode klien
- Validasi input dengan Zod
- Server-side verification untuk otorisasi

## Teknologi

- Next.js 16.3.5 (App Router)
- React 19
- TypeScript strict
- Tailwind CSS v4
- shadcn/ui
- Supabase (Auth, Database, RLS)
