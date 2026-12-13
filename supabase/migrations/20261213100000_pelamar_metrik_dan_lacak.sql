-- =====================================================
-- Migrasi: Metrik Time to Hire / Time to Fill & Pelacakan Kandidat
-- =====================================================
-- 1. Tambah kolom `kode_lacak`, `diperbarui_di`, dan `diterima_di` pada tabel `lamaran`.
-- 2. Tambah tabel `riwayat_status_lamaran` untuk mencatat setiap perpindahan status
--    (dipakai untuk metrik per tahap & timeline halaman publik /karir/lacak).

ALTER TABLE public.lamaran
  ADD COLUMN IF NOT EXISTS kode_lacak TEXT,
  ADD COLUMN IF NOT EXISTS diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS diterima_di TIMESTAMPTZ;

-- Backfill kode_lacak unik untuk lamaran lama yang belum memilikinya
UPDATE public.lamaran
SET kode_lacak = 'YHC-' || upper(substr(md5(id::text || '-' || email || '-' || dilamar_di::text), 1, 4))
                 || '-' || upper(substr(md5(dilamar_di::text || '-' || id::text), 5, 4))
WHERE kode_lacak IS NULL;

-- Backfill diterima_di untuk lamaran lama yang sudah berstatus diterima
UPDATE public.lamaran
SET diterima_di = COALESCE(diperbarui_di, dilamar_di)
WHERE status = 'diterima' AND diterima_di IS NULL;

-- Constraint unik untuk kode_lacak
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'lamaran_kode_lacak_key'
      AND conrelid = 'public.lamaran'::regclass
  ) THEN
    ALTER TABLE public.lamaran
      ADD CONSTRAINT lamaran_kode_lacak_key UNIQUE (kode_lacak);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_lamaran_kode_lacak
  ON public.lamaran(kode_lacak);

-- Tabel riwayat perpindahan status lamaran
CREATE TABLE IF NOT EXISTS public.riwayat_status_lamaran (
  id BIGSERIAL PRIMARY KEY,
  lamaran_id BIGINT NOT NULL REFERENCES public.lamaran(id) ON DELETE CASCADE,
  status_dari TEXT,
  status_ke TEXT NOT NULL,
  catatan TEXT CHECK (catatan IS NULL OR char_length(catatan) <= 500),
  diubah_oleh UUID REFERENCES public.profil(id) ON DELETE SET NULL,
  diubah_di TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_riwayat_status_lamaran_id
  ON public.riwayat_status_lamaran(lamaran_id, diubah_di);

-- RLS aktif tanpa policy: hanya dapat diakses server lewat service key
ALTER TABLE public.riwayat_status_lamaran ENABLE ROW LEVEL SECURITY;

-- Backfill entri awal riwayat bagi lamaran eksisting yang belum memiliki riwayat
INSERT INTO public.riwayat_status_lamaran (lamaran_id, status_dari, status_ke, diubah_di)
SELECT l.id, NULL, l.status, l.dilamar_di
FROM public.lamaran l
WHERE NOT EXISTS (
  SELECT 1 FROM public.riwayat_status_lamaran r WHERE r.lamaran_id = l.id
);

COMMENT ON COLUMN public.lamaran.kode_lacak IS 'Kode unik non-tebak untuk halaman pelacakan status publik (/karir/lacak)';
COMMENT ON COLUMN public.lamaran.diterima_di IS 'Waktu kandidat berstatus diterima (acuan Time to Hire & Time to Fill)';
COMMENT ON TABLE public.riwayat_status_lamaran IS 'Riwayat perpindahan status proses rekrutmen pelamar';
