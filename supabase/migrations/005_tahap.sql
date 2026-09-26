-- =====================================================
-- Migrasi 005: Buat Tabel Tahap (tanpa RLS)
-- =====================================================

CREATE TABLE tahap (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pekerjaan_id BIGINT NOT NULL REFERENCES pekerjaan(id) ON DELETE CASCADE,
    nama TEXT NOT NULL,
    status STATUS_TAHAP NOT NULL DEFAULT 'belum_mulai',
    tanggal DATE,
    urutan SMALLINT NOT NULL DEFAULT 0,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE tahap IS 'Tahap pekerjaan untuk proyek dan kolaborasi';

-- Index untuk performa
CREATE INDEX idx_tahap_pekerjaan ON tahap(pekerjaan_id);
CREATE INDEX idx_tahap_urutan ON tahap(pekerjaan_id, urutan);
