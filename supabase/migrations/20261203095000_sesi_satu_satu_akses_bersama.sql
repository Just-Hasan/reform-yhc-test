-- Buka akses bersama untuk Super Admin & HCM pada modul Sesi Satu-Satu.
-- Semua pengguna berhak (super_admin dan hcm, melalui public.cek_pengguna_berhak())
-- dapat melihat, mengubah, menyelesaikan, menghapus (soft delete), dan
-- menindaklanjuti seluruh sesi beserta detail dan isu-isunya.
-- Peran karyawan dan anon tetap tidak memiliki akses sama sekali.

-- =====================================================
-- Policy sesi_satu_satu
-- =====================================================

DROP POLICY IF EXISTS sesi_satu_satu_select ON public.sesi_satu_satu;
CREATE POLICY sesi_satu_satu_select ON public.sesi_satu_satu
    FOR SELECT
    TO authenticated
    USING (public.cek_pengguna_berhak());

DROP POLICY IF EXISTS sesi_satu_satu_insert ON public.sesi_satu_satu;
CREATE POLICY sesi_satu_satu_insert ON public.sesi_satu_satu
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND dibuat_oleh = (SELECT auth.uid())
    );

DROP POLICY IF EXISTS sesi_satu_satu_update ON public.sesi_satu_satu;
CREATE POLICY sesi_satu_satu_update ON public.sesi_satu_satu
    FOR UPDATE
    TO authenticated
    USING (public.cek_pengguna_berhak())
    WITH CHECK (public.cek_pengguna_berhak());

-- =====================================================
-- Policy tabel anak: sesi_skor
-- =====================================================

DROP POLICY IF EXISTS sesi_skor_select ON public.sesi_skor;
CREATE POLICY sesi_skor_select ON public.sesi_skor
    FOR SELECT
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_skor_insert ON public.sesi_skor;
CREATE POLICY sesi_skor_insert ON public.sesi_skor
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_skor_update ON public.sesi_skor;
CREATE POLICY sesi_skor_update ON public.sesi_skor
    FOR UPDATE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_skor_delete ON public.sesi_skor;
CREATE POLICY sesi_skor_delete ON public.sesi_skor
    FOR DELETE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

-- =====================================================
-- Policy tabel anak: sesi_isu
-- =====================================================

DROP POLICY IF EXISTS sesi_isu_select ON public.sesi_isu;
CREATE POLICY sesi_isu_select ON public.sesi_isu
    FOR SELECT
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_isu_insert ON public.sesi_isu;
CREATE POLICY sesi_isu_insert ON public.sesi_isu
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_isu_update ON public.sesi_isu;
CREATE POLICY sesi_isu_update ON public.sesi_isu
    FOR UPDATE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_isu_delete ON public.sesi_isu;
CREATE POLICY sesi_isu_delete ON public.sesi_isu
    FOR DELETE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

-- =====================================================
-- Policy tabel anak: sesi_identitas
-- =====================================================

DROP POLICY IF EXISTS sesi_identitas_select ON public.sesi_identitas;
CREATE POLICY sesi_identitas_select ON public.sesi_identitas
    FOR SELECT
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_identitas_insert ON public.sesi_identitas;
CREATE POLICY sesi_identitas_insert ON public.sesi_identitas
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_identitas_update ON public.sesi_identitas;
CREATE POLICY sesi_identitas_update ON public.sesi_identitas
    FOR UPDATE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    );

DROP POLICY IF EXISTS sesi_identitas_delete ON public.sesi_identitas;
CREATE POLICY sesi_identitas_delete ON public.sesi_identitas
    FOR DELETE
    TO authenticated
    USING (
        public.cek_pengguna_berhak()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    );
