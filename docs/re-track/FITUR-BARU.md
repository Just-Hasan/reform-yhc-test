# Fitur Baru & Perbaikan - 25-26 September 2026

Dokumen ini melacak semua fitur baru dan perbaikan yang diminta.

## Fitur Baru

### 1. Tanggal Selesai untuk Proyek/Kolaborasi ✅
- Tambahkan field `tanggal_selesai` di tabel pekerjaan
- Tampilkan di form dan detail pekerjaan
- Validasi: tanggal selesai tidak boleh sebelum tanggal mulai

### 2. CRUD Kategori ✅
- Tabel `kategori` dengan fields: `id`, `nama`, `deskripsi`, `color`, `dibuat_di`
- Dialog untuk tambah/edit/hapus kategori (popup dialog, bukan halaman baru)
- Color picker untuk memilih warna kategori
- RLS: semua authenticated bisa akses

### 3. Auto-konversi Proyek ke Kolaborasi ⏳
- Jika menambahkan kolaborator ke proyek, otomatis ubah jenis ke "kolaborasi"
- Jika kolaborator dihapus dan hanya tinggal pembuat, bisa kembali ke "proyek"

### 4. Edit Tahap dengan Dialog ⏳
- Popup dialog untuk edit tahap
- Fields: nama, tanggal mulai & selesai, status, catatan
- Validasi: alasan WAJIB untuk status "tertunda" atau "dibatalkan"

### 5. Tampilan Tahap di List Pekerjaan ✅
- Accordion di setiap kartu proyek/kolaborasi
- Tampilkan daftar tahap yang bisa expand/collapse
- Tampilkan status setiap tahap

### 6. Tombol Aksi di Kartu Pekerjaan ✅
- Posisi: pojok kanan atas setiap kartu
- Tombol: Lihat, Edit, Hapus
- Edit/Hapus: hanya untuk pemilik pekerjaan

### 7. Persentase di List Pekerjaan ✅
- Tampilkan progress bar untuk proyek/kolaborasi
- Format: "X dari Y tahap (Z%)"

### 8. Tanggal Human Readable ✅
- Gunakan date-fns untuk format tanggal
- Format Indonesia: "Senin, 27 September 2026"

### 9. Toast Notifications ✅
- Gunakan Sonner untuk notifications
- Untuk: success, error, warning notifications

### 10. Search Pekerjaan ✅
- Input pencarian berdasarkan nama pekerjaan
- Real-time atau debounced search

### 11. Sort Pekerjaan ✅
- Dropdown dengan opsi:
  - Terbaru (default)
  - Terlama
  - Nama A-Z
  - Nama Z-A

### 12. Pagination ✅
- Default 10 items per halaman
- Shadcn Pagination component
- Tampilkan total count dan halaman

### 13. Sidebar Styling ✅
- Background: `#2c2d4b` (primary)
- Secondary: `#f3c429`
- CSS Variables untuk reuse

### 14. Edit Detail Pekerjaan ⏳
- Edit nama, tanggal, keterangan langsung di halaman detail
- Gunakan dialog atau inline edit

### 15. Push Notifications (PWA) ✅
- Service Worker untuk push notifications
- PWA manifest untuk install ke HP
- Pengaturan notifikasi di halaman profil
- Kirim notifikasi saat pekerjaan non-privat dibuat
- Deadline reminder (1 hari sebelum deadline)

## Perbaikan

### P1. Error Validasi Tanggal ✅
- Perbaiki validasi `tanggalHarapan` - seharusnya YYYY-MM-DD
- Gunakan library date untuk parsing

### P2. Validasi Tanggal Mulai/Selesai ⏳
- Tanggal selesai TIDAK boleh sebelum tanggal mulai
- Tampilkan error message yang jelas

### P3. Icon Style ✅
- Gunakan outline icons saja
- Konsisten satu gaya (lucide-react)

## Changelog

### 2026-09-26 - Push Notifications & PWA

**Database:**
- Migration 012: Tabel `push_subscriptions` untuk menyimpan subscription user
- Migration 012: Tabel `scheduled_notifications` untuk deadline reminders

**UI Components:**
- `PushNotificationSettings` - UI pengaturan notifikasi di profil
- `ServiceWorkerRegistration` - Register service worker
- PWA manifest (`app/manifest.ts`)
- Service Worker (`public/sw.js`)

