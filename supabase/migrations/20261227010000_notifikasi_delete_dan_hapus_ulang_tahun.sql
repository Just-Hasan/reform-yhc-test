-- ============================================================================
-- Migrasi Fase 1:
-- 1. Policy RLS DELETE pada `public.notifikasi` agar pengguna bisa menghapus notifikasinya
-- 2. Penghapusan total fitur Ulang Tahun (cron job, fungsi, dan tabel terkait)
-- ============================================================================

-- 1. Izinkan pengguna menghapus notifikasi miliknya sendiri
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifikasi'
      AND policyname = 'Pengguna menghapus notifikasi sendiri'
  ) THEN
    CREATE POLICY "Pengguna menghapus notifikasi sendiri"
      ON public.notifikasi
      FOR DELETE
      TO authenticated
      USING (penerima_id = (SELECT auth.uid()));
  END IF;
END $$;

-- 2. Bersihkan cron job pengingat ulang tahun (jika ada di pg_cron)
DO $$
DECLARE
  v_jobid BIGINT;
BEGIN
  FOR v_jobid IN
    SELECT jobid FROM cron.job
    WHERE jobname ILIKE '%ulang_tahun%' OR command ILIKE '%ulang_tahun%'
  LOOP
    PERFORM cron.unschedule(v_jobid);
  END LOOP;
EXCEPTION
  WHEN OTHERS THEN
    -- Abaikan bila ekstensi pg_cron tidak aktif di lingkungan ini
    NULL;
END $$;

-- 3. Hapus fungsi & tabel Ulang Tahun beserta log & pengaturan pengingatnya
DROP FUNCTION IF EXISTS public.klaim_pengingat_ulang_tahun() CASCADE;
DROP TABLE IF EXISTS public.log_pengingat_ulang_tahun CASCADE;
DROP TABLE IF EXISTS public.pengaturan_pengingat CASCADE;
DROP TABLE IF EXISTS public.ulang_tahun CASCADE;
