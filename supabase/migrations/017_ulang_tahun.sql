-- Migration: Buat tabel ulang_tahun
-- Track tanggal ulang tahun karyawan

CREATE TABLE IF NOT EXISTS ulang_tahun (
  id SERIAL PRIMARY KEY,
  dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  nama_karyawan TEXT NOT NULL,
  jabatan TEXT,
  unit TEXT,
  tanggal_lahir DATE NOT NULL,
  dibuat_oleh UUID REFERENCES profil(id) ON DELETE SET NULL
);

-- Index untuk pencarian dan sorting
CREATE INDEX idx_ulang_tahun_tanggal ON ulang_tahun(tanggal_lahir);
CREATE INDEX idx_ulang_tahun_pembuat ON ulang_tahun(dibuat_oleh);

-- RLS Policies
ALTER TABLE ulang_tahun ENABLE ROW LEVEL SECURITY;

-- Semua user yang login bisa melihat data
CREATE POLICY "Semua user login bisa melihat ulang tahun"
  ON ulang_tahun FOR SELECT
  USING (auth.role() = 'authenticated');

-- Hanya super_admin dan hcm yang bisa menambah data
CREATE POLICY "HCM dan super_admin bisa menambah ulang tahun"
  ON ulang_tahun FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated' AND
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Hanya super_admin dan hcm yang bisa mengedit data
CREATE POLICY "HCM dan super_admin bisa mengubah ulang tahun"
  ON ulang_tahun FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Hanya super_admin dan hcm yang bisa menghapus data
CREATE POLICY "HCM dan super_admin bisa menghapus ulang tahun"
  ON ulang_tahun FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

COMMENT ON TABLE ulang_tahun IS 'Tabel tracking tanggal ulang tahun karyawan';
