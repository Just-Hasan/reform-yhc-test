-- ============================================================================
-- Migrasi: Upgrade Follow Up -> To-Do List + Bucket Gambar + Relasi Pekerjaan ke Kalender Kegiatan
-- ============================================================================

-- 1. Tambah kolom To-Do List pada public.follow_up
ALTER TABLE public.follow_up
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'belum_mulai'
    CHECK (status IN ('belum_mulai', 'sedang_berjalan', 'selesai')),
  ADD COLUMN IF NOT EXISTS prioritas TEXT NOT NULL DEFAULT 'perlu_follow_up'
    CHECK (prioritas IN ('high', 'medium', 'low', 'perlu_follow_up')),
  ADD COLUMN IF NOT EXISTS pic_id UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pic_nama TEXT,
  ADD COLUMN IF NOT EXISTS tenggat DATE;

CREATE INDEX IF NOT EXISTS idx_follow_up_status ON public.follow_up(status);
CREATE INDEX IF NOT EXISTS idx_follow_up_prioritas ON public.follow_up(prioritas);
CREATE INDEX IF NOT EXISTS idx_follow_up_tenggat ON public.follow_up(tenggat);
CREATE INDEX IF NOT EXISTS idx_follow_up_pic ON public.follow_up(pic_id);

-- 2. Bucket Storage publik untuk gambar di dalam Editor To-Do List (maks 5MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gambar-todo',
  'gambar-todo',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Gambar todo dapat dibaca publik'
  ) THEN
    CREATE POLICY "Gambar todo dapat dibaca publik"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'gambar-todo');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Pengguna terautentikasi kelola gambar todo sendiri'
  ) THEN
    CREATE POLICY "Pengguna terautentikasi kelola gambar todo sendiri"
      ON storage.objects FOR ALL
      TO authenticated
      USING (
        bucket_id = 'gambar-todo'
        AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
      )
      WITH CHECK (
        bucket_id = 'gambar-todo'
        AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
      );
  END IF;
END $$;

-- 3. Relasi opsional pekerjaan -> kalender kegiatan
ALTER TABLE public.kegiatan
  ADD COLUMN IF NOT EXISTS pekerjaan_id INT REFERENCES public.pekerjaan(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_kegiatan_pekerjaan_id
  ON public.kegiatan(pekerjaan_id)
  WHERE pekerjaan_id IS NOT NULL;
