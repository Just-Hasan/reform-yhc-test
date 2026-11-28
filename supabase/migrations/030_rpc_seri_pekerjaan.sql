-- =====================================================
-- Migrasi 030: RPC Functions untuk Seri Pekerjaan
-- Fungsi untuk membuat, mengubah, dan menghentikan seri
-- =====================================================

-- =====================================================
-- 1. buat_seri_dari_pekerjaan
-- Membuat seri baru dari pekerjaan yang sudah ada
-- =====================================================
CREATE OR REPLACE FUNCTION public.buat_seri_dari_pekerjaan(
    p_pekerjaan_id BIGINT,
    p_frekuensi public.frekuensi_ulang,
    p_interval_ulang INTEGER,
    p_hari_minggu TEXT[],
    p_berakhir_pada DATE,
    p_jumlah_kejadian INTEGER,
    p_tanggal_berikutnya DATE
)
RETURNS BIGINT -- return seri_id
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_seri_id BIGINT;
    v_pekerjaan RECORD;
    v_template_tahap JSONB := '[]'::JSONB;
    v_tahap RECORD;
BEGIN
    -- Ambil data pekerjaan
    SELECT * INTO v_pekerjaan
    FROM public.pekerjaan
    WHERE id = p_pekerjaan_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pekerjaan tidak ditemukan';
    END IF;

    IF v_pekerjaan.seri_id IS NOT NULL THEN
        RAISE EXCEPTION 'Pekerjaan sudah memiliki seri';
    END IF;

    -- Ambil template tahap jika ini proyek/kolaborasi
    IF v_pekerjaan.jenis IN ('proyek', 'kolaborasi') THEN
        FOR v_tahap IN
            SELECT nama, urutan, tanggal, tanggal_mulai
            FROM public.tahap
            WHERE pekerjaan_id = p_pekerjaan_id
            ORDER BY urutan
        LOOP
            v_template_tahap := v_template_tahap || jsonb_build_array(jsonb_build_object(
                'nama', v_tahap.nama,
                'urutan', v_tahap.urutan,
                'selisih_tanggal', CASE
                    WHEN v_tahap.tanggal IS NOT NULL
                    THEN v_tahap.tanggal - v_pekerjaan.tanggal
                    ELSE NULL
                END,
                'selisih_mulai', CASE
                    WHEN v_tahap.tanggal_mulai IS NOT NULL
                    THEN v_tahap.tanggal_mulai - v_pekerjaan.tanggal
                    ELSE NULL
                END
            ));
        END LOOP;
    END IF;

    -- Insert seri
    INSERT INTO public.seri_pekerjaan (
        frekuensi,
        interval_ulang,
        hari_minggu,
        berakhir_pada,
        jumlah_kejadian,
        tanggal_mulai_seri,
        tanggal_berikutnya,
        aktif,
        jenis,
        nama,
        keterangan,
        privat,
        pembuat_id,
        penanggung_jawab_id,
        pihak_kolaborator,
        lingkup,
        selisih_hari_selesai,
        template_tahap
    ) VALUES (
        p_frekuensi,
        p_interval_ulang,
        p_hari_minggu,
        p_berakhir_pada,
        p_jumlah_kejadian,
        v_pekerjaan.tanggal, -- tanggal_mulai_seri = tanggal pekerjaan
        p_tanggal_berikutnya,
        true,
        v_pekerjaan.jenis,
        v_pekerjaan.nama,
        v_pekerjaan.keterangan,
        v_pekerjaan.privat,
        v_pekerjaan.pembuat_id,
        v_pekerjaan.penanggung_jawab_id,
        v_pekerjaan.pihak_kolaborator,
        v_pekerjaan.lingkup,
        CASE
            WHEN v_pekerjaan.tanggal_selesai IS NOT NULL
            THEN v_pekerjaan.tanggal_selesai - v_pekerjaan.tanggal
            ELSE NULL
        END,
        v_template_tahap
    )
    RETURNING id INTO v_seri_id;

    -- Update pekerjaan dengan seri_id dan tanggal_jadwal
    UPDATE public.pekerjaan
    SET seri_id = v_seri_id,
        tanggal_jadwal = v_pekerjaan.tanggal
    WHERE id = p_pekerjaan_id;

    RETURN v_seri_id;
END;
$$;

-- Revoke dari anon (hanya authenticated)
REVOKE ALL ON FUNCTION public.buat_seri_dari_pekerjaan(
    BIGINT, public.frekuensi_ulang, INTEGER, TEXT[], DATE, INTEGER, DATE
) FROM anon;

