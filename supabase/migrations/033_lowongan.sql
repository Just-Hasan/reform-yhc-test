-- =====================================================
-- Migrasi: Tabel Lowongan (Rekrutmen)
-- =====================================================

-- Enable extension untuk random string (jika belum ada)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- Tabel lowongan
-- =====================================================

CREATE TABLE public.lowongan (
    id BIGSERIAL PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    judul TEXT NOT NULL,
    unit TEXT,
    jenis_kontrak TEXT CHECK (jenis_kontrak IN ('full_time', 'part_time', 'kontrak', 'magang')),
    model_kerja TEXT CHECK (model_kerja IN ('wfo', 'wfh', 'hybrid')),
    tingkat_pengalaman TEXT CHECK (tingkat_pengalaman IN ('entry', 'associate', 'mid_senior', 'direktur')),
    lokasi TEXT,
    gaji_min BIGINT CHECK (gaji_min IS NULL OR gaji_min >= 0),
    gaji_maks BIGINT CHECK (gaji_maks IS NULL OR gaji_maks >= 0),
    tampilkan_gaji BOOLEAN NOT NULL DEFAULT false,
    deskripsi_json TEXT,
    persyaratan_json TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'terbit', 'ditutup')),
    tanggal_requisisi_disetujui DATE,
    jumlah_posisi INT NOT NULL DEFAULT 1 CHECK (jumlah_posisi >= 1),
    tanggal_terbit TIMESTAMPTZ,
    berakhir_pada DATE,
    dibuat_oleh UUID REFERENCES public.profil(id) ON DELETE SET NULL,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    dihapus_di TIMESTAMPTZ
);

-- Constraints CHECK untuk gaji_maks >= gaji_min
ALTER TABLE public.lowongan ADD CONSTRAINT cek_gaji_maks_min
    CHECK (gaji_maks IS NULL OR gaji_min IS NULL OR gaji_maks >= gaji_min);

-- Constraints CHECK untuk berakhir_pada >= tanggal_requisisi_disetujui
ALTER TABLE public.lowongan ADD CONSTRAINT cek_berakhir_pada
    CHECK (berakhir_pada IS NULL OR tanggal_requisisi_disetujui IS NULL OR berakhir_pada >= tanggal_requisisi_disetujui);

-- Constraint siap terbit: bila status = 'terbit' maka field tertentu harus terisi
ALTER TABLE public.lowongan ADD CONSTRAINT cek_siap_terbit CHECK (
    status != 'terbit' OR (
        judul IS NOT NULL
        AND jenis_kontrak IS NOT NULL
        AND model_kerja IS NOT NULL
        AND tingkat_pengalaman IS NOT NULL
        AND lokasi IS NOT NULL
        AND deskripsi_json IS NOT NULL
        AND persyaratan_json IS NOT NULL
        AND tanggal_requisisi_disetujui IS NOT NULL
    )
);

-- Comments untuk tabel dan kolom
COMMENT ON TABLE public.lowongan IS 'Tabel lowongan kerja untuk modul rekrutmen';
COMMENT ON COLUMN public.lowongan.slug IS 'Slug URL unik, dibuat dari judul + akhiran acak, tidak berubah setelah dibuat';
COMMENT ON COLUMN public.lowongan.judul IS 'Nama posisi/lowongan, misal Frontend Developer';
COMMENT ON COLUMN public.lowongan.unit IS 'Unit kerja/divisi';
COMMENT ON COLUMN public.lowongan.jenis_kontrak IS 'full_time, part_time, kontrak, magang';
COMMENT ON COLUMN public.lowongan.model_kerja IS 'wfo, wfh, hybrid';
COMMENT ON COLUMN public.lowongan.tingkat_pengalaman IS 'entry, associate, mid_senior, direktur';
COMMENT ON COLUMN public.lowongan.tampilkan_gaji IS 'Apakah gaji ditampilkan ke publik';
COMMENT ON COLUMN public.lowongan.deskripsi_json IS 'Konten deskripsi lowongan dalam format teks biasa';
COMMENT ON COLUMN public.lowongan.persyaratan_json IS 'Konten persyaratan dalam format teks biasa';
COMMENT ON COLUMN public.lowongan.status IS 'draft: belum terbit, terbit: lowongan aktif, ditutup: lowongan ditutup';
COMMENT ON COLUMN public.lowongan.tanggal_requisisi_disetujui IS 'Tanggal requisisi disetujui HCM';
COMMENT ON COLUMN public.lowongan.jumlah_posisi IS 'Jumlah posisi yang dibuka';
COMMENT ON COLUMN public.lowongan.tanggal_terbit IS 'Diisi otomatis saat pertama kali status menjadi terbit';
COMMENT ON COLUMN public.lowongan.berakhir_pada IS 'Batas akhir lowongan (nullable = tidak terbatas)';
COMMENT ON COLUMN public.lowongan.dibuat_oleh IS 'User yang membuat lowongan';
COMMENT ON COLUMN public.lowongan.dihapus_di IS 'Soft delete timestamp';

-- =====================================================
-- Indexes
-- =====================================================

-- Index partial untuk data aktif (tidak dihapus)
CREATE INDEX idx_lowongan_status_aktif ON public.lowongan(status)
    WHERE public.lowongan.dihapus_di IS NULL;

CREATE INDEX idx_lowongan_diperbarui_di_aktif ON public.lowongan(diperbarui_di DESC)
    WHERE public.lowongan.dihapus_di IS NULL;

