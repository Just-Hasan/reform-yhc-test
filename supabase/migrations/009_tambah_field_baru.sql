-- =====================================================
-- Migrasi 009: Tambah Field Tambahan
-- =====================================================
-- Menambah field untuk fitur baru:
-- - tanggal_selesai di pekerjaan (untuk proyek/kolaborasi)
-- - catatan, alasan, tanggal_mulai, tanggal_selesai di tahap

-- 1. Tambah tanggal_selesai di pekerjaan
ALTER TABLE pekerjaan
ADD COLUMN IF NOT EXISTS tanggal_selesai DATE;

COMMENT ON COLUMN pekerjaan.tanggal_selesai IS 'Tanggal selesai pekerjaan (untuk proyek dan kolaborasi)';

-- 2. Tambah field di tabel tahap
ALTER TABLE tahap
ADD COLUMN IF NOT EXISTS catatan TEXT,
ADD COLUMN IF NOT EXISTS alasan TEXT,
ADD COLUMN IF NOT EXISTS tanggal_mulai DATE;

COMMENT ON COLUMN tahap.catatan IS 'Catatan kendala atau progress tahap';
COMMENT ON COLUMN tahap.alasan IS 'Alasan jika tahap ditunda atau dibatalkan';
COMMENT ON COLUMN tahap.tanggal_mulai IS 'Tanggal mulai tahap';

-- 3. Rename tanggal di tahap jadi tanggal_selesai (opsional, atau tambah kolom baru)
-- Karena tanggal lama sudah ada, kita akan treat 'tanggal' lama sebagai tanggal_selesai
-- untuk backward compatibility, field baru tanggal_mulai sudah ditambah di atas

-- Index untuk performa tanggal_selesai
CREATE INDEX IF NOT EXISTS idx_pekerjaan_tanggal_selesai ON pekerjaan(tanggal_selesai) WHERE dihapus_di IS NULL;
