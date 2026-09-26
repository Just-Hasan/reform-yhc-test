-- =====================================================
-- Script Inisiasi Super Admin Pertama
-- =====================================================
-- PERHATIAN: Script ini untuk inisiasi SAJA, jalankan sekali!
-- Setelah super admin dibuat, kelola via aplikasi

-- =====================================================
-- PETUNJUK PENGGUNAAN:
-- =====================================================
-- 1. Buat user baru di Supabase Dashboard → Authentication → Users → Add User
-- 2. Setelah user dibuat, salin UUID user tersebut
-- 3. Paste UUID di bawah ini, lalu jalankan script ini
-- 4. Hapus atau komen script ini setelah dijalankan

-- =====================================================
-- GANTI UUID DI BAWAH INI DENGAN UUID USER SUPER ADMIN
-- =====================================================

-- Contoh (komen/hapus setelah dipakai):
-- UPDATE profil SET peran = 'super_admin' WHERE id = 'uuid-user-di-sini';

-- Atau untuk membuat dari awal (asumsi user sudah ada di auth.users):
-- INSERT INTO profil (id, nama, peran)
-- VALUES ('uuid-user', 'Nama Super Admin', 'super_admin')
-- ON CONFLICT (id) DO UPDATE SET peran = 'super_admin';
