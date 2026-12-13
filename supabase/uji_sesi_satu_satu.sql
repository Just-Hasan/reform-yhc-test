-- =====================================================
-- Skrip Uji SQL: Modul Sesi Satu-Satu
--
-- Jalankan di SQL Editor Supabase (role postgres) atau di psql.
-- Skrip ini TIDAK mengubah data produksi: seluruh data uji dibuat
-- lalu dihapus kembali di akhir skrip.
--
-- Cara memakai:
--   1. Ganti UUID di bagian "Data uji" dengan UUID milik super_admin,
--      hcm A, hcm B, dan karyawan yang Anda pakai.
--   2. Jalankan seluruh skrip.
--   3. Periksa hasil: setiap pengujian sudah diberi label.
-- =====================================================

\set ON_ERROR_STOP off

-- Ganti nilai ini sesuai UUID pengguna uji Anda
\set uuid_superadmin  '11111111-1111-1111-1111-111111111111'
\set uuid_hcm_a       '22222222-2222-2222-2222-222222222222'
\set uuid_hcm_b       '33333333-3333-3333-3333-333333333333'
\set uuid_karyawan    '44444444-4444-4444-4444-444444444444'

-- =====================================================
-- 0. Persiapan
-- =====================================================

-- auth.uid() membaca klaim JWT pada sesi ini.
-- Di SQL Editor Supabase, auth.uid() sudah tersedia; blok di bawah
-- hanya diperlukan bila Anda menjalankan skrip di psql langsung.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'auth' AND p.proname = 'uid'
    ) THEN
        EXECUTE $q$
            CREATE SCHEMA IF NOT EXISTS auth;
            CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
                SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
            $$ LANGUAGE sql;
        $q$;
    END IF;
END;
$$;

-- Pastikan data uji sudah ada (dilewati bila belum)
INSERT INTO public.profil (id, nama, peran) VALUES
    (:'uuid_superadmin', 'Uji Super Admin', 'super_admin'),
    (:'uuid_hcm_a',      'Uji HCM A',        'hcm'),
    (:'uuid_hcm_b',      'Uji HCM B',        'hcm'),
    (:'uuid_karyawan',   'Uji Karyawan',     'karyawan')
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- 1. Data uji: 5 sesi selesai milik HCM A + 1 sesi milik HCM B
-- =====================================================

INSERT INTO public.sesi_satu_satu
  (tanggal, unit_id, masa_kerja, status_kerja, kanal, skrip_dibacakan,
   nilai_n1, nilai_n3, alasan_n3, nilai_n4,
   masukan_yhc_baik, masukan_yhc_perbaiki, masukan_unit_baik,
   isu_menyangkut_atasan, status, selesai_di, dibuat_oleh)
VALUES
 ('2026-10-01', (SELECT id FROM public.unit_kerja WHERE nama='WLS'), '1-2 tahun','PKWT','Tatap muka',true,
  'Peduli','Jujur','Saling bantu','Disiplin','Komunikasi baik','Kurang transparansi','Tim suportif',
  false,'selesai', now(), :'uuid_hcm_a'),
 ('2026-10-02', (SELECT id FROM public.unit_kerja WHERE nama='BCTI'), '3-5 tahun','PKWTT','Daring',true,
  'Adil','Peduli','Solid','Jujur','Dukungan','Minim playbook','Solid',
  false,'selesai', now(), :'uuid_hcm_a'),
 ('2026-10-03', (SELECT id FROM public.unit_kerja WHERE nama='Digitaliz'), '<1 tahun','THL','Daring',true,
  'Unggul','Disiplin','Rajin','Peduli','Pelatihan','Dokumen','Kolaboratif',
  true,'selesai', now(), :'uuid_hcm_a'),
 ('2026-10-04', (SELECT id FROM public.unit_kerja WHERE nama='PBB'), '>5 tahun','SPK','Tatap muka',true,
  'Jujur','Adil','Adil','Tanggung Jawab','Responsif','Keterlambatan','Tertib',
  false,'selesai', now(), :'uuid_hcm_a'),
 ('2026-10-05', (SELECT id FROM public.unit_kerja WHERE nama='SMP/SMA GIBS'), '1-2 tahun','PKWT','Tatap muka',true,
  'Disiplin','Peduli','Ramah','Jujur','Keramah','Proses','Rapi',
  false,'selesai', now(), :'uuid_hcm_a'),
 ('2026-10-06', (SELECT id FROM public.unit_kerja WHERE nama='Hafecs'), '1-2 tahun','PKWT','Tatap muka',true,
  'Peduli','Peduli','Bagus','Adil','Baik','Perlu perbaikan','Baik',
  false,'selesai', now(), :'uuid_hcm_b')
