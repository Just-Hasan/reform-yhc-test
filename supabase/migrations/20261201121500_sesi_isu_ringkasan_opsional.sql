-- Buat kolom ringkasan (inti keluhan) pada tabel sesi_isu bersifat opsional.

DO $$
DECLARE
  nama_constraint TEXT;
BEGIN
  FOR nama_constraint IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conrelid = 'public.sesi_isu'::regclass
      AND c.contype = 'c'
      AND a.attname = 'ringkasan'
  LOOP
    EXECUTE format('ALTER TABLE public.sesi_isu DROP CONSTRAINT %I', nama_constraint);
  END LOOP;
END $$;

ALTER TABLE public.sesi_isu
  ALTER COLUMN ringkasan DROP NOT NULL,
  ADD CONSTRAINT sesi_isu_ringkasan_check
    CHECK (ringkasan IS NULL OR char_length(btrim(ringkasan)) <= 300);

COMMENT ON COLUMN public.sesi_isu.ringkasan IS 'Inti keluhan (opsional), satu kalimat tanpa nama orang lain';
