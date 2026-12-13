-- =====================================================
-- Migrasi 031: Cron Job Buat Kejadian Berulang
-- Menjadwalkan edge function untuk dipanggil setiap hari
-- pukul 00:10 WITA
-- =====================================================

-- Konversi waktu:
-- WITA (Asia/Makassar) = UTC + 8 jam
-- Jadi 00:10 WITA = 16:10 UTC hari sebelumnya
--
-- Cron format: menit jam hari bulan minggu
-- 10 16 * * * = menit 10, jam 16, setiap hari, setiap bulan, setiap minggu
--              = setiap hari jam 16:10 UTC = 00:10 WITA

-- 1. Unschedule job lama jika ada (idempoten)
DO $$
BEGIN
    PERFORM cron.unschedule('buat-kejadian-berulang');
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Job buat-kejadian-berulang tidak ditemukan atau sudah dihapus: %', SQLERRM;
END $$;

-- 2. Schedule job baru
-- Header x-cron-secret untuk verifikasi di edge function
SELECT cron.schedule(
    'buat-kejadian-berulang',
    '10 16 * * *',
    $$
    SELECT net.http_post(
        url:= (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL')
              || '/functions/v1/buat-kejadian-berulang',
        headers:=jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SECRET_KEY'),
            'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'CRON_SECRET')
        )
    );
    $$
);

-- 3. Comments
DO $$
BEGIN
    COMMENT ON SCHEMA cron IS 'pg_cron extension untuk penjadwalan job';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comment sudah ada: %', SQLERRM;
END $$;

-- 4. Verifikasi
-- Jalankan query ini untuk cek apakah job aktif:
--
-- SELECT * FROM cron.job WHERE jobname = 'buat-kejadian-berulang';
--
-- Jalankan manual untuk test:
--
-- SELECT net.http_post(
--     url:= (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL')
--           || '/functions/v1/buat-kejadian-berulang',
--     headers:=jsonb_build_object(
--         'Content-Type', 'application/json',
--         'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SECRET_KEY'),
--         'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'CRON_SECRET')
--     )
-- );
--
-- Cek hasil:
-- SELECT * FROM cron.job_run_details WHERE jobname = 'buat-kejadian-berulang' ORDER BY runid DESC LIMIT 5;
-- SELECT * FROM net._http_response ORDER BY id DESC LIMIT 5;
