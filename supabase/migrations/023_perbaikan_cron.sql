-- =====================================================
-- Migrasi 023: Perbaikan Header Cron Job
-- Update cron job untuk pakai header 'apikey' yang benar
-- =====================================================

-- Hapus job lama
DO $$
BEGIN
    PERFORM cron.unschedule('pengingat-ulang-tahun');
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Job tidak ditemukan: %', SQLERRM;
END $$;

-- Buat job baru dengan header yang benar
-- Pakai 'apikey' untuk secret key baru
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
