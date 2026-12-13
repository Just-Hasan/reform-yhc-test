-- Migration: Tambah dukungan kegiatan berulang untuk tabel kegiatan

-- 1. Buat enum frekuensi_ulang
CREATE TYPE frekuensi_ulang AS ENUM ('harian', 'mingguan', 'bulanan', 'tahunan');

-- 2. Tambah kolom baru
ALTER TABLE kegiatan
  ADD COLUMN IF NOT EXISTS berulang BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS frekuensi frekuensi_ulang,
  ADD COLUMN IF NOT EXISTS interval_ulang INT,
  ADD COLUMN IF NOT EXISTS hari_minggu TEXT[],
  ADD COLUMN IF NOT EXISTS berakhir_pada DATE,
  ADD COLUMN IF NOT EXISTS jumlah_kejadian INT,
  ADD COLUMN IF NOT EXISTS pengecualian DATE[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS induk_id INT REFERENCES kegiatan(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS tanggal_asli DATE;

-- 3. Index baru
CREATE INDEX IF NOT EXISTS idx_kegiatan_induk ON kegiatan(induk_id);
CREATE INDEX IF NOT EXISTS idx_kegiatan_berulang ON kegiatan(berulang) WHERE berulang = TRUE;

-- 4. Perbaiki fungsi trigger (tambah SET search_path = '')
CREATE OR REPLACE FUNCTION update_diperbarui_di()
RETURNS TRIGGER AS $$
BEGIN
  SET search_path = '';
  NEW.diperbarui_di = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Hapus policy lama dan buat baru dengan perbaikan
DROP POLICY IF EXISTS "Semua user login bisa melihat kegiatan" ON kegiatan;
DROP POLICY IF EXISTS "HCM dan super_admin bisa menambah kegiatan" ON kegiatan;
DROP POLICY IF EXISTS "HCM dan super_admin bisa mengubah kegiatan" ON kegiatan;
DROP POLICY IF EXISTS "HCM dan super_admin bisa menghapus kegiatan" ON kegiatan;

-- Policy SELECT: semua user login bisa melihat
CREATE POLICY "Semua user login bisa melihat kegiatan"
  ON kegiatan FOR SELECT
  TO authenticated
  USING (true);

-- Policy INSERT: hanya HCM dan super_admin
CREATE POLICY "HCM dan super_admin bisa menambah kegiatan"
  ON kegiatan FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = (SELECT auth.uid())
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Policy UPDATE: hanya HCM dan super_admin
CREATE POLICY "HCM dan super_admin bisa mengubah kegiatan"
  ON kegiatan FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = (SELECT auth.uid())
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- Policy DELETE: hanya HCM dan super_admin
CREATE POLICY "HCM dan super_admin bisa menghapus kegiatan"
  ON kegiatan FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profil
      WHERE profil.id = (SELECT auth.uid())
      AND profil.peran IN ('super_admin', 'hcm')
    )
  );

-- 6. Tambah constraint validasi
ALTER TABLE kegiatan
  ADD CONSTRAINT kegiatan_jam_valid CHECK (jam_selesai > jam_mulai),
  ADD CONSTRAINT kegiatan_ulang_valid CHECK (
    (berulang = FALSE AND frekuensi IS NULL AND interval_ulang IS NULL)
    OR (berulang = TRUE AND frekuensi IS NOT NULL AND interval_ulang >= 1)),
  ADD CONSTRAINT kegiatan_akhir_valid CHECK (berakhir_pada IS NULL OR jumlah_kejadian IS NULL),
  ADD CONSTRAINT kegiatan_override_valid CHECK (
    (induk_id IS NULL AND tanggal_asli IS NULL)
    OR (induk_id IS NOT NULL AND tanggal_asli IS NOT NULL AND berulang = FALSE));

-- 7. Periksa RLS profil (untuk policy EXISTS bekerja)
-- Policy select di profil sudah mengizinkan authenticated users
-- Query EXISTS di policy kegiatan memerlukan profil dapat dibaca

COMMENT ON TABLE kegiatan IS 'Tabel event dan kegiatan Human Capital dengan dukungan pengulangan';
COMMENT ON COLUMN kegiatan.berulang IS 'Apakah kegiatan ini berulang';
COMMENT ON COLUMN kegiatan.frekuensi IS 'Frekuensi pengulangan: harian, mingguan, bulanan, tahunan';
COMMENT ON COLUMN kegiatan.interval_ulang IS 'Interval pengulangan (setiap N hari/minggu/bulan/tahun)';
COMMENT ON COLUMN kegiatan.hari_minggu IS 'Hari dalam minggu untuk pengulangan mingguan [mo, tu, we, th, fr, sa, su]';
COMMENT ON COLUMN kegiatan.berakhir_pada IS 'Tanggal akhir pengulangan';
COMMENT ON COLUMN kegiatan.jumlah_kejadian IS 'Jumlah kejadian maksimal';
COMMENT ON COLUMN kegiatan.pengecualian IS 'Daftar tanggal yang dikecualikan dari pengulangan';
COMMENT ON COLUMN kegiatan.induk_id IS 'Referensi ke induk (untuk override satu kejadian)';
COMMENT ON COLUMN kegiatan.tanggal_asli IS 'Tanggal asli sebelum dipindahkan (untuk override)';