-- =====================================================
-- 2. ubah_template_seri
-- Mengubah template pekerjaan dan/atau tahap (scope: ini dan seterusnya)
-- =====================================================
CREATE OR REPLACE FUNCTION public.ubah_template_seri(
    p_seri_id BIGINT,
    p_template_tahap JSONB DEFAULT NULL,
    p_nama TEXT DEFAULT NULL,
    p_keterangan TEXT DEFAULT NULL,
    p_privat BOOLEAN DEFAULT NULL,
    p_penanggung_jawab_id UUID DEFAULT NULL,
    p_pihak_kolaborator TEXT DEFAULT NULL,
    p_lingkup public.lingkup_kolaborasi DEFAULT NULL,
    p_selisih_hari_selesai INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.seri_pekerjaan SET
        template_tahap = COALESCE(p_template_tahap, template_tahap),
        nama = COALESCE(p_nama, nama),
        keterangan = COALESCE(p_keterangan, keterangan),
        privat = COALESCE(p_privat, privat),
        penanggung_jawab_id = COALESCE(p_penanggung_jawab_id, penanggung_jawab_id),
        pihak_kolaborator = COALESCE(p_pihak_kolaborator, pihak_kolaborator),
        lingkup = COALESCE(p_lingkup, lingkup),
        selisih_hari_selesai = COALESCE(p_selisih_hari_selesai, selisih_hari_selesai)
    WHERE id = p_seri_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Seri tidak ditemukan';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.ubah_template_seri(
    BIGINT, JSONB, TEXT, TEXT, BOOLEAN, UUID, TEXT, public.lingkup_kolaborasi, INTEGER
) FROM anon;

-- =====================================================
-- 3. ubah_aturan_seri
-- Mengubah aturan pengulangan dan/atau jangkar
-- =====================================================
CREATE OR REPLACE FUNCTION public.ubah_aturan_seri(
    p_seri_id BIGINT,
    p_frekuensi public.frekuensi_ulang DEFAULT NULL,
    p_interval_ulang INTEGER DEFAULT NULL,
    p_hari_minggu TEXT[] DEFAULT NULL,
    p_berakhir_pada DATE DEFAULT NULL,
    p_jumlah_kejadian INTEGER DEFAULT NULL,
    p_tanggal_mulai_seri_baru DATE DEFAULT NULL,
    p_tanggal_berikutnya DATE DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.seri_pekerjaan SET
        frekuensi = COALESCE(p_frekuensi, frekuensi),
        interval_ulang = COALESCE(p_interval_ulang, interval_ulang),
        hari_minggu = COALESCE(p_hari_minggu, hari_minggu),
        -- NULLAllowed: user bisa set null untuk aktifkan kembali setelah dihapus
        berakhir_pada = p_berakhir_pada,
        jumlah_kejadian = p_jumlah_kejadian,
        tanggal_mulai_seri = COALESCE(p_tanggal_mulai_seri_baru, tanggal_mulai_seri),
        tanggal_berikutnya = p_tanggal_berikutnya
    WHERE id = p_seri_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Seri tidak ditemukan';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.ubah_aturan_seri(
    BIGINT, public.frekuensi_ulang, INTEGER, TEXT[], DATE, INTEGER, DATE, DATE
) FROM anon;

