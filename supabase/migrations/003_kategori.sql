-- =====================================================
-- Migrasi 003: Buat Tabel Kategori
-- =====================================================
-- Kategori pekerjaan yang dikelola oleh Super Admin dan HCM

CREATE TABLE kategori (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama TEXT NOT NULL UNIQUE,
    dibuat_oleh UUID REFERENCES profil(id) ON DELETE SET NULL,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE kategori IS 'Kategori pekerjaan yang dikelola HCM dan Super Admin';
COMMENT ON COLUMN kategori.nama IS 'Nama kategori, unik dan tidak kosong';

-- Enable RLS
ALTER TABLE kategori ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS untuk kategori
-- Semua user bisa melihat kategori (untuk dropdown)
CREATE POLICY kategori_select ON kategori
    FOR SELECT
    TO authenticated
    USING (true);

-- Hanya super_admin dan hcm yang bisa membuat kategori
CREATE POLICY kategori_insert ON kategori
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('super_admin', 'hcm'))
    );

-- Hanya super_admin dan hcm yang bisa mengubah/menghapus kategori
CREATE POLICY kategori_update ON kategori
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('super_admin', 'hcm'))
    );

CREATE POLICY kategori_delete ON kategori
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('super_admin', 'hcm'))
    );
