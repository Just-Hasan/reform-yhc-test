-- =====================================================
-- Migrasi 029: Tabel Seri Pekerjaan
-- Mendukung pekerjaan berulang dengan berbagai frekuensi
-- =====================================================

-- 1. Enum frekuensi_ulang (sudah ada dari migrasi kegiatan, tapi kita buat ulang untuk safety)
DO $$
BEGIN
    CREATE TYPE public.frekuensi_ulang AS ENUM ('harian', 'mingguan', 'bulanan', 'tahunan');
EXCEPTION WHEN duplicate_object THEN
    RAISE NOTICE 'Enum frekuensi_ulang sudah ada, dilewati';
END $$;

-- 2. Tabel seri_pekerjaan
CREATE TABLE IF NOT EXISTS public.seri_pekerjaan (
    id BIGSERIAL PRIMARY KEY,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Aturan pengulangan
    frekuensi public.frekuensi_ulang NOT NULL,
    interval_ulang INTEGER NOT NULL CHECK (interval_ulang >= 1),
    hari_minggu TEXT[], -- hanya untuk mingguan: 'mo','tu','we','th','fr','sa','su'
    berakhir_pada DATE, -- eksklusif dengan jumlah_kejadian
    jumlah_kejadian INTEGER, -- eksklusif dengan berakhir_pada

    -- Jangkar dan status penjadwalan
    tanggal_mulai_seri DATE NOT NULL, -- jangkar untuk perhitungan konsisten
    tanggal_berikutnya DATE, -- null = seri berakhir atau dihentikan
    aktif BOOLEAN NOT NULL DEFAULT true,

    -- Template pekerjaan
    jenis public.jenis_pekerjaan NOT NULL,
    nama TEXT NOT NULL,
    keterangan TEXT,
    privat BOOLEAN NOT NULL DEFAULT false,
    pembuat_id UUID NOT NULL REFERENCES public.profil(id) ON DELETE RESTRICT,
    penanggung_jawab_id UUID NOT NULL REFERENCES public.profil(id) ON DELETE RESTRICT,
    pihak_kolaborator TEXT,
    lingkup public.lingkup_kolaborasi,
    selisih_hari_selesai INTEGER, -- tanggal_selesai - tanggal (null jika tidak ada perkiraan selesai)

    -- Template tahap (array of {nama, urutan, selisih_mulai, selisih_tanggal})
    -- selisih dalam hari dari tanggal kejadian
    template_tahap JSONB DEFAULT '[]'::JSONB,

    -- Constraint: berakhir_pada dan jumlah_kejadian tidak boleh terisi bersamaan
    CONSTRAINT cek_akhir_eksklusif CHECK (
        (berakhir_pada IS NULL) OR (jumlah_kejadian IS NULL)
    )
);

COMMENT ON TABLE public.seri_pekerjaan IS 'Template untuk pekerjaan berulang dengan aturan pengulangan';

-- 3. Trigger untuk update diperbarui_di
DROP TRIGGER IF EXISTS trigger_seri_pekerjaan_update ON public.seri_pekerjaan;
CREATE TRIGGER trigger_seri_pekerjaan_update
    BEFORE UPDATE ON public.seri_pekerjaan
    FOR EACH ROW
    EXECUTE FUNCTION public.update_diperbarui_di();

-- 4. Index untuk performa
CREATE INDEX IF NOT EXISTS idx_seri_aktif_berikutnya
    ON public.seri_pekerjaan(aktif, tanggal_berikutnya)
    WHERE aktif = true;
CREATE INDEX IF NOT EXISTS idx_seri_pembuat ON public.seri_pekerjaan(pembuat_id);
CREATE INDEX IF NOT EXISTS idx_seri_penanggung ON public.seri_pekerjaan(penanggung_jawab_id);

-- 5. RLS untuk seri_pekerjaan
ALTER TABLE public.seri_pekerjaan ENABLE ROW LEVEL SECURITY;

