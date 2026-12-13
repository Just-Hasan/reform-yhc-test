-- =====================================================
-- Tambah data sesi uji (INSERT SAJA — tidak mengubah/menghapus data lama)
--
-- Menambahkan 6 sesi selesai lintas beberapa unit kerja dengan variasi
-- skor E5 (Promotor 9-10, Pasif 7-8, Detraktor 0-6) agar grafik/rekap
-- eNPS dan breakdown per unit langsung terlihat.
--
-- Jalankan di SQL Editor Supabase.
-- Jika Anda punya lebih dari satu akun HCM/super_admin, Anda bisa
-- mengganti query `v_pembuat` dengan UUID akun Anda agar sesi juga muncul
-- di tab "Sesi" Anda.
-- =====================================================

DO $$
DECLARE
    v_pembuat UUID;
    v_sesi_id BIGINT;
    r RECORD;
BEGIN
    SELECT id INTO v_pembuat
    FROM public.profil
    WHERE peran IN ('super_admin', 'hcm')
    ORDER BY dibuat_di ASC
    LIMIT 1;

    IF v_pembuat IS NULL THEN
        RAISE EXCEPTION 'Tidak ditemukan profil dengan peran super_admin atau hcm.';
    END IF;

    FOR r IN
        SELECT *
        FROM (VALUES
            ('Digitaliz',         '2026-11-20'::date, '1-2 tahun', 'PKWT',  'Tatap muka', 'Peduli',   'Disiplin', 'Jujur',    'Adil',             10, 9, 8, false),
            ('Digitaliz',         '2026-11-21'::date, '<1 tahun',  'PKWT',  'Daring',     'Unggul',   'Peduli',   'Disiplin', 'Tanggung Jawab',    8, 7, 7, false),
            ('SMP/SMA GIBS',      '2026-11-22'::date, '3-5 tahun', 'PKWTT', 'Tatap muka', 'Jujur',    'Adil',     'Peduli',   'Berpikir Terbuka',  9, 8, 8, false),
            ('SMP/SMA GIBS',      '2026-11-23'::date, '>5 tahun',  'PKWTT', 'Tatap muka', 'Disiplin', 'Unggul',   'Jujur',    'Adil',              5, 5, 6, true),
            ('BCTI',              '2026-11-24'::date, '1-2 tahun', 'PKWT',  'Daring',     'Peduli',   'Jujur',    'Unggul',   'Disiplin',          9, 8, 9, false),
            ('Politeknik Hasnur', '2026-11-25'::date, '3-5 tahun', 'PKWTT', 'Tatap muka', 'Adil',     'Disiplin', 'Peduli',   'Jujur',             6, 6, 7, false)
        ) AS t(unit_nama, tanggal, masa_kerja, status_kerja, kanal, n1, n2, n3, n4, skor_e5, skor_kepuasan, skor_lain, atasan)
    LOOP
        INSERT INTO public.sesi_satu_satu (
            tanggal,
            unit_id,
            masa_kerja,
            status_kerja,
            kanal,
            skrip_dibacakan,
            nilai_n1,
            nilai_n2,
            nilai_n3,
            nilai_n4,
            isu_menyangkut_atasan,
            langkah_terakhir,
            status,
            selesai_di,
            dibuat_oleh
        )
        VALUES (
            r.tanggal,
            (SELECT id FROM public.unit_kerja WHERE nama = r.unit_nama LIMIT 1),
            r.masa_kerja,
            r.status_kerja,
            r.kanal,
            true,
            r.n1,
            r.n2,
            r.n3,
            r.n4,
            r.atasan,
            6,
            'selesai',
            now(),
            v_pembuat
        )
        RETURNING id INTO v_sesi_id;

        INSERT INTO public.sesi_skor (sesi_id, butir, nilai, alasan)
        VALUES
            (v_sesi_id, 'S1', r.skor_kepuasan, 'Data uji eNPS'),
            (v_sesi_id, 'S2', r.skor_kepuasan, 'Data uji eNPS'),
            (v_sesi_id, 'S3', r.skor_kepuasan, 'Data uji eNPS'),
            (v_sesi_id, 'S4', r.skor_kepuasan, 'Data uji eNPS'),
            (v_sesi_id, 'E1', r.skor_lain, NULL),
            (v_sesi_id, 'E2', r.skor_lain, NULL),
            (v_sesi_id, 'E3', r.skor_lain, NULL),
            (v_sesi_id, 'E4', r.skor_lain, NULL),
            (v_sesi_id, 'E5', r.skor_e5, NULL),
            (v_sesi_id, 'A1', r.skor_lain, NULL),
            (v_sesi_id, 'A2', r.skor_lain, NULL),
            (v_sesi_id, 'A3', r.skor_lain, NULL),
            (v_sesi_id, 'A4', r.skor_lain, NULL),
            (v_sesi_id, 'A5', r.skor_lain, NULL),
            (v_sesi_id, 'A6', r.skor_lain, NULL);

        IF r.skor_e5 <= 6 THEN
            INSERT INTO public.sesi_isu (
                sesi_id,
                klaster,
                sub_isu,
                urgensi,
                jalur,
                izin_eskalasi,
                ringkasan
            )
            VALUES (
                v_sesi_id,
                'K3',
                'K3.2',
                'U2',
                'Sistemik',
                'Ya',
                'Distribusi beban kerja belum merata di unit'
            );
        END IF;
    END LOOP;
END $$;
