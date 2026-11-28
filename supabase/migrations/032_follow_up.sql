-- =====================================================
-- Migrasi 032: Tabel Follow Up
-- Brain dump / catatan dengan editor rich text
-- =====================================================

-- 1. Tabel follow_up
CREATE TABLE IF NOT EXISTS public.follow_up (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pemilik_id UUID NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
    judul TEXT,
    isi_json JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    isi_teks TEXT NOT NULL DEFAULT '',
    ringkasan TEXT NOT NULL DEFAULT '',
    visibilitas TEXT NOT NULL DEFAULT 'pribadi'
        CHECK (visibilitas IN ('pribadi', 'publik')),
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT cek_ukuran_json CHECK (
        pg_column_size(isi_json) <= 200000
    )
);

-- 2. Index untuk performa
CREATE INDEX IF NOT EXISTS idx_follow_up_pemilik ON public.follow_up(pemilik_id, diperbarui_di DESC);
CREATE INDEX IF NOT EXISTS idx_follow_up_visibilitas ON public.follow_up(visibilitas, diperbarui_di DESC);

-- 3. Trigger update diperbarui_di (pakai fungsi yang sudah ada)
CREATE TRIGGER trigger_follow_up_update
    BEFORE UPDATE ON public.follow_up
    FOR EACH ROW EXECUTE FUNCTION public.update_diperbarui_di();

-- 4. RLS - WAJIB AKTIF
ALTER TABLE public.follow_up ENABLE ROW LEVEL SECURITY;

-- Policy: SELECT - pemilik ATAU publik
DROP POLICY IF EXISTS follow_up_select ON public.follow_up;
CREATE POLICY follow_up_select ON public.follow_up
    FOR SELECT TO authenticated
    USING (
        pemilik_id = (SELECT auth.uid())
        OR visibilitas = 'publik'
    );

-- Policy: INSERT - hanya pemilik
DROP POLICY IF EXISTS follow_up_insert ON public.follow_up;
CREATE POLICY follow_up_insert ON public.follow_up
    FOR INSERT TO authenticated
    WITH CHECK (pemilik_id = (SELECT auth.uid()));

-- Policy: UPDATE - hanya pemilik, tidak bisa ubah pemilik_id
DROP POLICY IF EXISTS follow_up_update ON public.follow_up;
CREATE POLICY follow_up_update ON public.follow_up
    FOR UPDATE TO authenticated
    USING (pemilik_id = (SELECT auth.uid()))
    WITH CHECK (pemilik_id = (SELECT auth.uid()));

-- Policy: DELETE - hanya pemilik
DROP POLICY IF EXISTS follow_up_delete ON public.follow_up;
CREATE POLICY follow_up_delete ON public.follow_up
    FOR DELETE TO authenticated
    USING (pemilik_id = (SELECT auth.uid()));

-- 5. Trigger cegah ubah pemilik_id (lapis keamanan kedua)
DROP TRIGGER IF EXISTS trigger_cegah_ubah_pemilik_follow_up ON public.follow_up;
DROP FUNCTION IF EXISTS public.cegah_ubah_pemilik_follow_up();

CREATE OR REPLACE FUNCTION public.cegah_ubah_pemilik_follow_up()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF OLD.pemilik_id != NEW.pemilik_id THEN
        RAISE EXCEPTION 'Pemilik catatan tidak dapat diubah';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_cegah_ubah_pemilik_follow_up
    BEFORE UPDATE ON public.follow_up
    FOR EACH ROW EXECUTE FUNCTION public.cegah_ubah_pemilik_follow_up();

-- Grant untuk authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follow_up TO authenticated;