-- =====================================================
-- 4. hentikan_seri
-- Menghentikan seri (aktif=false, tanggal_berikutnya=null)
-- Kejadian yang sudah ada tidak diubah
-- =====================================================
CREATE OR REPLACE FUNCTION public.hentikan_seri(p_seri_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.seri_pekerjaan
    SET aktif = false,
        tanggal_berikutnya = NULL
    WHERE id = p_seri_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Seri tidak ditemukan';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.hentikan_seri(BIGINT) FROM anon;

-- =====================================================
-- 5. buat_kejadian_seri
-- Membuat satu kejadian dari seri (hanya untuk cron/service role)
-- =====================================================
CREATE OR REPLACE FUNCTION public.buat_kejadian_seri(
    p_seri_id BIGINT,
    p_tanggal DATE,
    p_tanggal_berikutnya DATE
)
RETURNS BIGINT -- pekerjaan_id yang dibuat, atau NULL jika tidak ada yang dibuat
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_seri RECORD;
    v_pekerjaan_id BIGINT;
    v_tahap JSONB;
BEGIN
    -- Kunci baris dan ambil data seri
    SELECT * INTO v_seri
    FROM public.seri_pekerjaan
    WHERE id = p_seri_id
    FOR UPDATE;

    -- Validasi: seri harus ada, aktif, dan tanggal_berikutnya harus cocok
    IF NOT FOUND OR NOT v_seri.aktif OR v_seri.tanggal_berikutnya != p_tanggal THEN
        RETURN NULL;
    END IF;

    -- Insert pekerjaan dari template
    -- ON CONFLICT DO NOTHING: jika sudah ada (soft-delete tetap di slot)
    INSERT INTO public.pekerjaan (
        jenis,
        nama,
        keterangan,
        tanggal,
        tanggal_jadwal,
        tanggal_selesai,
        privat,
        pembuat_id,
        penanggung_jawab_id,
        pihak_kolaborator,
        lingkup,
        dibuat_otomatis,
        seri_id,
        status_persetujuan,
        hasil,
        alasan,
        tanggal_harapan,
        catatan_persetujuan
    ) VALUES (
        v_seri.jenis,
        v_seri.nama,
        v_seri.keterangan,
        p_tanggal,
        p_tanggal,
        CASE
            WHEN v_seri.selisih_hari_selesai IS NOT NULL
            THEN p_tanggal + v_seri.selisih_hari_selesai
            ELSE NULL
        END,
        v_seri.privat,
        v_seri.pembuat_id,
        v_seri.penanggung_jawab_id,
        v_seri.pihak_kolaborator,
        v_seri.lingkup,
        true, -- dibuat_otomatis = true
        v_seri.id,
        'ditulis', -- status_persetujuan default
        NULL, -- hasil
        NULL, -- alasan
        NULL, -- tanggal_harapan
        NULL  -- catatan_persetujuan
    )
    ON CONFLICT (seri_id, tanggal_jadwal) DO NOTHING
    RETURNING id INTO v_pekerjaan_id;

    -- Jika tidak ada yang di-insert (konflik), keluar
    IF v_pekerjaan_id IS NULL THEN
        RETURN NULL;
    END IF;

    -- Insert tahap dari template_tahap
    IF jsonb_array_length(v_seri.template_tahap) > 0 THEN
        FOR v_tahap IN SELECT * FROM jsonb_array_elements(v_seri.template_tahap)
        LOOP
            INSERT INTO public.tahap (
                pekerjaan_id,
                nama,
                urutan,
                status,
                tanggal,
                tanggal_mulai,
                dibuat_di
            ) VALUES (
                v_pekerjaan_id,
                v_tahap ->> 'nama',
                (v_tahap ->> 'urutan')::SMALLINT,
                'belum_mulai',
                CASE
                    WHEN (v_tahap ->> 'selisih_tanggal') IS NOT NULL
                    THEN p_tanggal + ((v_tahap ->> 'selisih_tanggal')::INTEGER)
                    ELSE NULL
                END,
                CASE
                    WHEN (v_tahap ->> 'selisih_mulai') IS NOT NULL
                    THEN p_tanggal + ((v_tahap ->> 'selisih_mulai')::INTEGER)
                    ELSE NULL
                END,
                NOW()
            );
        END LOOP;
    END IF;

    -- Update seri dengan tanggal_berikutnya baru
    UPDATE public.seri_pekerjaan
    SET tanggal_berikutnya = p_tanggal_berikutnya,
        aktif = CASE
            WHEN p_tanggal_berikutnya IS NULL THEN false
            ELSE aktif
        END
    WHERE id = p_seri_id;

    RETURN v_pekerjaan_id;
END;
$$;

-- REVOKE dari semua role: hanya service_role yang bisa eksekusi (bypass RLS)
REVOKE ALL ON FUNCTION public.buat_kejadian_seri(BIGINT, DATE, DATE) FROM PUBLIC, anon, authenticated;

-- =====================================================
-- Comments
-- =====================================================
DO $$
BEGIN
    COMMENT ON FUNCTION public.buat_seri_dari_pekerjaan(
        BIGINT, public.frekuensi_ulang, INTEGER, TEXT[], DATE, INTEGER, DATE
    ) IS 'Buat seri baru dari pekerjaan yang sudah ada';

    COMMENT ON FUNCTION public.ubah_template_seri(
        BIGINT, JSONB, TEXT, TEXT, BOOLEAN, UUID, TEXT, public.lingkup_kolaborasi, INTEGER
    ) IS 'Ubah template pekerjaan/tahap pada seri';

    COMMENT ON FUNCTION public.ubah_aturan_seri(
        BIGINT, public.frekuensi_ulang, INTEGER, TEXT[], DATE, INTEGER, DATE, DATE
    ) IS 'Ubah aturan pengulangan dan/atau jangkar seri';

    COMMENT ON FUNCTION public.hentikan_seri(BIGINT) IS 'Hentikan seri (aktif=false)';

    COMMENT ON FUNCTION public.buat_kejadian_seri(BIGINT, DATE, DATE) IS 'Buat satu kejadian dari seri (hanya untuk cron/service_role)';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comments sudah ada: %', SQLERRM;
END $$;
