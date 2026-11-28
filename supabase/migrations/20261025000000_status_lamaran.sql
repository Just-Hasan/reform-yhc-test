-- =====================================================
-- Migrasi: Status Lamaran (rekrutmen)
-- =====================================================
-- Menambahkan kosakata status proses rekrutmen pada tabel lamaran.
-- Default lama ('diterima') hanya terisi otomatis oleh kolom database,
-- belum pernah melalui peninjauan manual. karena itu nilainya diubah
-- menjadi 'baru' dan default baru dibuat 'baru'.

-- 1. Kosakata status yang sah
COMMENT ON COLUMN public.lamaran.status IS
  'Status proses rekrutmen: baru, ditinjau, wawancara, ditawarkan, diterima, ditolak';

-- 2. Lamaran lama yang belum pernah ditinjau manual
UPDATE public.lamaran
SET status = 'baru'
WHERE status = 'diterima';

-- 3. Default untuk lamaran baru
ALTER TABLE public.lamaran
ALTER COLUMN status SET DEFAULT 'baru';
