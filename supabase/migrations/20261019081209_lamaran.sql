-- =====================================================
-- Tabel lamaran untuk lowongan kerja publik
-- =====================================================

-- Tabel lamaran
CREATE TABLE IF NOT EXISTS public.lamaran (
  id BIGSERIAL PRIMARY KEY,
  lowongan_id BIGINT NOT NULL REFERENCES public.lowongan(id) ON DELETE RESTRICT,
  nama TEXT NOT NULL CHECK (char_length(nama) BETWEEN 2 AND 255),
  email TEXT NOT NULL CHECK (char_length(email) <= 255),
  telepon TEXT NOT NULL CHECK (char_length(telepon) BETWEEN 8 AND 20),
  path_cv TEXT NOT NULL,
  persetujuan_data_di TIMESTAMPTZ NOT NULL,
  dilamar_di TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'diterima',
  dikecualikan_metrik BOOLEAN NOT NULL DEFAULT false,
  ip_hash TEXT,
  CONSTRAINT lamaran_unique_email_lowongan UNIQUE(lowongan_id, email)
);

-- Index untuk rate limiting (cek lamaran per IP dalam 1 jam)
CREATE INDEX IF NOT EXISTS idx_lamaran_ip_hash_dilamar
  ON public.lamaran(ip_hash, dilamar_di);

-- Index untuk lookup cepat per lowongan
CREATE INDEX IF NOT EXISTS idx_lamaran_lowongan_id
  ON public.lamaran(lowongan_id);

-- =====================================================
-- Bucket storage untuk CV pelamar
-- =====================================================

-- Buat bucket jika belum ada (RLS nonaktif, server-only access)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('cv-pelamar', 'cv-pelamar', false, 4194304, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- RLS Policy
-- =====================================================

-- RLS diaktifkan tapi TANPA policy
-- Artinya: hanya server dengan secret key yang bisa akses
-- Anon dan authenticated user tidak bisa akses langsung
ALTER TABLE public.lamaran ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- Verifikasi
-- =====================================================

-- Pastikan bucket ada
-- SELECT * FROM storage.buckets WHERE id = 'cv-pelamar';
