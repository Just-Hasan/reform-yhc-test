-- =====================================================
-- Migrasi 024: Fix Schema Path untuk Function
-- Karena SET search_path = '', perlu prefix public. untuk semua tabel
-- =====================================================

-- Drop dan buat ulang function klaim_pengingat_ulang_tahun dengan prefix public.
DROP FUNCTION IF EXISTS klaim_pengingat_ulang_tahun();

CREATE OR REPLACE FUNCTION klaim_pengingat_ulang_tahun()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    pengaturan RECORD;
    waktu_lokal TIMESTAMPTZ;
    jam_skrng TIME;
    tanggal_skrng DATE;
    hasil JSONB := '[]'::JSONB;
    grup_data JSONB;
    Karyawan_record RECORD;
    hari_int INTEGER;
    target_tanggal DATE;
    leap_year BOOLEAN;
    feb28 DATE;
BEGIN
    -- Ambil pengaturan dari public schema
    SELECT * INTO pengaturan FROM public.pengaturan_pengingat WHERE id = 1;

    -- Jika tidak ada pengaturan atau tidak aktif, kembalikan array kosong
    IF NOT FOUND OR NOT pengaturan.aktif THEN
        RETURN '[]'::JSONB;
    END IF;

    -- Hitung waktu lokal
    waktu_lokal := NOW() AT TIME ZONE pengaturan.zona_waktu;
    jam_skrng := (waktu_lokal)::TIME;
    tanggal_skrng := (waktu_lokal)::DATE;

    -- Jika jam sekarang < jam_kirim, kembalikan array kosong
    IF jam_skrng < pengaturan.jam_kirim::TIME THEN
        RETURN '[]'::JSONB;
    END IF;

    -- Cek kabisat untuk kelahiran 29 Februari
    leap_year := EXTRACT(YEAR FROM tanggal_skrng) % 4 = 0;
    feb28 := make_date(EXTRACT(YEAR FROM tanggal_skrng)::INTEGER, 2, 28);

    -- Iterasi setiap hari_sebelum
    FOREACH hari_int IN ARRAY pengaturan.hari_sebelum
    LOOP
        -- Hitung target tanggal
        target_tanggal := tanggal_skrng + hari_int;

        -- Insert log dengan ON CONFLICT DO NOTHING
        INSERT INTO public.log_pengingat_ulang_tahun (karyawan_id, hari_sebelum, tanggal_target)
        SELECT
            u.id,
            hari_int,
            target_tanggal
        FROM public.ulang_tahun u
        WHERE
            EXTRACT(MONTH FROM u.tanggal_lahir) = EXTRACT(MONTH FROM target_tanggal)
            AND (
                EXTRACT(DAY FROM u.tanggal_lahir) = EXTRACT(DAY FROM target_tanggal)
                OR (
                    EXTRACT(MONTH FROM u.tanggal_lahir) = 2
                    AND EXTRACT(DAY FROM u.tanggal_lahir) = 29
                    AND NOT leap_year
                    AND EXTRACT(DAY FROM target_tanggal) = 28
                )
            )
        ON CONFLICT (karyawan_id, hari_sebelum, tanggal_target) DO NOTHING
        RETURNING karyawan_id, hari_sebelum, tanggal_target
        INTO Karyawan_record;

        -- Jika ada yang berhasil diklaim, tambahkan ke hasil
        IF FOUND THEN
            SELECT jsonb_build_object(
                'hari_sebelum', hari_int,
                'tanggal_target', target_tanggal,
                'karyawan', (
                    SELECT COALESCE(jsonb_agg(
                        jsonb_build_object(
                            'id', ut.id,
                            'nama_karyawan', ut.nama_karyawan,
                            'jabatan', ut.jabatan,
                            'unit', ut.unit
                        )
                    ), '[]'::JSONB)
                    FROM public.log_pengingat_ulang_tahun l
                    JOIN public.ulang_tahun ut ON ut.id = l.karyawan_id
                    WHERE l.hari_sebelum = hari_int
                    AND l.tanggal_target = target_tanggal
                    AND l.dikirim_di > NOW() - INTERVAL '1 day'
                )
            ) INTO grup_data;

            hasil := hasil || COALESCE(grup_data, '{}'::JSONB);
        END IF;
    END LOOP;

    RETURN hasil;
END;
$$;

-- Fix function Batalkan klaim
DROP FUNCTION IF EXISTS batalkan_klaim_pengingat(INTEGER, INTEGER, DATE);

CREATE OR REPLACE FUNCTION batalkan_klaim_pengingat(
    p_karyawan_id INTEGER,
    p_hari_sebelum INTEGER,
    p_tanggal_target DATE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    DELETE FROM public.log_pengingat_ulang_tahun
    WHERE karyawan_id = p_karyawan_id
    AND hari_sebelum = p_hari_sebelum
    AND tanggal_target = p_tanggal_target;
END;
$$;

-- Revoke yang idempoten
DO $$
BEGIN
    REVOKE ALL ON FUNCTION klaim_pengingat_ulang_tahun() FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke sudah dilakukan: %', SQLERRM;
END $$;

DO $$
BEGIN
    REVOKE ALL ON FUNCTION batalkan_klaim_pengingat(INTEGER, INTEGER, DATE) FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke sudah dilakukan: %', SQLERRM;
END $$;
