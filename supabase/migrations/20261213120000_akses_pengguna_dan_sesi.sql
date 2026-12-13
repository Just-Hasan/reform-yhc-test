-- =====================================================
-- Migrasi: Izin Akses Sesi Satu-Satu per Pengguna (Staf HR)
-- =====================================================
-- 1. Tambah kolom `akses_sesi_satu_satu` pada tabel `profil`.
-- 2. Buat fungsi `public.cek_akses_sesi_satu_satu()` (super_admin, hcm, atau
--    karyawan dengan akses_sesi_satu_satu = true).
-- 3. Fungsi `public.cek_pengguna_berhak()` TETAP khusus super_admin & hcm
--    (melindungi modul Rekrutmen / Lowongan).
-- 4. Perbarui RLS modul Sesi Satu-Satu + fungsi `rekap_sesi_satu_satu` agar
--    menggunakan `public.cek_akses_sesi_satu_satu()`.

ALTER TABLE public.profil
  ADD COLUMN IF NOT EXISTS akses_sesi_satu_satu BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profil.akses_sesi_satu_satu
  IS 'Izin khusus bagi staf HR (peran karyawan) untuk mengakses modul Sesi Satu-Satu';

CREATE OR REPLACE FUNCTION public.cek_akses_sesi_satu_satu()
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
        AND (
            peran IN ('super_admin', 'hcm')
            OR akses_sesi_satu_satu = true
        )
    );
END;
$$;

DROP POLICY IF EXISTS unit_kerja_select ON public.unit_kerja;
CREATE POLICY unit_kerja_select ON public.unit_kerja
    FOR SELECT
    TO authenticated
    USING (public.cek_akses_sesi_satu_satu());

-- Buka akses bersama untuk Super Admin & HCM pada modul Sesi Satu-Satu.
-- Semua pengguna berhak (super_admin dan hcm, melalui public.cek_akses_sesi_satu_satu())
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
    USING (public.cek_akses_sesi_satu_satu());

DROP POLICY IF EXISTS sesi_satu_satu_insert ON public.sesi_satu_satu;
CREATE POLICY sesi_satu_satu_insert ON public.sesi_satu_satu
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.cek_akses_sesi_satu_satu()
        AND dibuat_oleh = (SELECT auth.uid())
    );

DROP POLICY IF EXISTS sesi_satu_satu_update ON public.sesi_satu_satu;
CREATE POLICY sesi_satu_satu_update ON public.sesi_satu_satu
    FOR UPDATE
    TO authenticated
    USING (public.cek_akses_sesi_satu_satu())
    WITH CHECK (public.cek_akses_sesi_satu_satu());

-- =====================================================
-- Policy tabel anak: sesi_skor
-- =====================================================

DROP POLICY IF EXISTS sesi_skor_select ON public.sesi_skor;
CREATE POLICY sesi_skor_select ON public.sesi_skor
    FOR SELECT
    TO authenticated
    USING (
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_skor.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_isu.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    )
    WITH CHECK (
        public.cek_akses_sesi_satu_satu()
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
        public.cek_akses_sesi_satu_satu()
        AND EXISTS (
            SELECT 1 FROM public.sesi_satu_satu s
            WHERE s.id = sesi_identitas.sesi_id
              AND s.dihapus_di IS NULL
        )
    );


-- Butir E3 dan E4 dihapus dari instrumen skor sesi satu-satu.
-- Rata-rata keterlibatan kini hanya dari E1-E2, dan baris skor E3/E4 lama
-- diabaikan pada rekap (data lama tetap tersimpan, tidak dihapus).

CREATE OR REPLACE FUNCTION public.rekap_sesi_satu_satu(
    p_dari DATE DEFAULT NULL,
    p_sampai DATE DEFAULT NULL,
    p_kelompok TEXT DEFAULT NULL,
    p_unit_id SMALLINT DEFAULT NULL
)
RETURNS JSONB
SET search_path = ''
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_ambang CONSTANT INTEGER := 5;
    v_total INTEGER := 0;
    v_total_unit INTEGER := 0;
    v_hasil JSONB;
