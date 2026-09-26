-- =====================================================
-- Migrasi 011: Tabel Kategori dengan Color dan Deskripsi
-- =====================================================

-- Tambah kolom deskripsi dan color di tabel kategori
ALTER TABLE kategori
ADD COLUMN IF NOT EXISTS deskripsi TEXT,
ADD COLUMN IF NOT EXISTS color VARCHAR(7) DEFAULT '#6366f1';

-- Set default color untuk kategori yang sudah ada
UPDATE kategori SET color = '#6366f1' WHERE color IS NULL;

-- Enable RLS untuk kategori (untuk saat ini: semua authenticated bisa akses)
ALTER TABLE kategori ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for re-running migration)
DROP POLICY IF EXISTS kategori_select ON kategori;
DROP POLICY IF EXISTS kategori_insert ON kategori;
DROP POLICY IF EXISTS kategori_update ON kategori;
DROP POLICY IF EXISTS kategori_delete ON kategori;

-- Policy: semua authenticated bisa lihat kategori
CREATE POLICY kategori_select ON kategori
    FOR SELECT
    TO authenticated
    USING (true);

-- Policy: semua authenticated bisa insert kategori
CREATE POLICY kategori_insert ON kategori
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Policy: semua authenticated bisa update kategori
CREATE POLICY kategori_update ON kategori
    FOR UPDATE
    TO authenticated
    USING (true);

-- Policy: semua authenticated bisa delete kategori
CREATE POLICY kategori_delete ON kategori
    FOR DELETE
    TO authenticated
    USING (true);
