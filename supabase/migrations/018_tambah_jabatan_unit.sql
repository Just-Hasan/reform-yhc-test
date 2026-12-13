-- Migration: Tambah kolom jabatan dan unit ke tabel ulang_tahun

ALTER TABLE ulang_tahun ADD COLUMN IF NOT EXISTS jabatan TEXT;
ALTER TABLE ulang_tahun ADD COLUMN IF NOT EXISTS unit TEXT;

COMMENT ON COLUMN ulang_tahun.jabatan IS 'Jabatan karyawan';
COMMENT ON COLUMN ulang_tahun.unit IS 'Unit/divisi karyawan';
