-- =====================================================
-- Migrasi 025: Pengingat Pekerjaan Harian
-- Pengingat push notification untuk pekerjaan harian yang belum selesai
-- =====================================================

-- 1. Tabel pengaturan pengingat pekerjaan harian
CREATE TABLE IF NOT EXISTS pengaturan_pengingat_pekerjaan (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    aktif BOOLEAN NOT NULL DEFAULT false,
    menit_sebelum_pulang INTEGER[] NOT NULL DEFAULT ARRAY[30],
    diubah_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diubah_oleh UUID REFERENCES profil(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE pengaturan_pengingat_pekerjaan ENABLE ROW LEVEL SECURITY;

-- Policy: SELECT - authenticated
CREATE POLICY pengaturan_pengingat_pekerjaan_select ON pengaturan_pengingat_pekerjaan
    FOR SELECT
    TO authenticated
    USING (true);

-- Policy: UPDATE - hanya super_admin dan hcm
DROP POLICY IF EXISTS pengaturan_pengingat_pekerjaan_update ON pengaturan_pengingat_pekerjaan;
CREATE POLICY pengaturan_pengingat_pekerjaan_update ON pengaturan_pengingat_pekerjaan
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profil
            WHERE profil.id = (SELECT auth.uid())
            AND profil.peran IN ('super_admin', 'hcm')
        )
    );

-- 2. Tabel log pengingat pekerjaan harian
CREATE TABLE IF NOT EXISTS log_pengingat_pekerjaan_harian (
    user_id UUID NOT NULL REFERENCES profil(id) ON DELETE CASCADE,
    menit_sebelum_pulang INTEGER NOT NULL,
    tanggal DATE NOT NULL,
    dikirim_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, menit_sebelum_pulang, tanggal)
);

-- Enable RLS (service role only - tidak ada policy untuk authenticated)
ALTER TABLE log_pengingat_pekerjaan_harian ENABLE ROW LEVEL SECURITY;

-- 3. Fungsi klaim_pengingat_pekerjaan_harian
-- Mengembalikan user dengan jumlah pekerjaan harian belum selesai
-- yang perlu dikirimi reminder berdasarkan waktu saat ini
CREATE OR REPLACE FUNCTION klaim_pengingat_pekerjaan_harian()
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
    hari_dalam_minggu INTEGER;
    jam_pulang TIME;
    menit_int INTEGER;
    waktu_reminder TIMETZ;
    hasil JSONB := '[]'::JSONB;
    hasil_item JSONB;
    v_user_id UUID;
    v_jumlah INTEGER;
BEGIN
    -- Ambil pengaturan dari public schema
    SELECT * INTO pengaturan FROM public.pengaturan_pengingat_pekerjaan WHERE id = 1;

    -- Jika tidak ada pengaturan atau tidak aktif, kembalikan array kosong
    IF NOT FOUND OR NOT pengaturan.aktif THEN
        RETURN '[]'::JSONB;
    END IF;

    -- Hitung waktu lokal WITA
    waktu_lokal := NOW() AT TIME ZONE 'Asia/Makassar';
    jam_skrng := (waktu_lokal)::TIME;
    tanggal_skrng := (waktu_lokal)::DATE;
    hari_dalam_minggu := EXTRACT(DOW FROM waktu_lokal); -- 0=Minggu, 6=Sabtu

    -- Tentukan jam pulang berdasarkan hari
    -- Senin-Jumat: 16:30
    -- Sabtu: 01:30 (keesokan hari凌晨)
    IF hari_dalam_minggu = 6 THEN
        -- Sabtu - jam pulang 01:30
        jam_pulang := '01:30:00'::TIME;
    ELSE
        -- Senin-Jumat - jam pulang 16:30
        jam_pulang := '16:30:00'::TIME;
    END IF;

    -- Iterasi setiap menit_sebelum_pulang untuk cek apakah perlu kirim
    FOREACH menit_int IN ARRAY pengaturan.menit_sebelum_pulang
    LOOP
        -- Hitung waktu reminder (jam pulang dikurangi menit)
        waktu_reminder := (jam_pulang -menit_int * INTERVAL '1 minute')::TIME;

        -- Cek apakah waktu sekarang cocok dengan waktu reminder (±3 menit tolerance)
        IF ABS(EXTRACT(EPOCH FROM (jam_skrng - waktu_reminder::TIME)) / 60) <= 3 THEN
            -- Insert log untuk semua user yang punya pekerjaan belum selesai
            INSERT INTO public.log_pengingat_pekerjaan_harian (user_id, menit_sebelum_pulang, tanggal)
            SELECT
                pk.penanggung_jawab_id,
                menit_int,
                tanggal_skrng
            FROM public.pekerjaan pk
            JOIN public.profil p ON p.id = pk.penanggung_jawab_id
            WHERE pk.jenis = 'harian'
            AND pk.tanggal = tanggal_skrng
            AND pk.hasil IN ('belum_mulai', 'tertunda')
            AND pk.dihapus_di IS NULL
            AND p.peran IN ('super_admin', 'hcm', 'karyawan')
            ON CONFLICT (user_id, menit_sebelum_pulang, tanggal) DO NOTHING;

            -- Bangun hasil dengan jumlah pekerjaan belum selesai untuk semua user
            FOR v_user_id IN
                SELECT DISTINCT pk.penanggung_jawab_id
                FROM public.pekerjaan pk
                JOIN public.profil p ON p.id = pk.penanggung_jawab_id
                WHERE pk.jenis = 'harian'
                AND pk.tanggal = tanggal_skrng
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL
                AND p.peran IN ('super_admin', 'hcm', 'karyawan')
            LOOP
                -- Hitung jumlah pekerjaan belum selesai
                SELECT COUNT(*) INTO v_jumlah
                FROM public.pekerjaan pk
                WHERE pk.penanggung_jawab_id = v_user_id
                AND pk.jenis = 'harian'
                AND pk.tanggal = tanggal_skrng
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL;

                -- Hanya tambahkan jika ada pekerjaan
                IF v_jumlah > 0 THEN
                    hasil_item := jsonb_build_object(
                        'user_id', v_user_id,
                        'menit_sebelum_pulang', menit_int,
                        'tanggal', tanggal_skrng,
                        'jumlah_pekerjaan', v_jumlah
                    );
                    hasil := hasil || jsonb_build_array(hasil_item);
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    RETURN hasil;
END;
$$;

