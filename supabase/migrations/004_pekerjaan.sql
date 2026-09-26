-- =====================================================
-- Migrasi 004: Buat Tabel Pekerjaan (tanpa RLS)
-- =====================================================
-- Tabel utama untuk pekerjaan Re:Track

CREATE TABLE pekerjaan (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jenis JENIS_PEKERJAAN NOT NULL,
    nama TEXT NOT NULL,
    keterangan TEXT,
    tanggal DATE NOT NULL,
    privat BOOLEAN NOT NULL DEFAULT FALSE,
    hasil HASIL_PEKERJAAN,
    alasan TEXT,
    tanggal_harapan DATE,
    status_persetujuan STATUS_PERSETUJUAN NOT NULL DEFAULT 'ditulis',
    catatan_persetujuan TEXT,
    pembuat_id UUID NOT NULL REFERENCES profil(id) ON DELETE RESTRICT,
    penanggung_jawab_id UUID NOT NULL REFERENCES profil(id) ON DELETE RESTRICT,
    pihak_kolaborator TEXT,
    lingkup LINGKUP_KOLABORASI,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    diperbarui_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    dihapus_di TIMESTAMPTZ
);

COMMENT ON TABLE pekerjaan IS 'Tabel utama pekerjaan Re:Track';

-- Constraint: alasan dan tanggal_harapan wajib untuk hasil tertunda
ALTER TABLE pekerjaan ADD CONSTRAINT cek_tertunda_wajib_alasan
    CHECK (
        hasil != 'tertunda'
        OR (hasil = 'tertunda' AND alasan IS NOT NULL AND tanggal_harapan IS NOT NULL)
    );

-- Constraint: alasan wajib untuk hasil dibatalkan
ALTER TABLE pekerjaan ADD CONSTRAINT cek_dibatalkan_wajib_alasan
    CHECK (
        hasil != 'dibatalkan'
        OR (hasil = 'dibatalkan' AND alasan IS NOT NULL)
    );

-- Constraint: pihak kolaborator wajib untuk jenis kolaborasi
ALTER TABLE pekerjaan ADD CONSTRAINT cek_kolaborasi_wajib_pihak
    CHECK (
        jenis != 'kolaborasi'
        OR (jenis = 'kolaborasi' AND pihak_kolaborator IS NOT NULL AND lingkup IS NOT NULL)
    );

-- Index untuk performa
CREATE INDEX idx_pekerjaan_pembuat ON pekerjaan(pembuat_id) WHERE dihapus_di IS NULL;
CREATE INDEX idx_pekerjaan_penanggung_jawab ON pekerjaan(penanggung_jawab_id) WHERE dihapus_di IS NULL;
CREATE INDEX idx_pekerjaan_privat ON pekerjaan(privat) WHERE dihapus_di IS NULL;
CREATE INDEX idx_pekerjaan_jenis ON pekerjaan(jenis) WHERE dihapus_di IS NULL;
CREATE INDEX idx_pekerjaan_status ON pekerjaan(status_persetujuan) WHERE dihapus_di IS NULL;
CREATE INDEX idx_pekerjaan_tanggal ON pekerjaan(tanggal DESC) WHERE dihapus_di IS NULL;

-- Trigger untuk update diperbarui_di
CREATE TRIGGER trigger_pekerjaan_update
    BEFORE UPDATE ON pekerjaan
    FOR EACH ROW
    EXECUTE FUNCTION update_diperbarui_di();