ON CONFLICT DO NOTHING;

-- Nama penutur pada satu sesi (harus hanya terlihat oleh pembuat sesi)
INSERT INTO public.sesi_identitas (sesi_id, nama)
SELECT id, 'Rahasia Penitut'
FROM public.sesi_satu_satu
WHERE tanggal = '2026-10-01' AND dibuat_oleh = :'uuid_hcm_a'
ON CONFLICT (sesi_id) DO NOTHING;

-- Skor 15 butir untuk 5 sesi milik HCM A
INSERT INTO public.sesi_skor (sesi_id, butir, nilai, alasan)
SELECT s.id, b.butir, b.nilai,
       CASE WHEN b.butir IN ('S1','S2','S3','S4') THEN 'Alasan ' || b.butir ELSE NULL END
FROM public.sesi_satu_satu s
CROSS JOIN (VALUES
  ('S1',5),('S2',6),('S3',7),('S4',8),
  ('E1',7),('E2',7),('E3',8),('E4',8),('E5',9),
  ('A1',6),('A2',7),('A3',5),('A4',8),('A5',9),('A6',7)
) AS b(butir, nilai)
WHERE s.dibuat_oleh = :'uuid_hcm_a' AND s.tanggal <= '2026-10-05'
ON CONFLICT (sesi_id, butir) DO NOTHING;

-- Isu: K3 pada 5 sesi, K1 pada 5 sesi, K8.2 (U1) pada 1 sesi
INSERT INTO public.sesi_isu (sesi_id, klaster, sub_isu, urgensi, jalur, ringkasan)
SELECT s.id, i.klaster, i.sub_isu, i.urgensi, i.jalur, i.ringkasan
FROM public.sesi_satu_satu s
JOIN (VALUES
  ('K3','K3.1','U2','Sistemik','Beban kerja lebih dari jam kerja'),
  ('K1','K1.6','U3','Sistemik','Masukan tidak ditanggapi')
) AS i(klaster, sub_isu, urgensi, jalur, ringkasan) ON true
WHERE s.dibuat_oleh = :'uuid_hcm_a' AND s.tanggal <= '2026-10-05';

INSERT INTO public.sesi_isu (sesi_id, klaster, sub_isu, urgensi, jalur, ringkasan)
SELECT id, 'K8', 'K8.2', 'U1', 'Mendesak', 'Perlakuan tidak pantas yang perlu ditinjau'
FROM public.sesi_satu_satu WHERE tanggal = '2026-10-05' AND dibuat_oleh = :'uuid_hcm_a';

-- =====================================================
-- Pengujian 1: anon tidak boleh apa pun
-- =====================================================
\echo '--- [1] anon: akses tabel dan fungsi rekap ---'
SET ROLE anon;
SET request.jwt.claim.sub = :'uuid_karyawan';
SELECT count(*) FROM public.sesi_satu_satu;   -- HARUS: permission denied
SELECT count(*) FROM public.sesi_skor;        -- HARUS: permission denied
SELECT count(*) FROM public.sesi_isu;         -- HARUS: permission denied
SELECT count(*) FROM public.sesi_identitas;  -- HARUS: permission denied
SELECT count(*) FROM public.unit_kerja;      -- HARUS: permission denied
SELECT public.rekap_sesi_satu_satu(NULL, NULL); -- HARUS: permission denied
RESET ROLE;

-- =====================================================
-- Pengujian 2: karyawan tidak boleh membaca tabel baru
-- =====================================================
\echo '--- [2] karyawan: tabel kosong dan rekap ditolak ---'
SET ROLE authenticated;
SET request.jwt.claim.sub = :'uuid_karyawan';
SELECT count(*) FROM public.sesi_satu_satu;   -- HARUS: 0
SELECT count(*) FROM public.sesi_skor;        -- HARUS: 0
SELECT count(*) FROM public.sesi_isu;         -- HARUS: 0
SELECT count(*) FROM public.sesi_identitas;  -- HARUS: 0
SELECT count(*) FROM public.unit_kerja;      -- HARUS: 0
SELECT public.rekap_sesi_satu_satu(NULL, NULL); -- HARUS: error "Akses ditolak"
RESET ROLE;

-- =====================================================
-- Pengujian 3: HCM B tidak boleh melihat milik HCM A
-- =====================================================
\echo '--- [3] isolasi antar pelaksana ---'
SET ROLE authenticated;
SET request.jwt.claim.sub = :'uuid_hcm_b';
SELECT count(*) AS sesi_terlihat FROM public.sesi_satu_satu;   -- HARUS: hanya miliknya sendiri
SELECT count(*) AS skor_terlihat FROM public.sesi_skor;        -- HARUS: 0
SELECT count(*) AS isu_terlihat FROM public.sesi_isu;         -- HARUS: 0
SELECT count(*) AS identitas_terlihat FROM public.sesi_identitas; -- HARUS: 0
RESET ROLE;