**Server Actions:**
- `simpanPushSubscription` - Simpan push subscription
- `hapusPushSubscription` - Hapus push subscription
- `kirimNotifikasiPekerjaanBaru` - Kirim notifikasi ke semua HC
- `jadwalkanDeadlineReminder` - Jadwalkan reminder deadline
- `getDeadlineRemindersToSend` - Ambil reminder yang perlu dikirim

**Konfigurasi:**
- VAPID keys untuk push notifications
- PWA icons (SVG)

### 2026-09-25 - Penambahan Fitur Besar

**Database:**
- Migration 010: Tambah `tanggal_selesai` di tabel pekerjaan
- Migration 011: Tambah tabel `kategori` dengan deskripsi dan color

**UI Components:**
- `FilterPekerjaan` - Search, sort, filter controls
- `Pagination` - Pagination controls
- `DialogKategori` - Dialog untuk CRUD kategori
- `ColorPicker` - Color picker untuk kategori
- `TahapAccordion` - Accordion untuk tahap di list
- `AksiPekerjaan` - Dropdown aksi (view, edit, delete)
- `ToastNotifications` - Sonner/toast notifications
- `EditTahapDialog` - Dialog edit tahap
- `EditPekerjaanDialog` - Dialog edit detail pekerjaan

**Fitur Baru:**
- Pencarian pekerjaan berdasarkan nama
- Pengurutan (terbaru, terlama, A-Z, Z-A)
- Paginated list (10 per halaman)
- Tampilan persentase di list pekerjaan
- CRUD kategori dengan dialog
- Color picker untuk kategori
- Auto-konversi proyek ke kolaborasi
- Edit tahap dengan dialog
- Accordion tahap di list
- Tombol aksi di kartu pekerjaan
- Toast notifications
- Edit detail pekerjaan

**Perbaikan:**
- Validasi tanggal selesai > tanggal mulai
- Format tanggal human readable
- Konsisten icon outline style
- Sidebar styling dengan CSS variables

## Status Implementasi

| No | Fitur | Status |
|----|-------|--------|
| 1 | Tanggal selesai proyek/kolaborasi | ✅ Selesai |
| 2 | CRUD Kategori | ✅ Selesai |
| 3 | Auto-konversi ke kolaborasi | ⏳ Next Sprint |
| 4 | Edit tahap dialog | ⏳ Next Sprint |
| 5 | Tahap accordion di list | ✅ Selesai |
| 6 | Tombol aksi kartu | ✅ Selesai |
| 7 | Persentase di list | ✅ Selesai |
| 8 | Tanggal human readable | ✅ Selesai |
| 9 | Toast notifications | ✅ Selesai |
| 10 | Search pekerjaan | ✅ Selesai |
| 11 | Sort pekerjaan | ✅ Selesai |
| 12 | Pagination | ✅ Selesai |
| 13 | Sidebar styling | ✅ Selesai |
| 14 | Edit detail pekerjaan | ⏳ Next Sprint |
| 15 | Push Notifications (PWA) | ✅ Selesai |
| P1 | Error validasi tanggal | ✅ Selesai |
| P2 | Validasi tanggal | ⏳ Next Sprint |
| P3 | Icon style | ✅ Selesai |

## Next Sprint (Fase 11)

- Auto-konversi proyek ke kolaborasi saat tambah kolaborator
- Edit tahap dengan dialog
- Validasi tanggal selesai > tanggal mulai
- Edit detail pekerjaan di halaman detail
- Perbaikan form pekerjaan dengan layout lebih rapi

## Catatan Deployment

Push Notifications dan PWA memerlukan:
1. **HTTPS** - Tidak berfungsi di localhost
2. **Deploy ke Vercel/Netlify** - Untuk test di HP
3. **VAPID Keys** - Sudah dikonfigurasi di `.env.local`

### Langkah Test di HP:
1. Deploy ke Vercel
2. Buka URL production di HP
3. Install sebagai PWA (Add to Home Screen)
4. Login → ke `/profil`
5. Klik "Aktifkan" Notifikasi
6. Buat pekerjaan baru non-privat
7. Notifikasi akan masuk ke HP
