-- =====================================================
-- Migrasi 028: Perbaikan Push Notification Privasi
-- - Tambah kolom dibuat_otomatis untuk menandai pekerjaan
--   yang dibuat otomatis oleh cron
-- - Update fungsi buat_push_notification_job untuk tidak
--   membuat push untuk pekerjaan privat atau dibuat_otomatis
-- =====================================================

-- 1. Tambah kolom dibuat_otomatis di tabel pekerjaan
ALTER TABLE public.pekerjaan ADD COLUMN IF NOT EXISTS dibuat_otomatis boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.pekerjaan.dibuat_otomatis IS 'True jika pekerjaan dibuat otomatis oleh cron seri';

-- 2. Update fungsi buat_push_notification_job dengan SECURITY DEFINER
-- dan SET search_path = '' sebagai ATRIBUT fungsi
CREATE OR REPLACE FUNCTION public.buat_push_notification_job()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Hanya untuk proyek dan kolaborasi yang:
  -- - Bukan privat
  -- - Bukan dibuat otomatis (supaya cron tidak memicu push)
  IF NEW.jenis IN ('proyek', 'kolaborasi')
     AND NOT NEW.privat
     AND NOT NEW.dibuat_otomatis THEN

    INSERT INTO public.push_notification_jobs (
      pekerjaan_id,
      pembuat_id,
      judul,
      jenis_pekerjaan,
      url,
      status
    ) VALUES (
      NEW.id,
      NEW.pembuat_id,
      NEW.nama,
      NEW.jenis,
      '/pekerjaan/' || NEW.id,
      'pending'
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Grant tidak perlu diubah karena SECURITY DEFINER sudah bypass RLS

-- 3. Verifikasi dengan test (comment out jika tidak perlu dijalankan langsung)
-- BEGIN;
-- -- Test 1: Pekerjaan privat tidak boleh membuat push
-- INSERT INTO public.pekerjaan (jenis, nama, tanggal, privat, pembuat_id, penanggung_jawab_id)
-- VALUES ('proyek', 'Test Privat', CURRENT_DATE, true,
--         (SELECT id FROM public.profil LIMIT 1),
--         (SELECT id FROM public.profil LIMIT 1));
-- -- Cek: push_notification_jobs tidak boleh ada baris baru

-- -- Test 2: Pekerjaan dibuat_otomatis tidak boleh membuat push
-- INSERT INTO public.pekerjaan (jenis, nama, tanggal, privat, dibuat_otomatis, pembuat_id, penanggung_jawab_id)
-- VALUES ('proyek', 'Test Otomatis', CURRENT_DATE, false, true,
--         (SELECT id FROM public.profil LIMIT 1),
--         (SELECT id FROM public.profil LIMIT 1));
-- -- Cek: push_notification_jobs tidak boleh ada baris baru

-- -- Test 3: Pekerjaan normal (publik, bukan dibuat_otomatis) HARUS membuat push
-- INSERT INTO public.pekerjaan (jenis, nama, tanggal, privat, dibuat_otomatis, pembuat_id, penanggung_jawab_id)
-- VALUES ('proyek', 'Test Normal', CURRENT_DATE, false, false,
--         (SELECT id FROM public.profil LIMIT 1),
--         (SELECT id FROM public.profil LIMIT 1));
-- -- Cek: push_notification_jobs harus ada 1 baris baru
-- ROLLBACK;

COMMENT ON FUNCTION public.buat_push_notification_job() IS
  'Trigger: buat push notification job untuk pekerjaan proyek/kolaborasi yang publik dan bukan dibuat_otomatis';