-- Policy SELECT: authenticated dengan hak akses
-- Bisa lihat jika: publik ATAU pembuat ATAU penanggung jawab ATAU super_admin/hcm
DROP POLICY IF EXISTS seri_pekerjaan_select ON public.seri_pekerjaan;
CREATE POLICY seri_pekerjaan_select ON public.seri_pekerjaan
    FOR SELECT
    TO authenticated
    USING (
        NOT privat
        OR pembuat_id = (SELECT auth.uid())
        OR penanggung_jawab_id = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.profil
            WHERE id = (SELECT auth.uid())
            AND peran IN ('super_admin', 'hcm')
        )
    );

-- Policy untuk INSERT/UPDATE/DELETE: pembuat atau super_admin/hcm
DROP POLICY IF EXISTS seri_pekerjaan_manage ON public.seri_pekerjaan;
CREATE POLICY seri_pekerjaan_manage ON public.seri_pekerjaan
    FOR ALL
    TO authenticated
    USING (
        pembuat_id = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.profil
            WHERE id = (SELECT auth.uid())
            AND peran IN ('super_admin', 'hcm')
        )
    );

-- 6. Tambah kolom seri_id dan tanggal_jadwal di tabel pekerjaan
ALTER TABLE public.pekerjaan ADD COLUMN IF NOT EXISTS seri_id BIGINT
    REFERENCES public.seri_pekerjaan(id) ON DELETE SET NULL;
ALTER TABLE public.pekerjaan ADD COLUMN IF NOT EXISTS tanggal_jadwal DATE;

COMMENT ON COLUMN public.pekerjaan.seri_id IS 'Referensi ke seri_pekerjaan jika ini bagian dari seri berulang';
COMMENT ON COLUMN public.pekerjaan.tanggal_jadwal IS 'Tanggal terjadwal asli (tidak berubah walau user memindahkan pekerjaan)';

-- 7. Index untuk kolom baru di pekerjaan
CREATE INDEX IF NOT EXISTS idx_pekerjaan_seri ON public.pekerjaan(seri_id);

-- Unique index: satu slot (seri_id, tanggal_jadwal) hanya bisa diisi sekali
-- Baris yang di-soft-delete tetap ada di slot (mencegah dobel kejadian)
CREATE UNIQUE INDEX IF NOT EXISTS idx_pekerjaan_seri_tanggal_slot
    ON public.pekerjaan(seri_id, tanggal_jadwal)
    WHERE seri_id IS NOT NULL;

-- 8. Comments
DO $$
BEGIN
    COMMENT ON COLUMN public.seri_pekerjaan.frekuensi IS 'Frekuensi: harian, mingguan, bulanan, tahunan';
    COMMENT ON COLUMN public.seri_pekerjaan.interval_ulang IS 'Interval (setiap N hari/minggu/bulan/tahun)';
    COMMENT ON COLUMN public.seri_pekerjaan.hari_minggu IS 'Hari dalam minggu untuk mingguan [mo,tu,we,th,fr,sa,su]';
    COMMENT ON COLUMN public.seri_pekerjaan.berakhir_pada IS 'Tanggal akhir pengulangan (inklusif)';
    COMMENT ON COLUMN public.seri_pekerjaan.jumlah_kejadian IS 'Jumlah maksimal kejadian';
    COMMENT ON COLUMN public.seri_pekerjaan.tanggal_mulai_seri IS 'Jangkar tanggal untuk perhitungan konsisten';
    COMMENT ON COLUMN public.seri_pekerjaan.tanggal_berikutnya IS 'Tanggal kejadian berikutnya yang belum dibuat';
    COMMENT ON COLUMN public.seri_pekerjaan.aktif IS 'False jika seri dihentikan';
    COMMENT ON COLUMN public.seri_pekerjaan.template_tahap IS 'Template tahap [{nama, urutan, selisih_mulai, selisih_tanggal}]';
    COMMENT ON COLUMN public.seri_pekerjaan.selisih_hari_selesai IS 'Selisih hari tanggal_selesai dari tanggal';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comments sudah ada: %', SQLERRM;
END $$;