-- =====================================================
-- Pengujian 4: ambang anonimitas pada fungsi rekap
-- =====================================================
\echo '--- [4] ambang anonimitas ---'
SET ROLE authenticated;
SET request.jwt.claim.sub = :'uuid_superadmin';
\echo '4 sesi (harus tersedia = false):'
SELECT public.rekap_sesi_satu_satu('2026-10-01','2026-10-04');
\echo '5 sesi (harus tersedia = true):'
SELECT public.rekap_sesi_satu_satu('2026-10-01','2026-10-05');
RESET ROLE;

-- =====================================================
-- Pengujian 5: hasil rekap tidak boleh membocorkan identitas
-- =====================================================
\echo '--- [5] rekap tidak memuat nama, kode sesi, atau unit per sesi ---'
SET ROLE authenticated;
SET request.jwt.claim.sub = :'uuid_superadmin';
SELECT
  position('S-0' in public.rekap_sesi_satu_satu('2026-10-01','2026-10-05')::text) AS posisi_kode_sesi,
  position('Rahasia' in public.rekap_sesi_satu_satu('2026-10-01','2026-10-05')::text) AS posisi_nama;
-- HARUS: 0 dan 0
RESET ROLE;

-- =====================================================
-- Pengujian 6: constraint database
-- =====================================================
\echo '--- [6] CHECK constraint ---'
\echo '6a K8.2 dengan urgensi U3 (HARUS DITOLAK):'
INSERT INTO public.sesi_isu (sesi_id, klaster, sub_isu, urgensi, jalur, ringkasan)
SELECT id, 'K8', 'K8.2', 'U3', 'Mendesak', 'Tidak boleh masuk'
FROM public.sesi_satu_satu LIMIT 1;

\echo '6b sub_isu tidak cocok dengan klaster (HARUS DITOLAK):'
INSERT INTO public.sesi_isu (sesi_id, klaster, sub_isu, urgensi, jalur, ringkasan)
SELECT id, 'K2', 'K3.1', 'U3', 'Sistemik', 'Tidak boleh masuk'
FROM public.sesi_satu_satu LIMIT 1;

\echo '6c sesi selesai tanpa unit (HARUS DITOLAK):'
INSERT INTO public.sesi_satu_satu
  (tanggal, masa_kerja, status_kerja, kanal, skrip_dibacakan, status, selesai_di, dibuat_oleh)
VALUES ('2026-12-01','1-2 tahun','PKWT','Tatap muka',true,'selesai',now(),:'uuid_hcm_a');

\echo '6d skor S1 tanpa alasan (HARUS DITOLAK):'
INSERT INTO public.sesi_skor (sesi_id, butir, nilai)
SELECT id, 'S1', 5 FROM public.sesi_satu_satu LIMIT 1;

\echo '6e skor di luar rentang (HARUS DITOLAK):'
INSERT INTO public.sesi_skor (sesi_id, butir, nilai, alasan)
SELECT id, 'S2', 0, 'x' FROM public.sesi_satu_satu LIMIT 1;

-- =====================================================
-- Pengujian 7: soft delete menghapus nama penutur
-- =====================================================
\echo '--- [7] soft delete mengosongkan sesi_identitas ---'
SELECT count(*) AS identitas_sebelum FROM public.sesi_identitas;
UPDATE public.sesi_satu_satu SET dihapus_di = now()
WHERE tanggal = '2026-10-01' AND dibuat_oleh = :'uuid_hcm_a';
SELECT count(*) AS identitas_setelah FROM public.sesi_identitas; -- HARUS: 0
SELECT count(*) AS sesi_aktif FROM public.sesi_satu_satu
WHERE tanggal = '2026-10-01' AND dihapus_di IS NULL;            -- HARUS: 0

-- =====================================================
-- 8. Bersihkan data uji
-- =====================================================
DELETE FROM public.sesi_satu_satu
WHERE dibuat_oleh IN (:'uuid_hcm_a', :'uuid_hcm_b')
  AND tanggal BETWEEN '2026-10-01' AND '2026-12-31';

DELETE FROM public.profil
WHERE id IN (:'uuid_superadmin', :'uuid_hcm_a', :'uuid_hcm_b', :'uuid_karyawan');

\echo '--- Selesai. Data uji sudah dibersihkan. ---'
