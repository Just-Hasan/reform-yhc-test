-- =====================================================
-- Migrasi 007: Buat View Persentase
-- =====================================================
-- View untuk menghitung persentase penyelesaian otomatis
-- Menggunakan security_invoker untuk menghormati RLS pengguna

CREATE OR REPLACE VIEW view_persentase_pekerjaan WITH (security_invoker = true) AS
SELECT
    p.id AS pekerjaan_id,
    p.jenis,
    p.status_persetujuan,
    p.hasil,
    p.nama AS pekerjaan_nama,
    p.privat,
    p.pembuat_id,
    CASE
        WHEN p.jenis = 'harian' THEN
            CASE
                WHEN p.hasil = 'selesai' AND p.status_persetujuan = 'disetujui' THEN 100
                ELSE 0
            END
        WHEN p.jenis IN ('proyek', 'kolaborasi') THEN
            CASE
                WHEN t.total_tahap_non_batal > 0 THEN
                    ROUND(
                        (t.tahap_selesai::NUMERIC / t.total_tahap_non_batal) * 100
                    )::INTEGER
                ELSE 0
            END
        ELSE 0
    END AS persentase,
    COALESCE(t.tahap_selesai, 0) AS tahap_selesai,
    COALESCE(t.total_tahap_non_batal, 0) AS total_tahap
FROM pekerjaan p
LEFT JOIN (
    SELECT
        pekerjaan_id,
        COUNT(*) FILTER (WHERE status != 'dibatalkan') AS total_tahap_non_batal,
        COUNT(*) FILTER (WHERE status = 'selesai') AS tahap_selesai
    FROM tahap
    GROUP BY pekerjaan_id
) t ON p.id = t.pekerjaan_id
WHERE p.dihapus_di IS NULL;

COMMENT ON VIEW view_persentase_pekerjaan IS 'View untuk menghitung persentase penyelesaian pekerjaan';
