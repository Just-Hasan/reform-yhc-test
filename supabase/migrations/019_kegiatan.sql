-- Migration: Buat tabel kegiatan
-- Event dan kegiatan HC

CREATE TYPE jenis_kegiatan AS ENUM ('offline', 'online');

CREATE TABLE IF NOT EXISTS kegiatan (
  id SERIAL PRIMARY KEY,
  dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  nama TEXT NOT NULL,
  deskripsi TEXT,
  tanggal DATE NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  jenis jenis_kegiatan NOT NULL DEFAULT 'offline',
  lokasi TEXT,
  link_online TEXT,
  dibuat_oleh UUID REFERENCES profil(id) ON DELETE SET NULL
);

-- Index untuk pencarian dan sorting
CREATE INDEX idx_kegiatan_tanggal ON kegiatan(tanggal);
CREATE INDEX idx_kegiatan_jenis ON kegiatan(jenis);

-- Auto-update diperbarui_di
CREATE OR REPLACE FUNCTION update_diperbarui_di()
RETURNS TRIGGER AS $$
BEGIN
  NEW.diperbarui_di = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER kegiatan_diperbarui_di
  BEFORE UPDATE ON kegiatan
  FOR EACH ROW
  EXECUTE FUNCTION update_diperbarui_di();

-- RLS Policies
ALTER TABLE kegiatan ENABLE ROW LEVEL SECURITY;

-- Semua user yang login bisa melihat data
CREATE POLICY "Semua user login bisa melihat kegiatan"
  ON kegiatan FOR SELECT
  USING (auth.role() = 'authenticated');

-- Hanya super_admin dan hcm yang bisa menambah data
CREATE POLICY "HCM dan super_admin bisa menambah kegiatan"
  ON kegiatan FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated' AND
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Hanya super_admin dan hcm yang bisa mengedit data
CREATE POLICY "HCM dan super_admin bisa mengubah kegiatan"
  ON kegiatan FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Hanya super_admin dan hcm yang bisa menghapus data
CREATE POLICY "HCM dan super_admin bisa menghapus kegiatan"
  ON kegiatan FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = auth.uid()
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

COMMENT ON TABLE kegiatan IS 'Tabel event dan kegiatan Human Capital';
COMMENT ON COLUMN kegiatan.jenis IS 'Jenis kegiatan: offline atau online';
COMMENT ON COLUMN kegiatan.lokasi IS 'Tempat kegiatan offline';
COMMENT ON COLUMN kegiatan.link_online IS 'Link pertemuan online (opsional)';
