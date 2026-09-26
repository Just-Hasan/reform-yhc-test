-- =====================================================
-- Migrasi 010: Tambah tanggal_selesai dan Update view_persentase
-- =====================================================

-- Tambah kolom tanggal_selesai
ALTER TABLE pekerjaan
ADD COLUMN IF NOT EXISTS tanggal_selesai DATE;

-- Update view_persentase_pekerjaan untuk menghitung persentase
DROP VIEW IF EXISTS view_persentase_pekerjaan;

CREATE OR REPLACE VIEW view_persentase_pekerjaan AS
SELECT
    p.id AS pekerjaan_id,
    p.nama AS pekerjaan_nama,
    p.jenis,
    p.privat,
    p.pembuat_id,
    p.status_persetujuan,
    p.hasil,
    p.tanggal AS tanggal_mulai,
    p.tanggal_selesai,
    -- Hitung total tahap (exclude yang dibatalkan)
    COALESCE(
        (
            SELECT COUNT(*)::NUMERIC
            FROM tahap t
            WHERE t.pekerjaan_id = p.id
            AND t.status != 'dibatalkan'
        ),
        0
    ) AS total_tahap,
    -- Hitung tahap yang selesai
    COALESCE(
        (
            SELECT COUNT(*)::NUMERIC
            FROM tahap t
            WHERE t.pekerjaan_id = p.id
            AND t.status = 'selesai'
        ),
        0
    ) AS tahap_selesai,
    -- Hitung persentase
    CASE
        WHEN COALESCE(
            (
                SELECT COUNT(*)::NUMERIC
                FROM tahap t
                WHERE t.pekerjaan_id = p.id
                AND t.status != 'dibatalkan'
            ),
            0
        ) > 0
        THEN ROUND(
            (
                COALESCE(
                    (
                        SELECT COUNT(*)::NUMERIC
                        FROM tahap t
                        WHERE t.pekerjaan_id = p.id
                        AND t.status = 'selesai'
                    ),
                    0
                )::NUMERIC /
                COALESCE(
                    (
                        SELECT COUNT(*)::NUMERIC
                        FROM tahap t
                        WHERE t.pekerjaan_id = p.id
                        AND t.status != 'dibatalkan'
                    ),
                    1
                )::NUMERIC
            ) * 100,
            0
        )
        ELSE NULL
    END AS persentase
FROM pekerjaan p
WHERE p.dihapus_di IS NULL;
