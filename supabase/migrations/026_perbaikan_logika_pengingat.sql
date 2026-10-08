-- =====================================================
-- Migrasi 026: Perbaikan Logika Pengingat Pekerjaan Harian
-- Mengubah dari "exact match ±3 menit" ke "jam sekarang >= jam reminder"
-- =====================================================

-- Update fungsi klaim_pengingat_pekerjaan_harian dengan logika baru
CREATE OR REPLACE FUNCTION klaim_pengingat_pekerjaan_harian()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    pengaturan RECORD;
    waktu_lokal TIMESTAMPTZ;
    jam_skrng TIME;
    tanggal_skrng DATE;
    hari_dalam_minggu INTEGER;
    jam_pulang TIME;
    menit_int INTEGER;
    jam_reminder TIME;
    hasil JSONB := '[]'::JSONB;
    hasil_item JSONB;
    v_user_id UUID;
    v_jumlah INTEGER;
BEGIN
    -- Ambil pengaturan dari public schema
    SELECT * INTO pengaturan FROM public.pengaturan_pengingat_pekerjaan WHERE id = 1;

    -- Jika tidak ada pengaturan atau tidak aktif, kembalikan array kosong
    IF NOT FOUND OR NOT pengaturan.aktif THEN
        RETURN '[]'::JSONB;
    END IF;

    -- Hitung waktu lokal WITA
    waktu_lokal := NOW() AT TIME ZONE 'Asia/Makassar';
    jam_skrng := (waktu_lokal)::TIME;
    tanggal_skrng := (waktu_lokal)::DATE;
    hari_dalam_minggu := EXTRACT(DOW FROM waktu_lokal); -- 0=Minggu, 6=Sabtu

    -- Tentukan jam pulang berdasarkan hari
    -- Senin-Jumat: 16:30
    -- Sabtu: 01:30 (keesokan hari)
    IF hari_dalam_minggu = 6 THEN
        jam_pulang := '01:30:00'::TIME;
    ELSE
        jam_pulang := '16:30:00'::TIME;
    END IF;

    -- Iterasi setiap menit_sebelum_pulang
    FOREACH menit_int IN ARRAY pengaturan.menit_sebelum_pulang
    LOOP
        -- Hitung jam reminder
        jam_reminder := (jam_pulang::TIMESTAMPTZ - (menit_int || ' minutes')::INTERVAL)::TIME;

        -- Trigger jika jam sekarang >= jam reminder
        IF jam_skrng >= jam_reminder THEN
            -- Insert log untuk semua user dengan pekerjaan belum selesai
            INSERT INTO public.log_pengingat_pekerjaan_harian (user_id, menit_sebelum_pulang, tanggal)
            SELECT
                pk.penanggung_jawab_id,
                menit_int,
                tanggal_skrng
            FROM public.pekerjaan pk
            JOIN public.profil p ON p.id = pk.penanggung_jawab_id
            WHERE pk.jenis = 'harian'
            AND pk.tanggal = tanggal_skrng
            AND pk.hasil IN ('belum_mulai', 'tertunda')
            AND pk.dihapus_di IS NULL
            AND p.peran IN ('super_admin', 'hcm', 'karyawan')
            ON CONFLICT (user_id, menit_sebelum_pulang, tanggal) DO NOTHING;

            -- Bangun hasil dengan jumlah pekerjaan untuk setiap user
            FOR v_user_id IN
                SELECT DISTINCT pk.penanggung_jawab_id
                FROM public.pekerjaan pk
                JOIN public.profil p ON p.id = pk.penanggung_jawab_id
                WHERE pk.jenis = 'harian'
                AND pk.tanggal = tanggal_skrng
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL
                AND p.peran IN ('super_admin', 'hcm', 'karyawan')
            LOOP
                SELECT COUNT(*) INTO v_jumlah
                FROM public.pekerjaan pk
                WHERE pk.penanggung_jawab_id = v_user_id
                AND pk.jenis = 'harian'
                AND pk.tanggal = tanggal_skrng
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL;

                IF v_jumlah > 0 THEN
                    hasil_item := jsonb_build_object(
                        'user_id', v_user_id,
                        'menit_sebelum_pulang', menit_int,
                        'tanggal', tanggal_skrng,
                        'jumlah_pekerjaan', v_jumlah
                    );
                    hasil := hasil || jsonb_build_array(hasil_item);
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    RETURN hasil;
END;
$$;

-- Revoke eksekusi fungsi dari public, anon, authenticated
DO $$
BEGIN
    REVOKE ALL ON FUNCTION klaim_pengingat_pekerjaan_harian() FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke klaim_pengingat_pekerjaan_harian sudah dilakukan: %', SQLERRM;
END $$;

-- Update komentar fungsi
DO $$
BEGIN
    COMMENT ON FUNCTION klaim_pengingat_pekerjaan_harian() IS 'Klaim reminder pekerjaan harian. Trigger jika jam sekarang >= jam_reminder (jam_pulang - menit_sebelum_pulang)';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comment sudah ada: %', SQLERRM;
END $$;
