-- =====================================================
-- Migrasi 008: Enable RLS dan Buat Policies
-- =====================================================

-- Enable RLS pada semua tabel
ALTER TABLE pekerjaan ENABLE ROW LEVEL SECURITY;
ALTER TABLE tahap ENABLE ROW LEVEL SECURITY;
ALTER TABLE pekerjaan_kolaborator ENABLE ROW LEVEL SECURITY;
ALTER TABLE pekerjaan_kategori ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- Policies untuk Pekerjaan
-- =====================================================

-- SELECT: lihat jika non-privat ATAU pembuat ATAU kolaborator ATAU HCM
CREATE POLICY pekerjaan_select ON pekerjaan
    FOR SELECT
    TO authenticated
    USING (
        dihapus_di IS NULL
        AND (
            -- Non-privat terlihat semua HC
            (NOT privat)
            -- Pembuat bisa lihat pekerjaannya sendiri
            OR (pembuat_id = (SELECT auth.uid()))
            -- Penanggung jawab bisa lihat
            OR (penanggung_jawab_id = (SELECT auth.uid()))
            -- Kolaborator bisa lihat
            OR (id IN (SELECT pekerjaan_id FROM pekerjaan_kolaborator WHERE profil_id = (SELECT auth.uid())))
            -- HCM dan Super Admin bisa lihat semua
            OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
        )
    );

-- INSERT: semua yang login bisa buat pekerjaan
CREATE POLICY pekerjaan_insert ON pekerjaan
    FOR INSERT
    TO authenticated
    WITH CHECK (
        pembuat_id = (SELECT auth.uid())
        AND penanggung_jawab_id = (SELECT auth.uid())
    );

-- UPDATE: pembuat, penanggung jawab, kolaborator, HCM/Super Admin
CREATE POLICY pekerjaan_update ON pekerjaan
    FOR UPDATE
    TO authenticated
    USING (
        dihapus_di IS NULL
        AND (
            -- Pembuat bisa ubah
            pembuat_id = (SELECT auth.uid())
            -- Penanggung jawab bisa ubah
            OR penanggung_jawab_id = (SELECT auth.uid())
            -- Kolaborator bisa ubah
            OR id IN (SELECT pekerjaan_id FROM pekerjaan_kolaborator WHERE profil_id = (SELECT auth.uid()))
            -- HCM dan Super Admin bisa ubah
            OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
        )
    );

-- DELETE (soft): pembuat dan Super Admin
CREATE POLICY pekerjaan_delete ON pekerjaan
    FOR DELETE
    TO authenticated
    USING (
        -- Pembuat bisa hapus pekerjaannya sendiri
        pembuat_id = (SELECT auth.uid())
        -- Super Admin bisa hapus siapa saja
        OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran = 'super_admin')
    );

-- =====================================================
-- Policies untuk Tahap
-- =====================================================

CREATE POLICY tahap_select ON tahap
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = tahap.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                (NOT p.privat)
                OR (p.pembuat_id = (SELECT auth.uid()))
                OR (p.penanggung_jawab_id = (SELECT auth.uid()))
                OR (p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid())))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY tahap_insert ON tahap
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = tahap.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid()))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY tahap_update ON tahap
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = tahap.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid()))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY tahap_delete ON tahap
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = tahap.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid()))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

-- =====================================================
-- Policies untuk pekerjaan_kolaborator
-- =====================================================

CREATE POLICY pk_select ON pekerjaan_kolaborator
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_kolaborator.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                (NOT p.privat)
                OR (p.pembuat_id = (SELECT auth.uid()))
                OR (p.penanggung_jawab_id = (SELECT auth.uid()))
                OR (p.id IN (SELECT pk2.pekerjaan_id FROM pekerjaan_kolaborator pk2 WHERE pk2.profil_id = (SELECT auth.uid())))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY pk_insert ON pekerjaan_kolaborator
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY pk_delete ON pekerjaan_kolaborator
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_kolaborator.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

-- =====================================================
-- Policies untuk pekerjaan_kategori
-- =====================================================

CREATE POLICY pkategori_select ON pekerjaan_kategori
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_kategori.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                (NOT p.privat)
                OR (p.pembuat_id = (SELECT auth.uid()))
                OR (p.penanggung_jawab_id = (SELECT auth.uid()))
                OR (p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid())))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY pkategori_insert ON pekerjaan_kategori
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR (p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid())))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );

CREATE POLICY pkategori_delete ON pekerjaan_kategori
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM pekerjaan p
            WHERE p.id = pekerjaan_kategori.pekerjaan_id
            AND p.dihapus_di IS NULL
            AND (
                p.pembuat_id = (SELECT auth.uid())
                OR p.penanggung_jawab_id = (SELECT auth.uid())
                OR (p.id IN (SELECT pk.pekerjaan_id FROM pekerjaan_kolaborator pk WHERE pk.profil_id = (SELECT auth.uid())))
                OR EXISTS (SELECT 1 FROM profil WHERE id = (SELECT auth.uid()) AND peran IN ('hcm', 'super_admin'))
            )
        )
    );
