-- =====================================================
-- Migrasi 006: Buat Tabel Relasi (tanpa RLS)
-- =====================================================

-- Kolaborator pekerjaan
CREATE TABLE pekerjaan_kolaborator (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pekerjaan_id BIGINT NOT NULL REFERENCES pekerjaan(id) ON DELETE CASCADE,
    profil_id UUID NOT NULL REFERENCES profil(id) ON DELETE CASCADE,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(pekerjaan_id, profil_id)
);

-- Kategori pekerjaan
CREATE TABLE pekerjaan_kategori (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pekerjaan_id BIGINT NOT NULL REFERENCES pekerjaan(id) ON DELETE CASCADE,
    kategori_id BIGINT NOT NULL REFERENCES kategori(id) ON DELETE CASCADE,
    dibuat_di TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(pekerjaan_id, kategori_id)
);

-- Index untuk performa
CREATE INDEX idx_pk_pekerjaan ON pekerjaan_kolaborator(pekerjaan_id);
CREATE INDEX idx_pk_profil ON pekerjaan_kolaborator(profil_id);
CREATE INDEX idx_pkategori_pekerjaan ON pekerjaan_kategori(pekerjaan_id);
CREATE INDEX idx_pkategori_kategori ON pekerjaan_kategori(kategori_id);