BEGIN
    -- Hanya super_admin dan hcm yang boleh memanggil rekap.
    IF NOT public.cek_akses_sesi_satu_satu() THEN
        RAISE EXCEPTION 'Akses ditolak';
    END IF;

    SELECT
        count(*)::int,
        count(DISTINCT s.unit_id)::int
    INTO v_total, v_total_unit
    FROM public.sesi_satu_satu s
    LEFT JOIN public.unit_kerja u ON u.id = s.unit_id
    WHERE s.status = 'selesai'
      AND s.dihapus_di IS NULL
      AND (p_dari IS NULL OR s.tanggal >= p_dari)
      AND (p_sampai IS NULL OR s.tanggal <= p_sampai)
      AND (p_kelompok IS NULL OR u.kelompok = p_kelompok)
      AND (p_unit_id IS NULL OR s.unit_id = p_unit_id);

    IF v_total = 0 THEN
        RETURN jsonb_build_object(
            'ambang', v_ambang,
            'total_sesi', 0,
            'total_unit_berpartisipasi', 0,
            'tersedia', false,
            'filter', jsonb_build_object(
                'kelompok', p_kelompok,
                'unit_id', p_unit_id
            )
        );
    END IF;

    WITH sesi AS (
        SELECT
            s.id,
            s.tanggal,
            s.unit_id,
            u.nama AS unit_nama,
            u.kelompok,
            u.urutan AS unit_urutan,
            s.nilai_n1, s.nilai_n3, s.nilai_n4
        FROM public.sesi_satu_satu s
        LEFT JOIN public.unit_kerja u ON u.id = s.unit_id
        WHERE s.status = 'selesai'
          AND s.dihapus_di IS NULL
          AND (p_dari IS NULL OR s.tanggal >= p_dari)
          AND (p_sampai IS NULL OR s.tanggal <= p_sampai)
          AND (p_kelompok IS NULL OR u.kelompok = p_kelompok)
          AND (p_unit_id IS NULL OR s.unit_id = p_unit_id)
    ),
    skor AS (
        SELECT sk.sesi_id, sk.butir, sk.nilai
        FROM public.sesi_skor sk
        JOIN sesi se ON se.id = sk.sesi_id
        WHERE sk.butir NOT IN ('E3', 'E4')
    ),
    skor_per_butir AS (
        SELECT
            sk.butir,
            count(sk.nilai)::int AS jumlah_jawab,
            round(avg(sk.nilai), 2) AS rata,
            count(*) FILTER (WHERE sk.nilai IS NOT NULL AND sk.nilai <= 6)::int AS jumlah_rendah
        FROM skor sk
        GROUP BY sk.butir
    ),
    butir_tersedia AS (
        SELECT b.butir, b.jumlah_jawab, b.rata, b.jumlah_rendah
        FROM skor_per_butir b
        WHERE b.jumlah_jawab >= 1
    ),
    rata_grup AS (
        SELECT 'kepuasan'::text AS grup, round(avg(b.rata), 2) AS rata
        FROM butir_tersedia b WHERE b.butir IN ('S1', 'S2', 'S3', 'S4')
        UNION ALL
        SELECT 'keterlibatan'::text, round(avg(b.rata), 2)
        FROM butir_tersedia b WHERE b.butir IN ('E1', 'E2')
        UNION ALL
        SELECT 'aspek_kerja'::text, round(avg(b.rata), 2)
        FROM butir_tersedia b WHERE b.butir IN ('A1', 'A2', 'A3', 'A4', 'A5', 'A6')
    ),
    enps_semua AS (
        SELECT
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai IS NOT NULL)::int AS total_responden,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 9 AND 10)::int AS promotor,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 7 AND 8)::int AS pasif,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 0 AND 6)::int AS detraktor
        FROM skor sk
    ),
    kelompok_stat AS (
        SELECT
            se.kelompok,
            count(DISTINCT se.id)::int AS jumlah_sesi,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('S1', 'S2', 'S3', 'S4')), 2) AS rata_kepuasan,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('E1', 'E2')), 2) AS rata_keterlibatan,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('A1', 'A2', 'A3', 'A4', 'A5', 'A6')), 2) AS rata_aspek_kerja,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai IS NOT NULL)::int AS e5_total,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 9 AND 10)::int AS e5_promotor,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 7 AND 8)::int AS e5_pasif,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 0 AND 6)::int AS e5_detraktor
        FROM sesi se
        LEFT JOIN skor sk ON sk.sesi_id = se.id
        WHERE se.kelompok IS NOT NULL
        GROUP BY se.kelompok
    ),
    unit_stat AS (
        SELECT
            se.unit_id,
            se.unit_nama,
            se.kelompok,
            se.unit_urutan,
            count(DISTINCT se.id)::int AS jumlah_sesi,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('S1', 'S2', 'S3', 'S4')), 2) AS rata_kepuasan,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('E1', 'E2')), 2) AS rata_keterlibatan,
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('A1', 'A2', 'A3', 'A4', 'A5', 'A6')), 2) AS rata_aspek_kerja,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai IS NOT NULL)::int AS e5_total,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 9 AND 10)::int AS e5_promotor,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 7 AND 8)::int AS e5_pasif,
            count(*) FILTER (WHERE sk.butir = 'E5' AND sk.nilai BETWEEN 0 AND 6)::int AS e5_detraktor
        FROM sesi se
        LEFT JOIN skor sk ON sk.sesi_id = se.id
        WHERE se.unit_id IS NOT NULL
        GROUP BY se.unit_id, se.unit_nama, se.kelompok, se.unit_urutan
    ),
    isu AS (
        SELECT i.sesi_id, i.klaster, i.sub_isu, i.urgensi
        FROM public.sesi_isu i
        JOIN sesi se ON se.id = i.sesi_id
    ),
    klaster_stat AS (
        SELECT klaster,
               count(DISTINCT sesi_id)::int AS jumlah_sesi,
               count(*)::int AS jumlah_kemunculan
        FROM isu
        GROUP BY klaster
    ),
    sub_isu_stat AS (
        SELECT sub_isu, klaster, count(DISTINCT sesi_id)::int AS jumlah_sesi
        FROM isu
        GROUP BY sub_isu, klaster
    ),
    nilai_mentah AS (
        SELECT 'n1'::text AS slot, s.nilai_n1 AS nilai FROM sesi s
        UNION ALL SELECT 'n3', s.nilai_n3 FROM sesi s
        UNION ALL SELECT 'n4', s.nilai_n4 FROM sesi s
    ),
    nilai_stat AS (
        SELECT slot, nilai, count(*)::int AS jumlah
        FROM nilai_mentah
        WHERE nilai IS NOT NULL
        GROUP BY slot, nilai
    )
    SELECT jsonb_build_object(
        'ambang', v_ambang,
        'total_sesi', v_total,
        'total_unit_berpartisipasi', v_total_unit,
        'tersedia', true,
        'filter', jsonb_build_object(
            'kelompok', p_kelompok,
            'unit_id', p_unit_id
        ),
        'enps', (
            SELECT jsonb_build_object(
                'total_responden', e.total_responden,
                'promotor', e.promotor,
                'pasif', e.pasif,
                'detraktor', e.detraktor,
                'persen_promotor', round(100.0 * e.promotor / NULLIF(e.total_responden, 0), 1),
                'persen_pasif', round(100.0 * e.pasif / NULLIF(e.total_responden, 0), 1),
                'persen_detraktor', round(100.0 * e.detraktor / NULLIF(e.total_responden, 0), 1),
                'skor_enps', round(100.0 * (e.promotor - e.detraktor) / NULLIF(e.total_responden, 0), 1)
            )
            FROM enps_semua e
        ),
        'ringkasan', jsonb_build_object(
            'rata_kepuasan', (SELECT g.rata FROM rata_grup g WHERE g.grup = 'kepuasan'),
            'rata_keterlibatan', (SELECT g.rata FROM rata_grup g WHERE g.grup = 'keterlibatan'),
            'rata_aspek_kerja', (SELECT g.rata FROM rata_grup g WHERE g.grup = 'aspek_kerja'),
            'jumlah_isu_u1', (SELECT count(*)::int FROM isu WHERE urgensi = 'U1'),
            'jumlah_sesi_dengan_isu', (SELECT count(DISTINCT sesi_id)::int FROM isu)
        ),
        'skor', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'butir', b.butir,
                'tersedia', true,
                'rata', b.rata,
                'jumlah_jawab', b.jumlah_jawab,
                'persen_di_bawah_ambang', round(100.0 * b.jumlah_rendah / NULLIF(b.jumlah_jawab, 0), 1)
            ) ORDER BY b.butir), '[]'::jsonb)
            FROM butir_tersedia b
        ),
        'skor_disamarkan', '[]'::jsonb,
        'kelompok_unit', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'kelompok', k.kelompok,
                'tersedia', true,
                'jumlah_sesi', k.jumlah_sesi,
                'rata_kepuasan', k.rata_kepuasan,
                'rata_keterlibatan', k.rata_keterlibatan,
                'rata_aspek_kerja', k.rata_aspek_kerja,
                'enps', jsonb_build_object(
                    'total_responden', k.e5_total,
                    'promotor', k.e5_promotor,
                    'pasif', k.e5_pasif,
                    'detraktor', k.e5_detraktor,
                    'persen_promotor', round(100.0 * k.e5_promotor / NULLIF(k.e5_total, 0), 1),
                    'persen_pasif', round(100.0 * k.e5_pasif / NULLIF(k.e5_total, 0), 1),
                    'persen_detraktor', round(100.0 * k.e5_detraktor / NULLIF(k.e5_total, 0), 1),
                    'skor_enps', round(100.0 * (k.e5_promotor - k.e5_detraktor) / NULLIF(k.e5_total, 0), 1)
                )
            ) ORDER BY k.kelompok), '[]'::jsonb)
            FROM kelompok_stat k
        ),
        'kelompok_unit_disamarkan', '[]'::jsonb,
        'unit_kerja', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'unit_id', u.unit_id,
                'unit', u.unit_nama,
                'kelompok', u.kelompok,
                'jumlah_sesi', u.jumlah_sesi,
                'rata_kepuasan', u.rata_kepuasan,
                'rata_keterlibatan', u.rata_keterlibatan,
                'rata_aspek_kerja', u.rata_aspek_kerja,
                'enps', jsonb_build_object(
                    'total_responden', u.e5_total,
                    'promotor', u.e5_promotor,
                    'pasif', u.e5_pasif,
                    'detraktor', u.e5_detraktor,
                    'persen_promotor', round(100.0 * u.e5_promotor / NULLIF(u.e5_total, 0), 1),
                    'persen_pasif', round(100.0 * u.e5_pasif / NULLIF(u.e5_total, 0), 1),
                    'persen_detraktor', round(100.0 * u.e5_detraktor / NULLIF(u.e5_total, 0), 1),
                    'skor_enps', round(100.0 * (u.e5_promotor - u.e5_detraktor) / NULLIF(u.e5_total, 0), 1)
                )
            ) ORDER BY u.kelompok, u.unit_urutan, u.unit_nama), '[]'::jsonb)
            FROM unit_stat u
        ),
        'klaster_isu', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'klaster', c.klaster,
                'tersedia', true,
                'jumlah_sesi', c.jumlah_sesi,
                'jumlah_kemunculan', c.jumlah_kemunculan
            ) ORDER BY c.klaster), '[]'::jsonb)
            FROM klaster_stat c
        ),
        'klaster_isu_lain', false,
        'sub_isu', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'sub_isu', s.sub_isu,
                'klaster', s.klaster,
                'jumlah_sesi', s.jumlah_sesi
            ) ORDER BY s.sub_isu), '[]'::jsonb)
            FROM sub_isu_stat s
        ),
        'nilai_yhc', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'slot', n.slot,
                'nilai', n.nilai,
                'jumlah', n.jumlah
            ) ORDER BY n.slot, n.nilai), '[]'::jsonb)
            FROM nilai_stat n
        )
    )
    INTO v_hasil;

    RETURN v_hasil;
END;
$$;

COMMENT ON FUNCTION public.rekap_sesi_satu_satu(date, date, text, smallint)
    IS 'Rekap anonim sesi satu-satu lintas pelaku per unit kerja, kelompok unit, dan keseluruhan beserta skor eNPS';

REVOKE ALL ON FUNCTION public.rekap_sesi_satu_satu(date, date, text, smallint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rekap_sesi_satu_satu(date, date, text, smallint) FROM anon;
GRANT EXECUTE ON FUNCTION public.rekap_sesi_satu_satu(date, date, text, smallint) TO authenticated;
