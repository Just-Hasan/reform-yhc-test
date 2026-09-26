-- =====================================================
-- Migrasi 001: Buat Enum Types
-- =====================================================
-- Enum untuk jenis pekerjaan

CREATE TYPE jenis_pekerjaan AS ENUM ('harian', 'proyek', 'kolaborasi');
COMMENT ON TYPE jenis_pekerjaan IS 'Jenis pekerjaan: harian, proyek, atau kolaborasi';

-- Enum untuk status tahap
CREATE TYPE status_tahap AS ENUM ('belum_mulai', 'sedang_jalan', 'tertunda', 'selesai', 'dibatalkan');
COMMENT ON TYPE status_tahap IS 'Status tahap pekerjaan';

-- Enum untuk hasil pekerjaan (harian)
CREATE TYPE hasil_pekerjaan AS ENUM ('selesai', 'tertunda', 'dibatalkan');
COMMENT ON TYPE hasil_pekerjaan IS 'Hasil pekerjaan harian';

-- Enum untuk status persetujuan
CREATE TYPE status_persetujuan AS ENUM ('ditulis', 'menunggu_persetujuan', 'disetujui', 'dikembalikan');
COMMENT ON TYPE status_persetujuan IS 'Status persetujuan pekerjaan oleh HCM';

-- Enum untuk lingkup kolaborasi
CREATE TYPE lingkup_kolaborasi AS ENUM ('internal', 'eksternal');
COMMENT ON TYPE lingkup_kolaborasi IS 'Lingkup kolaborasi: internal yayasan atau eksternal';

-- Enum untuk peran pengguna
CREATE TYPE peran AS ENUM ('super_admin', 'hcm', 'karyawan');
COMMENT ON TYPE peran IS 'Peran pengguna dalam sistem';
