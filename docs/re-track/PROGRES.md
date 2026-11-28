# PROGRES RE:TRACK

Dokumen ini melacak pengembangan fitur Re:Track untuk sistem Re:Form.

## Ringkasan

| Fase | Status | Keterangan |
|------|--------|------------|
| 0 | ✅ Selesai | Audit repo dan rencana |
| 1 | ✅ Selesai | Koneksi Next.js ke Supabase |
| 2 | ✅ Selesai | Rancangan skema dan kebijakan akses |
| 3 | ✅ Selesai | Migrasi, RLS, dan pengujian |
| 4 | ✅ Selesai | Autentikasi dan peran |
| 5 | ✅ Selesai | Lapisan data dan logika |
| 6 | ✅ Selesai | Antarmuka Re:Track |
| 7 | ✅ Selesai | Workflow Persetujuan |
| 8 | ✅ Selesai | Verifikasi akhir |
| 9 | ✅ Selesai | Fitur tambahan 25 September 2026 |
| 10 | ✅ Selesai | Search, Sort, Pagination |
| 11 | ✅ Selesai | Push Notifications & PWA |
| 12 | ✅ Selesai | Modul Sesi Satu-Satu (One-on-One) Human Capital |

## Spesifikasi yang Disepakati

### Model RBAC

| Peran | Keterangan | Wewenang |
|-------|------------|----------|
| **Super Admin** | 1+ orang | Wewenang penuh, manajemen pengguna, assign peran |
| **HCM** | 1 orang | Persetujuan pekerjaan HC |
| **Karyawan Biasa** | N orang | Pekerjaan sendiri |

### Jenis Pekerjaan

| Jenis | Keterangan |
|-------|------------|
| **Harian** | Selesai dalam satu hari, perlu persetujuan HCM |
| **Proyek/Program** | Bertahap, perlu persetujuan HCM |
| **Kolaborasi** | Melibatkan pihak luar, perlu persetujuan HCM |

### Aturan Privasi

- Pekerjaan bisa ditandai privat
- Pekerjaan privat hanya terlihat oleh: pembuat, kolaborator, HCM
- Semua HC bisa melihat pekerjaan non-privat

### Aturan Persentase

- Selesai = 1
- Tertunda, Dibatalkan, Belum Mulai, Sedang Jalan = 0
- Tahap dibatalkan dikeluarkan dari penyebut

## Changelog

### Fase 12 - Modul Sesi Satu-Satu (One-on-One) Human Capital (2026-10-23)

**Database** (`supabase/migrations/20261023040040_sesi_satu_satu.sql`):
- Tabel `unit_kerja`, `sesi_satu_satu`, `sesi_identitas`, `sesi_skor`, `sesi_isu`
- RLS: hanya pembuat sesi (super_admin/hcm) yang dapat membaca dan mengubah sesinya
- Fungsi `rekap_sesi_satu_satu` dengan ambang anonimitas 5 yang ditegakkan di SQL
- Trigger soft delete yang menghapus nama penutur secara permanen

**Lapisan aplikasi:**
- `lib/sesi-satu-satu.ts` - konstanta instrumen, tipe baris, dan pembuat narasi rekap
- `lib/schemas/sesi-satu-satu.ts` - skema zod per langkah (strict)
- `lib/actions/sesi-satu-satu.ts` - query per fase dan server action

**Antarmuka:**
- `app/sesi-satu-satu` - satu halaman dengan tiga tab: sesi, tindak lanjut isu, rekap anonim
- `app/sesi-satu-satu/[id]/isi` - form berstepper enam langkah
- `components/sesi-satu-satu` - stepper ReUI, enam langkah, daftar, rekap
- Fase sesi: persiapan -> serah ke karyawan (skor + nilai) -> serah kembali (percakapan + isu + tinjau)
- Selama fase karyawan, judul dan isi langkah pemandu tidak dimuat ke klien

**Catatan:**
- `SKRIP_KERAHASIAAN` sudah berisi naskah draf untuk pengujian, wajib disetujui sebelum dipakai produksi
- `lib/supabase/types.ts` perlu di-generate ulang setelah migration di-push

### Fase 10 - Search, Sort & Pagination (2026-09-26)

**Database:**
- Migration 010: Tambah `tanggal_selesai` di tabel pekerjaan
- Migration 011: Update tabel kategori dengan `deskripsi` dan `color`

**UI Components:**
- `FilterPekerjaan` - Search dan sort controls
- `Pagination` - Pagination controls
- `DialogKategori` - Dialog untuk CRUD kategori
- `ColorPicker` - Color picker untuk kategori
- `DaftarPekerjaan` - List pekerjaan dengan accordion tahap
- `Toaster` - Toast notifications dengan Sonner
- `Accordion` - Accordion component