-- Index untuk pencarian judul
CREATE INDEX idx_lowongan_judul ON public.lowongan(judul);

-- Index untuk slug
CREATE INDEX idx_lowongan_slug ON public.lowongan(slug);

-- Index untuk created_by
CREATE INDEX idx_lowongan_dibuat_oleh ON public.lowongan(dibuat_oleh);

-- =====================================================
-- Helper function: cek apakah user adalah super_admin atau hcm
-- SECURITY DEFINER agar bisa dibaca dari RLS policy
-- =====================================================

CREATE OR REPLACE FUNCTION public.cek_pengguna_berhak()
RETURNS BOOLEAN
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profil
        WHERE id = (SELECT auth.uid())
        AND peran IN ('super_admin', 'hcm')
    );
END;
$$;

-- =====================================================
-- Helper function: generate slug unik
-- =====================================================

CREATE OR REPLACE FUNCTION public.generate_lowongan_slug(p_judul TEXT)
RETURNS TEXT
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    base_slug TEXT;
    final_slug TEXT;
    suffix TEXT;
    counter INT := 0;
BEGIN
    -- Buat slug dasar dari judul (lowercase, alphanumeric + hyphen)
    base_slug := LOWER(
        REGEXP_REPLACE(
            REGEXP_REPLACE(
                TRIM(p_judul),
                '[^a-zA-Z0-9\s]', '', 'g'
            ),
            '\s+', '-', 'g'
        )
    );
    -- Batasi panjang slug dasar (max 50 karakter)
    base_slug := SUBSTRING(base_slug FROM 1 FOR 50);

    -- Hapus hyphen di akhir jika ada
    base_slug := RTRIM(base_slug, '-');

    -- Loop untuk mencari slug unik
    LOOP
        IF counter = 0 THEN
            final_slug := base_slug;
        ELSE
            -- Generate suffix acak (4 karakter alphanumeric)
            suffix := SUBSTRING(REPLACE(REPLACE(REPLACE(gen_random_bytes(3)::text, '/', ''), '+', ''), '\', ''), 1, 4);
            final_slug := base_slug || '-' || suffix;
        END IF;

        -- Cek apakah slug sudah ada
        IF NOT EXISTS (SELECT 1 FROM public.lowongan WHERE slug = final_slug) THEN
            RETURN final_slug;
        END IF;

        counter := counter + 1;
        -- Safety limit
        IF counter > 100 THEN
            RAISE EXCEPTION 'Gagal membuat slug unik setelah 100 percobaan';
        END IF;
    END LOOP;
END;
$$;

-- =====================================================
-- Trigger: update diperbarui_di
-- =====================================================

CREATE OR REPLACE TRIGGER trigger_lowongan_update
    BEFORE UPDATE ON public.lowongan
    FOR EACH ROW
    EXECUTE FUNCTION public.update_diperbarui_di();

-- =====================================================
-- Trigger: set tanggal_terbit saat pertama kali terbit
-- =====================================================

CREATE OR REPLACE FUNCTION public.set_tanggal_terbit()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Hanya set tanggal_terbit jika status berubah menjadi 'terbit'
    -- DAN tanggal_terbit belum ada (pertama kali terbit)
    IF NEW.status = 'terbit' AND OLD.status != 'terbit' AND NEW.tanggal_terbit IS NULL THEN
        NEW.tanggal_terbit := NOW();
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_set_tanggal_terbit
    BEFORE UPDATE ON public.lowongan
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status OR OLD.tanggal_terbit IS DISTINCT FROM NEW.tanggal_terbit)
    EXECUTE FUNCTION public.set_tanggal_terbit();

-- =====================================================
-- Trigger: cegah perubahan slug
-- =====================================================

CREATE OR REPLACE FUNCTION public.prevent_slug_update()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
        RAISE EXCEPTION 'Slug tidak dapat diubah setelah lowongan dibuat';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_prevent_slug_update
    BEFORE UPDATE ON public.lowongan
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_slug_update();

-- =====================================================
-- Trigger: cegah perubahan dibuat_oleh
-- =====================================================

CREATE OR REPLACE FUNCTION public.prevent_dibuat_oleh_update()
RETURNS TRIGGER
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF OLD.dibuat_oleh IS DISTINCT FROM NEW.dibuat_oleh THEN
        RAISE EXCEPTION 'Pembuat lowongan tidak dapat diubah';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_prevent_dibuat_oleh_update
    BEFORE UPDATE ON public.lowongan
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_dibuat_oleh_update();

-- =====================================================
-- Enable RLS
-- =====================================================

ALTER TABLE public.lowongan ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS Policies
-- =====================================================

-- SELECT: hanya super_admin dan hcm
CREATE POLICY lowongan_select ON public.lowongan
    FOR SELECT
    TO authenticated
    USING (public.cek_pengguna_berhak());

-- INSERT: hanya super_admin dan hcm, dibuat_oleh harus = auth.uid()
CREATE POLICY lowongan_insert ON public.lowongan
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_pengguna_berhak()
        AND dibuat_oleh = (SELECT auth.uid())
    );

-- UPDATE: hanya super_admin dan hcm
CREATE POLICY lowongan_update ON public.lowongan
    FOR UPDATE
    TO authenticated
    USING (public.cek_pengguna_berhak());

-- DELETE (soft delete): hanya super_admin dan hcm
CREATE POLICY lowongan_delete ON public.lowongan
    FOR DELETE
    TO authenticated
    USING (public.cek_pengguna_berhak());
