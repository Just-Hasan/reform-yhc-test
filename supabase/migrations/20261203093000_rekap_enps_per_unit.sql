-- Perbarui fungsi rekap_sesi_satu_satu:
-- 1. Mendukung filter per kelompok unit (p_kelompok) dan per unit kerja (p_unit_id).
-- 2. Menghitung Employee Net Promoter Score (eNPS) dari butir E5 (0-10):
--    Promotor (9-10), Pasif (7-8), Detraktor (0-6), skor = %Promotor - %Detraktor.
-- 3. Mengembalikan rincian agregat per unit kerja dan per kelompok unit, serta
--    jumlah unit kerja yang berpartisipasi.
-- 4. Tetap menampilkan data agregat walaupun sesi < 5 (nama penutur tetap tidak pernah dibuka).

DROP FUNCTION IF EXISTS public.rekap_sesi_satu_satu(date, date);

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
    IF NOT public.cek_pengguna_berhak() THEN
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
        FROM butir_tersedia b WHERE b.butir IN ('E1', 'E2', 'E3', 'E4')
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
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('E1', 'E2', 'E3', 'E4')), 2) AS rata_keterlibatan,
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
            round(avg(sk.nilai) FILTER (WHERE sk.nilai IS NOT NULL AND sk.butir IN ('E1', 'E2', 'E3', 'E4')), 2) AS rata_keterlibatan,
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
