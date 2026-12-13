-- =====================================================
-- Migration: Ubah kolom deskripsi dan persyaratan jadi TEXT
-- =====================================================

-- 1. Drop constraint lama yang memakai jsonb_strip_nulls
ALTER TABLE public.lowongan
  DROP CONSTRAINT IF EXISTS cek_deskripsi_json_size,
  DROP CONSTRAINT IF EXISTS cek_persyaratan_json_size;

-- 2. Ubah tipe kolom
ALTER TABLE public.lowongan
  ALTER COLUMN deskripsi_json TYPE TEXT
    USING CASE WHEN jsonb_typeof(deskripsi_json) = 'string'
               THEN deskripsi_json #>> '{}'
               ELSE deskripsi_json::text END,
  ALTER COLUMN persyaratan_json TYPE TEXT
    USING CASE WHEN jsonb_typeof(persyaratan_json) = 'string'
               THEN persyaratan_json #>> '{}'
               ELSE persyaratan_json::text END;

-- 3. Buat ulang constraint ukuran untuk tipe text
ALTER TABLE public.lowongan
  ADD CONSTRAINT cek_deskripsi_json_size
    CHECK (deskripsi_json IS NULL OR length(deskripsi_json) <= 204800),
  ADD CONSTRAINT cek_persyaratan_json_size
    CHECK (persyaratan_json IS NULL OR length(persyaratan_json) <= 204800);

-- 4. Comment kolom
COMMENT ON COLUMN public.lowongan.deskripsi_json IS 'Konten deskripsi lowongan dalam format teks biasa';
COMMENT ON COLUMN public.lowongan.persyaratan_json IS 'Konten persyaratan dalam format teks biasa';