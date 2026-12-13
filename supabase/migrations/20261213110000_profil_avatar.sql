-- =====================================================
-- Migrasi: Foto Profil (avatar_url + bucket avatar-profil)
-- =====================================================

ALTER TABLE public.profil
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

COMMENT ON COLUMN public.profil.avatar_url IS 'URL publik foto profil pengguna di bucket avatar-profil';

-- Bucket storage publik untuk foto profil (maks. 2MB, gambar JPG/PNG/WebP)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatar-profil',
  'avatar-profil',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Policy baca publik & kelola milik sendiri
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Avatar profil dapat dibaca publik'
  ) THEN
    CREATE POLICY "Avatar profil dapat dibaca publik"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'avatar-profil');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Pengguna kelola avatar sendiri'
  ) THEN
    CREATE POLICY "Pengguna kelola avatar sendiri"
      ON storage.objects FOR ALL
      TO authenticated
      USING (
        bucket_id = 'avatar-profil'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
      WITH CHECK (
        bucket_id = 'avatar-profil'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;
