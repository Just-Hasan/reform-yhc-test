-- ============================================================================
-- Migrasi: Prioritas Kandidat, Index Search Cepat, & Notifikasi Real-Time
-- ============================================================================
-- 1. Tambah kolom `prioritas` pada `public.lamaran` + RLS khusus super_admin/hcm
-- 2. Tambah index GIN pg_trgm & composite index untuk pencarian & paginasi cepat
-- 3. Buat tabel `public.notifikasi` terpisah dengan dedupe_key unik, RLS ketat,
--    dan publikasi Supabase Realtime untuk lonceng in-app + sinkronisasi antar-tab
-- ============================================================================

-- 1. Prioritas kandidat pada tabel lamaran
ALTER TABLE public.lamaran
  ADD COLUMN IF NOT EXISTS prioritas TEXT NOT NULL DEFAULT 'normal'
    CHECK (prioritas IN ('tinggi', 'normal', 'rendah'));

COMMENT ON COLUMN public.lamaran.prioritas IS
  'Prioritas kandidat oleh tim rekruter (tinggi, normal, rendah)';

-- RLS eksplisit pada public.lamaran: hanya super_admin dan hcm yang boleh membaca/memperbarui
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'lamaran'
      AND policyname = 'Rekruter dapat melihat lamaran'
  ) THEN
    CREATE POLICY "Rekruter dapat melihat lamaran"
      ON public.lamaran
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profil p
          WHERE p.id = (SELECT auth.uid())
            AND p.peran IN ('super_admin', 'hcm')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'lamaran'
      AND policyname = 'Rekruter dapat memperbarui lamaran'
  ) THEN
    CREATE POLICY "Rekruter dapat memperbarui lamaran"
      ON public.lamaran
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profil p
          WHERE p.id = (SELECT auth.uid())
            AND p.peran IN ('super_admin', 'hcm')
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profil p
          WHERE p.id = (SELECT auth.uid())
            AND p.peran IN ('super_admin', 'hcm')
        )
      );
  END IF;
END $$;

-- 2. Index pencarian cepat (GIN pg_trgm + composite index untuk filter & paginasi)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_lamaran_nama_trgm
  ON public.lamaran USING gin (nama gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_lamaran_email_trgm
  ON public.lamaran USING gin (email gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_lamaran_telepon_trgm
  ON public.lamaran USING gin (telepon gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_lamaran_filter_urut
  ON public.lamaran (dilamar_di DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_lamaran_prioritas_status
  ON public.lamaran (prioritas, status, dilamar_di DESC);

-- 3. Tabel notifikasi in-app terpisah (sumber kebenaran badge lonceng & dedupe)
CREATE TABLE IF NOT EXISTS public.notifikasi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  penerima_id UUID NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  dedupe_key TEXT NOT NULL,
  tipe TEXT NOT NULL CHECK (tipe IN ('lamaran_baru', 'status_lamaran', 'sistem')),
  judul TEXT NOT NULL CHECK (char_length(judul) BETWEEN 1 AND 200),
  pesan TEXT NOT NULL CHECK (char_length(pesan) BETWEEN 1 AND 500),
  tautan TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  dibaca_pada TIMESTAMPTZ,
  dibuat_di TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notifikasi_penerima_dedupe_unik UNIQUE (penerima_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS idx_notifikasi_penerima_terbaru
  ON public.notifikasi (penerima_id, dibuat_di DESC);

CREATE INDEX IF NOT EXISTS idx_notifikasi_belum_dibaca
  ON public.notifikasi (penerima_id)
  WHERE dibaca_pada IS NULL;

-- RLS ketat: pengguna hanya bisa melihat & menandai dibaca notifikasinya sendiri.
-- INSERT/DELETE hanya lewat server (service_role) agar tidak bisa dipalsukan dari klien.
ALTER TABLE public.notifikasi ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifikasi'
      AND policyname = 'Pengguna melihat notifikasi sendiri'
  ) THEN
    CREATE POLICY "Pengguna melihat notifikasi sendiri"
      ON public.notifikasi
      FOR SELECT
      TO authenticated
      USING (penerima_id = (SELECT auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifikasi'
      AND policyname = 'Pengguna menandai notifikasi sendiri dibaca'
  ) THEN
    CREATE POLICY "Pengguna menandai notifikasi sendiri dibaca"
      ON public.notifikasi
      FOR UPDATE
      TO authenticated
      USING (penerima_id = (SELECT auth.uid()))
      WITH CHECK (penerima_id = (SELECT auth.uid()));
  END IF;
END $$;

-- Aktifkan REPLICA IDENTITY FULL & masukkan ke publikasi Supabase Realtime
ALTER TABLE public.notifikasi REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'notifikasi'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifikasi;
  END IF;
END $$;

COMMENT ON TABLE public.notifikasi IS
  'Notifikasi in-app per pengguna dengan dedupe_key unik dan dukungan Supabase Realtime';
