-- ============================================================================
-- Migrasi Fase 2 & 3: Rekrutmen Lengkap
-- 1. Tabel master `tahap_rekrutmen` (10 status HRMS -> 5 parent portal publik)
-- 2. Konfigurasi `tahapan_aktif` per lowongan
-- 3. Cover Letter (teks/file), Dokumen Tambahan multi-file, Tes Tertulis Online
--    (sub-status + upload ulang), Status Sebelum Ditolak, & CV Matching (unpdf/OCR)
-- ============================================================================

-- 1. Tabel master tahapan rekrutmen (Parent-Child)
CREATE TABLE IF NOT EXISTS public.tahap_rekrutmen (
  kode TEXT PRIMARY KEY,
  nama_internal TEXT NOT NULL,
  parent_kode TEXT NOT NULL,
  parent_label TEXT NOT NULL,
  urutan INT NOT NULL,
  visibilitas TEXT NOT NULL DEFAULT 'internal' CHECK (visibilitas IN ('internal', 'publik')),
  opsional_per_lowongan BOOLEAN NOT NULL DEFAULT false,
  aktif BOOLEAN NOT NULL DEFAULT true
);

INSERT INTO public.tahap_rekrutmen
  (kode, nama_internal, parent_kode, parent_label, urutan, visibilitas, opsional_per_lowongan, aktif)
VALUES
  ('baru',                'Apply',                  'lamaran_terkirim',  'Lamaran Terkirim',  1,  'publik',   false, true),
  ('ditinjau',            'Ditinjau',               'seleksi_berkas',    'Seleksi Berkas',    2,  'publik',   false, true),
  ('tes_tertulis',        'Tes Tertulis',           'tes_dan_wawancara', 'Tes & Wawancara',   3,  'internal', true,  true),
  ('wawancara_1',         'Wawancara Tahap 1',      'tes_dan_wawancara', 'Tes & Wawancara',   4,  'internal', false, true),
  ('wawancara_2',         'Wawancara Tahap 2',      'tes_dan_wawancara', 'Tes & Wawancara',   5,  'internal', true,  true),
  ('psikotest',           'Psikotest',              'tes_dan_wawancara', 'Tes & Wawancara',   6,  'internal', true,  true),
  ('wawancara_manajemen', 'Wawancara Manajemen',    'tes_dan_wawancara', 'Tes & Wawancara',   7,  'internal', true,  true),
  ('ditawarkan',          'Offering',               'penawaran_kerja',   'Penawaran Kerja',   8,  'publik',   false, true),
  ('diterima',            'Diterima',               'selesai',           'Selesai',           9,  'publik',   false, true),
  ('ditolak',             'Ditolak',                'selesai',           'Selesai',           10, 'publik',   false, true)
ON CONFLICT (kode) DO UPDATE
SET
  nama_internal = EXCLUDED.nama_internal,
  parent_kode = EXCLUDED.parent_kode,
  parent_label = EXCLUDED.parent_label,
  urutan = EXCLUDED.urutan,
  visibilitas = EXCLUDED.visibilitas,
  opsional_per_lowongan = EXCLUDED.opsional_per_lowongan,
  aktif = EXCLUDED.aktif;

ALTER TABLE public.tahap_rekrutmen ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'tahap_rekrutmen'
      AND policyname = 'Master tahap rekrutmen dapat dibaca'
  ) THEN
    CREATE POLICY "Master tahap rekrutmen dapat dibaca"
      ON public.tahap_rekrutmen
      FOR SELECT
      USING (true);
  END IF;
END $$;

-- 2. Tahapan dinamis per posisi pada tabel lowongan
ALTER TABLE public.lowongan
  ADD COLUMN IF NOT EXISTS tahapan_aktif TEXT[] NOT NULL DEFAULT ARRAY[
    'baru',
    'ditinjau',
    'tes_tertulis',
    'wawancara_1',
    'wawancara_2',
    'psikotest',
    'wawancara_manajemen',
    'ditawarkan',
    'diterima',
    'ditolak'
  ];

COMMENT ON COLUMN public.lowongan.tahapan_aktif IS
  'Daftar kode tahap rekrutmen yang aktif untuk lowongan ini (memungkinkan menonaktifkan tes_tertulis/psikotest/dll per posisi)';

-- 3. Tambah kolom Cover Letter, Dokumen Tambahan, Tes Online, Penolakan Kontekstual, & CV Matching
ALTER TABLE public.lamaran
  ADD COLUMN IF NOT EXISTS cover_letter_teks TEXT,
  ADD COLUMN IF NOT EXISTS path_cover_letter TEXT,
  ADD COLUMN IF NOT EXISTS dokumen_tambahan_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS mode_tes_tertulis TEXT
    CHECK (mode_tes_tertulis IS NULL OR mode_tes_tertulis IN ('online', 'offline')),
  ADD COLUMN IF NOT EXISTS sub_status_tes TEXT
    CHECK (sub_status_tes IS NULL OR sub_status_tes IN ('menunggu_upload', 'sedang_direview', 'lolos_wawancara')),
  ADD COLUMN IF NOT EXISTS instruksi_tes TEXT,
  ADD COLUMN IF NOT EXISTS path_hasil_tes TEXT,
  ADD COLUMN IF NOT EXISTS nama_hasil_tes TEXT,
  ADD COLUMN IF NOT EXISTS hasil_tes_diunggah_di TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS status_sebelum_ditolak TEXT,
  ADD COLUMN IF NOT EXISTS teks_cv TEXT,
  ADD COLUMN IF NOT EXISTS status_ekstrak_cv TEXT NOT NULL DEFAULT 'belum'
    CHECK (status_ekstrak_cv IN ('belum', 'teks', 'scan_non_ats', 'ocr', 'gagal')),
  ADD COLUMN IF NOT EXISTS skor_kecocokan NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS kata_kunci_cocok_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Selaraskan status lama 'wawancara' menjadi 'wawancara_1' agar konsisten dengan 10 tahap
UPDATE public.lamaran
SET status = 'wawancara_1'
WHERE status = 'wawancara';

UPDATE public.riwayat_status_lamaran
SET status_ke = 'wawancara_1'
WHERE status_ke = 'wawancara';

UPDATE public.riwayat_status_lamaran
SET status_dari = 'wawancara_1'
WHERE status_dari = 'wawancara';

-- Pastikan default status selalu 'baru'
ALTER TABLE public.lamaran
  ALTER COLUMN status SET DEFAULT 'baru';

CREATE INDEX IF NOT EXISTS idx_lamaran_skor_kecocokan
  ON public.lamaran (lowongan_id, skor_kecocokan DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_lamaran_status_lowongan
  ON public.lamaran (lowongan_id, status);

-- 4. Perluas tipe MIME bucket privat `cv-pelamar` untuk mendukung dokumen tambahan & hasil tes online
UPDATE storage.buckets
SET
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
WHERE id = 'cv-pelamar';
