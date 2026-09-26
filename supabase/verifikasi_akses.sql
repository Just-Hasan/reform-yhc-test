-- =====================================================
-- Skrip Verifikasi Akses RLS
-- =====================================================
-- Script ini mensimulasikan peran berbeda untuk verifikasi kebijakan RLS

-- =====================================================
-- Setup: Buat user test (jalankan sekali)
-- =====================================================

-- Buat user test (jalankan di SQL Editor Supabase Dashboard)
-- Atau lewat CLI: supabase users create

-- INSERT INTO auth.users (id, email, encrypted_password, created_at)
-- VALUES
--     ('00000000-0000-0000-0000-000000000001', 'superadmin@test.com', 'hashed_password', NOW()),
--     ('00000000-0000-0000-0000-000000000002', 'hcm@test.com', 'hashed_password', NOW()),
--     ('00000000-0000-0000-0000-000000000003', 'karyawan1@test.com', 'hashed_password', NOW()),
--     ('00000000-0000-0000-0000-000000000004', 'karyawan2@test.com', 'hashed_password', NOW());

-- INSERT INTO profil (id, nama, peran) VALUES
--     ('00000000-0000-0000-0000-000000000001', 'Super Admin Test', 'super_admin'),
--     ('00000000-0000-0000-0000-000000000002', 'HCM Test', 'hcm'),
--     ('00000000-0000-0000-0000-000000000003', 'Karyawan 1 Test', 'karyawan'),
--     ('00000000-0000-0000-0000-000000000004', 'Karyawan 2 Test', 'karyawan');

-- =====================================================
-- Verifikasi 1: Pekerjaan non-privat terlihat semua HC
-- =====================================================
-- SET LOCAL auth.jwt() TO (SELECT auth.jwt() FROM auth.users WHERE email = 'karyawan1@test.com');
-- SELECT * FROM pekerjaan WHERE privat = false;
-- -- HARUS MENAMPILKAN SEMUA PEKERJAAN NON-PRIVAT

-- =====================================================
-- Verifikasi 2: Pekerjaan privat hanya untuk pembuat/kolaborator/HCM
-- =====================================================
-- SET LOCAL auth.jwt() TO (SELECT auth.jwt() FROM auth.users WHERE email = 'karyawan2@test.com');
-- SELECT * FROM pekerjaan WHERE privat = true AND pembuat_id = '00000000-0000-0000-0000-000000000003';
-- -- HARUS BISA MELIHAT PEKERJAAN PRIVAT MILIK SENDIRI

-- SELECT * FROM pekerjaan WHERE privat = true AND pembuat_id != '00000000-0000-0000-0000-000000000004';
-- -- TIDAK BOLEH MENAMPILKAN PEKERJAAN PRIVAT ORANG LAIN

-- =====================================================
-- Verifikasi 3: HCM bisa melihat semua pekerjaan privat
-- =====================================================
-- SET LOCAL auth.jwt() TO (SELECT auth.jwt() FROM auth.users WHERE email = 'hcm@test.com');
-- SELECT COUNT(*) FROM pekerjaan WHERE privat = true;
-- -- HARUS MENAMPILKAN SEMUA PEKERJAAN PRIVAT

-- =====================================================
-- Verifikasi 4: Super Admin bisa melihat semua
-- =====================================================
-- SET LOCAL auth.jwt() TO (SELECT auth.jwt() FROM auth.users WHERE email = 'superadmin@test.com');
-- SELECT COUNT(*) FROM pekerjaan WHERE privat = true;
-- -- HARUS MENAMPILKAN SEMUA PEKERJAAN

-- =====================================================
-- Verifikasi 5: Constraint CHECK menolak data tidak valid
-- =====================================================

-- Test: Tertunda tanpa alasan
-- INSERT INTO pekerjaan (jenis, nama, tanggal, hasil, pembuat_id, penanggung_jawab_id)
-- VALUES ('harian', 'Test Tertunda', '2026-09-24', 'tertunda', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003');
-- -- HARUS DITOLAK DENGAN ERROR: "new row violates check constraint"

-- Test: Kolaborasi tanpa pihak
-- INSERT INTO pekerjaan (jenis, nama, tanggal, pembuat_id, penanggung_jawab_id)
-- VALUES ('kolaborasi', 'Test Kolaborasi', '2026-09-24', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003');
-- -- HARUS DITOLAK KARENA pihak_kolaborator NULL

-- =====================================================
-- Verifikasi 6: Persetujuan hanya HCM/Super Admin
-- =====================================================
-- Karyawan tidak bisa approve pekerjaannya sendiri
-- INSERT INTO pekerjaan (jenis, nama, tanggal, hasil, status_persetujuan, pembuat_id, penanggung_jawab_id)
-- VALUES ('harian', 'Test Approval', '2026-09-24', 'selesai', 'menunggu_persetujuan', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003');
-- -- UPDATE SET status_persetujuan = 'disetujui' WHERE nama = 'Test Approval';
-- -- DENGAN USER KARYAWAN: HARUS DITOLAK

-- =====================================================
-- Verifikasi 7: View persentase tidak membocorkan data privat
-- =====================================================
-- SET LOCAL auth.jwt() TO (SELECT auth.jwt() FROM auth.users WHERE email = 'karyawan2@test.com');
-- SELECT v.* FROM view_persentase_pekerjaan v
-- JOIN pekerjaan p ON v.pekerjaan_id = p.id
-- WHERE p.privat = true AND p.pembuat_id != '00000000-0000-0000-0000-000000000004';
-- -- TIDAK BOLEH MENAMPILKAN HASIL

-- =====================================================
-- Cleanup: Hapus data test
-- =====================================================
-- DELETE FROM pekerjaan WHERE nama LIKE 'Test%';
-- DELETE FROM auth.users WHERE email LIKE '%@test.com';
