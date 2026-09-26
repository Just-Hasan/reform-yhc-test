-- =====================================================
-- Seed Data untuk Development
-- =====================================================
-- PERHATIAN: Script ini HANYA untuk pengembangan lokal
-- JANGAN jalankan di production!

-- =====================================================
-- Seed Kategori
-- =====================================================

INSERT INTO kategori (nama) VALUES
    ('administrasi'),
    ('rekrutmen'),
    ('l&d'),
    ('stratejik'),
    ('performance'),
    ('od & culture'),
    ('hcm'),
    ('umum')
ON CONFLICT (nama) DO NOTHING;

-- =====================================================
-- Seed Profil (user harus sudah ada di auth.users)
-- =====================================================
-- Seed ini akan di-comment out karena butuh user di auth
-- Uncomment setelah user dibuat di Supabase Auth

-- INSERT INTO profil (id, nama, peran) VALUES
--     ('uuid-super-admin', 'Super Admin', 'super_admin'),
--     ('uuid-hcm', 'HCM Staff', 'hcm'),
--     ('uuid-karyawan-1', 'Karyawan Satu', 'karyawan'),
--     ('uuid-karyawan-2', 'Karyawan Dua', 'karyawan');

-- =====================================================
-- Contoh Data Pekerjaan (untuk testing)
-- =====================================================

-- Pekerjaan Harian: Koordinasi dengan tim SMKN 2 Banjarmasin
-- INSERT INTO pekerjaan (
--     jenis, nama, keterangan, tanggal, privat, hasil,
--     status_persetujuan, pembuat_id, penanggung_jawab_id
-- ) VALUES (
--     'harian',
--     'Koordinasi dengan tim SMKN 2 Banjarmasin',
--     'Diskusi persiapan magang siswa',
--     '2026-09-24',
--     false,
--     'selesai',
--     'disetujui',
--     'uuid-karyawan-1',
--     'uuid-karyawan-1'
-- );

-- Pekerjaan Proyek: Perekrutan Guru Baru
-- INSERT INTO tahap (pekerjaan_id, nama, status, urutan) VALUES
--     (1, 'Penyusunan profil posisi', 'selesai', 1),
--     (1, 'Publikasi lowongan', 'sedang_jalan', 2),
--     (1, 'Seleksi administrasi', 'belum_mulai', 3),
--     (1, 'Tes dan wawancara', 'belum_mulai', 4),
--     (1, 'Pengumuman hasil', 'belum_mulai', 5);

-- Kolaborasi: Sesi UCA dengan SMKN 2
-- INSERT INTO pekerjaan (
--     jenis, nama, keterangan, tanggal, privat,
--     status_persetujuan, pembuat_id, penanggung_jawab_id,
--     pihak_kolaborator, lingkup
-- ) VALUES (
--     'kolaborasi',
--     'Sesi UCA dengan SMKN 2 Banjarmasin',
--     'Sesi tahunan dengan sekolah',
--     '2026-09-15',
--     false,
--     'disetujui',
--     'uuid-hcm',
--     'uuid-hcm',
--     'SMKN 2 Banjarmasin',
--     'eksternal'
-- );