-- Revoke eksekusi fungsi dari public, anon, authenticated
DO $$
BEGIN
    REVOKE ALL ON FUNCTION klaim_pengingat_pekerjaan_harian() FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke klaim_pengingat_pekerjaan_harian sudah dilakukan: %', SQLERRM;
END $$;

-- 4. Fungsi pembatalan klaim
CREATE OR REPLACE FUNCTION batalkan_klaim_pengingat_pekerjaan(
    p_user_id UUID,
    p_menit_sebelum_pulang INTEGER,
    p_tanggal DATE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    DELETE FROM log_pengingat_pekerjaan_harian
    WHERE user_id = p_user_id
    AND menit_sebelum_pulang = p_menit_sebelum_pulang
    AND tanggal = p_tanggal;
END;
$$;

DO $$
BEGIN
    REVOKE ALL ON FUNCTION batalkan_klaim_pengingat_pekerjaan(UUID, INTEGER, DATE) FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke batalkan_klaim_pengingat_pekerjaan sudah dilakukan: %', SQLERRM;
END $$;

-- 5. Seed default pengaturan
INSERT INTO pengaturan_pengingat_pekerjaan (id, aktif, menit_sebelum_pulang)
VALUES (1, false, ARRAY[30])
ON CONFLICT (id) DO NOTHING;

-- 6. Jadwalkan cron job (idempoten)
-- Setiap 30 menit cek apakah perlu kirim reminder
DO $$
BEGIN
    PERFORM cron.unschedule('pengingat-pekerjaan-harian');
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Job tidak ditemukan atau sudah dihapus: %', SQLERRM;
END $$;

-- Buat job baru
SELECT cron.schedule(
    'pengingat-pekerjaan-harian',
    '*/30 * * * *',
    $$
    SELECT net.http_post(
        url:= (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/send-daily-work-reminder',
        headers:=jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SECRET_KEY')
        )
    );
    $$
);

-- Comments
DO $$
BEGIN
    COMMENT ON TABLE pengaturan_pengingat_pekerjaan IS 'Pengaturan global pengingat pekerjaan harian';
    COMMENT ON TABLE log_pengingat_pekerjaan_harian IS 'Log pengingat pekerjaan harian yang sudah diklaim untuk mencegah duplikasi';
    COMMENT ON FUNCTION klaim_pengingat_pekerjaan_harian() IS 'Klaim reminder pekerjaan harian yang perlu dikirim berdasarkan waktu saat ini';
    COMMENT ON FUNCTION batalkan_klaim_pengingat_pekerjaan(UUID, INTEGER, DATE) IS 'Batalkan klaim log pengingat pekerjaan harian';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comments sudah ada: %', SQLERRM;
END $$;
