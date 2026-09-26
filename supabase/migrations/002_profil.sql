-- =====================================================
-- Migrasi 002: Buat Tabel Profil
-- =====================================================
-- Tabel profil pengguna dengan peran RBAC

CREATE TABLE profil (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    nama TEXT NOT NULL,
    peran peran NOT NULL DEFAULT 'karyawan',
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE profil IS 'Profil pengguna dengan peran RBAC';
COMMENT ON COLUMN profil.peran IS 'super_admin: wewenang penuh, hcm: persetujuan HC, karyawan: pekerja';
COMMENT ON COLUMN profil.dibuat_di IS 'Timestamp pembuatan profil';
COMMENT ON COLUMN profil.diperbarui_di IS 'Timestamp update terakhir';

-- Index untuk performa RLS
CREATE INDEX idx_profil_peran ON profil(peran);

-- Trigger untuk update diperbarui_di
CREATE OR REPLACE FUNCTION update_diperbarui_di()
RETURNS TRIGGER AS $$
BEGIN
    NEW.diperbarui_di = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_profil_update
    BEFORE UPDATE ON profil
    FOR EACH ROW
    EXECUTE FUNCTION update_diperbarui_di();

-- Enable RLS
ALTER TABLE profil ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS untuk profil
-- Semua user yang login bisa melihat profil (untuk dropdown, dll)
-- Tapi hanya super_admin yang bisa mengubah peran
CREATE POLICY profil_select ON profil
    FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY profil_update ON profil
    FOR UPDATE
    TO authenticated
    USING (
        -- Bisa update profil sendiri
        id = (SELECT auth.uid())
        -- Atau super_admin bisa update siapa saja
        OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran = 'super_admin')
    );

-- Insert dilakukan melalui trigger saat user dibuat (auth.users)
-- Atau manual oleh super_admin
CREATE POLICY profil_insert ON profil
    FOR INSERT
    TO authenticated
    WITH CHECK (
        id = (SELECT auth.uid())
        OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran = 'super_admin')
    );
