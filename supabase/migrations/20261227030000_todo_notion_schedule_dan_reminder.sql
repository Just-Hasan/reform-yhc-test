-- Migrasi: Redesign To-Do List ala Notion (Schedule + Date Range + Time + Remind + Auto-Sync Kalender Kegiatan)
-- 1. Tambah kolom jadwal & pengingat ke `public.follow_up`
-- 2. Tambah relasi `follow_up_id` ke `public.kegiatan` agar To-Do bertanggal otomatis muncul di Kalender Kegiatan
--    dan terhapus otomatis saat To-Do dihapus (ON DELETE CASCADE).

ALTER TABLE public.follow_up
  ADD COLUMN IF NOT EXISTS tanggal_mulai DATE,
  ADD COLUMN IF NOT EXISTS tanggal_akhir DATE,
  ADD COLUMN IF NOT EXISTS sertakan_waktu BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS waktu_mulai TEXT,
  ADD COLUMN IF NOT EXISTS opsi_reminder TEXT NOT NULL DEFAULT 'none'
    CHECK (opsi_reminder IN ('none', 'on_day', '1_day_before', '2_days_before', '1_week_before')),
  ADD COLUMN IF NOT EXISTS remind_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_terkirim_pada TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_follow_up_remind_at
  ON public.follow_up (remind_at)
  WHERE remind_at IS NOT NULL
    AND reminder_terkirim_pada IS NULL
    AND status <> 'selesai';

CREATE INDEX IF NOT EXISTS idx_follow_up_tanggal_mulai
  ON public.follow_up (tanggal_mulai)
  WHERE tanggal_mulai IS NOT NULL;

ALTER TABLE public.kegiatan
  ADD COLUMN IF NOT EXISTS follow_up_id UUID REFERENCES public.follow_up(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_kegiatan_follow_up_id
  ON public.kegiatan (follow_up_id)
  WHERE follow_up_id IS NOT NULL;
