-- =====================================================
-- Migrasi 021: Pengingat Ulang Tahun Karyawan
-- =====================================================

-- 1. Tabel pengaturan pengingat (satu baris)
CREATE TABLE IF NOT EXISTS pengaturan_pengingat (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    aktif BOOLEAN NOT NULL DEFAULT true,
    hari_sebelum INTEGER[] NOT NULL DEFAULT ARRAY[1, 0],
    jam_kirim TIME NOT NULL DEFAULT '08:00',
    zona_waktu TEXT NOT NULL DEFAULT 'Asia/Makassar',
    diubah_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diubah_oleh UUID REFERENCES profil(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE pengaturan_pengingat ENABLE ROW LEVEL SECURITY;

-- Policy: SELECT - authenticated
CREATE POLICY pengaturan_pengingat_select ON pengaturan_pengingat
    FOR SELECT
    TO authenticated
    USING (true);

-- Policy: UPDATE - hanya super_admin dan hcm
DROP POLICY IF EXISTS pengaturan_pengingat_update ON pengaturan_pengingat;
CREATE POLICY pengaturan_pengingat_update ON pengaturan_pengingat
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profil
            WHERE profil.id = (SELECT auth.uid())
            AND profil.peran IN ('super_admin', 'hcm')
        )
    );

-- 2. Tabel log pengingat ulang tahun
CREATE TABLE IF NOT EXISTS log_pengingat_ulang_tahun (
    karyawan_id INTEGER NOT NULL REFERENCES ulang_tahun(id) ON DELETE CASCADE,
    hari_sebelum INTEGER NOT NULL,
    tanggal_target DATE NOT NULL,
    dikirim_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (karyawan_id, hari_sebelum, tanggal_target)
);

-- Enable RLS (service role only - tidak ada policy untuk authenticated)
ALTER TABLE log_pengingat_ulang_tahun ENABLE ROW LEVEL SECURITY;

-- 3. Fungsi klaim_pengingat_ulang_tahun
-- Eksekusi hanya oleh service role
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
        -- Hanya karyawan yang BELUM ada di log untuk hari ini yang dikembalikan
        INSERT INTO public.log_pengingat_ulang_tahun (karyawan_id, hari_sebelum, tanggal_target)
        SELECT
            u.id,
            hari_int,
            target_tanggal
        FROM public.ulang_tahun u
        WHERE
            -- Cocokkan bulan dan hari lahir
            EXTRACT(MONTH FROM u.tanggal_lahir) = EXTRACT(MONTH FROM target_tanggal)
            AND (
                EXTRACT(DAY FROM u.tanggal_lahir) = EXTRACT(DAY FROM target_tanggal)
                OR (
                    -- 29 Februari -> 28 Februari di non-kabisat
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
            -- Bangun data karyawan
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

-- 4. Fungsi pembatalan klaim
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
    DELETE FROM log_pengingat_ulang_tahun
    WHERE karyawan_id = p_karyawan_id
    AND hari_sebelum = p_hari_sebelum
    AND tanggal_target = p_tanggal_target;
END;
$$;

-- 5. Revoke eksekusi fungsi dari public, anon, authenticated
-- Jika gagal berarti sudah di-revoke (ignore error)
DO $$
BEGIN
    REVOKE ALL ON FUNCTION klaim_pengingat_ulang_tahun() FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke klaim_pengingat_ulang_tahun sudah dilakukan: %', SQLERRM;
END $$;

DO $$
BEGIN
    REVOKE ALL ON FUNCTION batalkan_klaim_pengingat(INTEGER, INTEGER, DATE) FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke batalkan_klaim_pengingat sudah dilakukan: %', SQLERRM;
END $$;

-- 6. Seed default pengaturan
INSERT INTO pengaturan_pengingat (id, aktif, hari_sebelum, jam_kirim, zona_waktu)
VALUES (1, true, ARRAY[1, 0], '08:00', 'Asia/Makassar')
ON CONFLICT (id) DO NOTHING;

-- 7. Jadwalkan cron job (idempoten - nama job tetap)
-- Unschedule job lama jika ada
DO $$
BEGIN
    PERFORM cron.unschedule('pengingat-ulang-tahun');
EXCEPTION WHEN OTHERS THEN
    -- Ignore jika job tidak ada
    RAISE NOTICE 'Job tidak ditemukan atau sudah dihapus: %', SQLERRM;
END $$;

-- Buat job baru
-- Catatan: gunakan header 'apikey' untuk secret key baru, atau 'Authorization: Bearer' untuk legacy
SELECT cron.schedule(
    'pengingat-ulang-tahun',
    '*/15 * * * *',
    $$
    SELECT net.http_post(
        url:= (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/send-birthday-reminder',
        headers:=jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SECRET_KEY')
        ),
        body:=jsonb_build_object('time', now())
    );
    $$
);

-- Comments
DO $$
BEGIN
    COMMENT ON TABLE pengaturan_pengingat IS 'Pengaturan global pengingat ulang tahun karyawan';
    COMMENT ON TABLE log_pengingat_ulang_tahun IS 'Log pengingat yang sudah diklaim untuk mencegah duplikasi';
    COMMENT ON FUNCTION klaim_pengingat_ulang_tahun() IS 'Klaim pengingat ulang tahun yang perlu dikirim hari ini';
    COMMENT ON FUNCTION batalkan_klaim_pengingat(INTEGER, INTEGER, DATE) IS 'Batalkan klaim log pengingat agar bisa dicoba lagi';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comments sudah ada: %', SQLERRM;
END $$;