**Fitur Baru:**
- Pencarian pekerjaan berdasarkan nama
- Pengurutan (terbaru, terlama, nama A-Z, nama Z-A)
- Paginated list (10 per halaman default)
- Progress bar untuk proyek/kolaborasi
- Accordion tahap di list pekerjaan
- Tombol aksi (lihat, edit, hapus) di setiap kartu
- CRUD Kategori dengan dialog popup
- Color picker untuk kategori
- Toast notifications
- Tanggal human readable (date-fns)
- Sidebar styling dengan CSS variables (#2c2d4b primary, #f3c429 secondary)

**Perbaikan:**
- Icon outline consistency
- Format tanggal Indonesia

### Fase 11 - Push Notifications & PWA (2026-09-26)

**Database:**
- Migration 012: Tabel `push_subscriptions` untuk subscription user
- Migration 012: Tabel `scheduled_notifications` untuk deadline reminders

**UI Components:**
- `PushNotificationSettings` - Komponen pengaturan notifikasi di profil
- `ServiceWorkerRegistration` - Register service worker
- `app/manifest.ts` - PWA manifest
- `public/sw.js` - Service worker untuk push events

**Server Actions:**
- `simpanPushSubscription` - Simpan push subscription
- `hapusPushSubscription` - Hapus push subscription
- `kirimNotifikasiPekerjaanBaru` - Kirim notifikasi ke semua HC
- `jadwalkanDeadlineReminder` - Jadwalkan reminder 1 hari sebelum deadline
- `getDeadlineRemindersToSend` - Ambil reminder yang perlu dikirim

**Fitur PWA:**
- Install ke Home Screen (Android & iOS)
- Push Notifications
- Service Worker untuk background events

**Konfigurasi:**
- VAPID keys untuk push notifications
- PWA icons (SVG)
- Manifest dengan theme color

### Fase 9 - Fitur Tambahan 25 September 2026

**Database:**
- Migration 009: Tambah `tanggal_selesai` di tabel pekerjaan
- Migration 009: Tambah `catatan`, `alasan`, `tanggal_mulai` di tabel tahap
- Update view_persentase_pekerjaan dengan field `tahap_selesai`, `total_tahap`, `pekerjaan_nama`, `privat`, `pembuat_id`

**UI Components:**
- Buat `EditTahapDialog` - dialog untuk edit tahap dengan validasi alasan wajib
- Buat `TahapList` - komponen untuk menampilkan tahap dengan progress bar dan edit button
- Update `FormulirPekerjaan` dengan layout lebih rapi, tanggal selesai, auto-konversi ke kolaborasi
- Update `FormTahap` dengan tanggal mulai & selesai

**Fitur Baru:**
- Tanggal selesai untuk proyek/kolaborasi
- Edit tahap dengan dialog (nama, tanggal, status, catatan, alasan wajib untuk tertunda/dibatalkan)
- Progress bar dan persentase di detail pekerjaan
- Auto-konversi proyek ke kolaborasi jika ada kolaborator
- Fungsi `tambahKategori` dan `hapusKategori` untuk CRUD kategori

**Perbaikan Layout:**
- Form pekerjaan dengan grid layout lebih rapi
- Separator antar section
- Info auto-konversi saat tambah kolaborator

### Fase 8 - Verifikasi dan Perbaikan (2026-09-24)

- Perbaiki halaman detail pekerjaan untuk menggunakan AuthenticatedLayout
- Hapus folder `(authenticated)` yang tidak digunakan
- Verifikasi semua halaman menggunakan AuthenticatedLayout dengan konsisten
- Build berhasil tanpa error

### Fase 6 & 7 - Antarmuka dan Workflow (2026-09-24)

- Buat sidebar navigasi dengan `SidebarProvider`
- Buat halaman Beranda dengan statistik
- Buat halaman Re:Track dengan daftar pekerjaan
- Buat komponen FormTahap untuk menambah tahap
- Buat komponen MultiSelectKategori dan MultiSelectKolaborator
- Update FormulirPekerjaan dengan kategori dan kolaborator
- Buat halaman detail pekerjaan dengan tahap dan info
- Buat ActionButtons untuk workflow (kirim, setujui, kembalikan, hapus)
- Simplifikasi RLS untuk menghindari circular reference

### Fase 4 - Autentikasi dan Peran (2026-09-24)

- Buat Server Actions untuk login, register, logout
- Update LoginForm dan RegisterForm dengan fungsionalitas
- Buat helper profil: ambilProfil, ambilPeran, dll.
- Update middleware untuk proteksi rute
- Update CLAUDE.md dengan dokumentasi lengkap

### Fase 3 - Migrasi, RLS, dan Pengujian (2026-09-24)

- Buat 8 file migrasi SQL berurutan
- Enable RLS dan policies untuk semua tabel
- Generate TypeScript types dari database
- Apply migrasi ke proyek Supabase via CLI
- Kategori: administrasi, rekrutmen, l&d, stratejik, performance, od & culture, hcm, umum

### Fase 2 - Rancangan Skema dan Kebijakan Akses (2026-09-24)

- Rancang 6 enum types
- Rancang 6 tabel: profil, kategori, pekerjaan, tahap, pekerjaan_kolaborator, pekerjaan_kategori
- Rancang view view_persentase_pekerjaan
- Definisikan matriks akses RBAC untuk 3 peran

### Fase 1 - Koneksi Next.js ke Supabase (2026-09-24)

- Install `@supabase/ssr` dan `@supabase/supabase-js`
- Buat `.env.example` dengan template variabel lingkungan
- Buat `lib/lingkungan.ts` untuk validasi environment dengan Zod
- Buat `lib/supabase/peramban.ts` - klien Supabase untuk browser
- Buat `lib/supabase/server.ts` - klien Supabase untuk Server Components
- Buat `middleware.ts` untuk refresh sesi dan proteksi rute
- Buat `app/api/verifikasi/route.ts` untuk verifikasi koneksi
- Build berhasil tanpa error
