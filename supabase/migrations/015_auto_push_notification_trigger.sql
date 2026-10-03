-- =====================================================
-- Migrasi 015: Trigger Auto-Insert Push Notification Job
-- Trigger ini akan auto-insert job ke push_notification_jobs
-- saat pekerjaan baru (proyek/kolaborasi) dibuat
-- =====================================================

-- Fungsi trigger untuk auto-insert push notification job
CREATE OR REPLACE FUNCTION buat_push_notification_job()
RETURNS TRIGGER AS $$
BEGIN
  -- Hanya untuk proyek dan kolaborasi
  IF NEW.jenis IN ('proyek', 'kolaborasi') THEN
    INSERT INTO push_notification_jobs (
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger lama jika ada
DROP TRIGGER IF EXISTS trigger_push_notification_pekerjaan_baru ON pekerjaan;

-- Trigger: jalan setelah INSERT pekerjaan
CREATE TRIGGER trigger_push_notification_pekerjaan_baru
    AFTER INSERT ON pekerjaan
    FOR EACH ROW
    EXECUTE FUNCTION buat_push_notification_job();
