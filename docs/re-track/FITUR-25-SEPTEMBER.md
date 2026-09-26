# Rencana Implementasi Fitur 25 September 2026

## Ringkasan Fitur

### 1. Perbaikan Layout Form Pekerjaan (Prioritas: Tinggi)
- Memperbaiki white space berlebihan di form pekerjaan baru
- Menggunakan Card-based layout dengan section yang jelas
- Tata ulang field agar lebih intuitif

### 2. Tanggal Selesai untuk Proyek/Kolaborasi (Prioritas: Tinggi)
- Tambah kolom `tanggal_selesai` di tabel pekerjaan
- Update form dan tampilan

### 3. Kategori CRUD (Prioritas: Tinggi)
- Tabel `kategori` sudah ada
- Buat API/helper untuk menambah kategori
- Kategori adalah label/tag pekerjaan
- Tanpa RLS untuk sekarang

### 4. Aturan Privasi (Prioritas: Tinggi)
- Tahap detail (nama, status, catatan): hanya owner, kolaborator, HCM
- Nama & persentase: semua HC bisa lihat
- Update RLS policies

### 5. Perhitungan Persentase (Prioritas: Tinggi)
- Formula: (jumlah_selesai / total_non_batal) * 100%
- Tampilkan: "X dari Y tahap" + percentage
- Tahap dibatalkan keluar dari penyebut

### 6. Auto-konversi ke Kolaborasi (Prioritas: Sedang)
- Jika ada kolaborator internal/eksternal → jenis = "kolaborasi"

### 7. Edit Tahap dengan Dialog (Prioritas: Sedang)
- Tombol edit di setiap tahap
- Dialog untuk ubah: judul, tanggal, status, catatan
- Untuk tertunda/dibatalkan → wajib isi alasan

### 8. Tampilkan di Re:Track Kolaborator (Prioritas: Sedang)
- Job muncul di halaman Re:Track orang yang menjadi kolaborator

## Tahapan Implementasi

### Tahap 1: Database & Types
- [ ] Migration: tambah `tanggal_selesai` ke tabel pekerjaan
- [ ] Migration: tambah `catatan` dan `alasan` ke tabel tahap
- [ ] Update TypeScript types
- [ ] Update lib/supabase/types.ts

### Tahap 2: Kategori
- [ ] Buat fungsi ambilDaftarKategori, tambahKategori
- [ ] Buat komponen form kategori (simple)
- [ ] Update FormulirPekerjaan untuk load kategori

### Tahap 3: Perbaikan Layout Form
- [ ] Refactor FormulirPekerjaan dengan layout lebih rapi
- [ ] Tambahkan tanggal_selesai field
- [ ] Responsive grid layout

### Tahap 4: Edit Tahap Dialog
- [ ] Buat komponen EditTahapDialog
- [ ] Validasi: alasan wajib untuk tertunda/dibatalkan
- [ ] Integrasi dengan halaman detail

### Tahap 5: Persentase & Privasi
- [ ] Update query untuk hitung persentase
- [ ] Update RLS untuk aturan privasi
- [ ] Update tampilan di halaman daftar & detail

### Tahap 6: Logic Tambahan
- [ ] Auto-konversi ke kolaborasi
- [ ] Update Re:Track untuk kolaborator
- [ ] Fix lint errors (escaped quotes, dll)
