-- =====================================================
-- Migrasi 027: Versi Final Fungsi Pengingat Pekerjaan Harian
-- Versi final dengan kalkulasi detik yang sudah teruji
-- =====================================================

-- Update fungsi klaim_pengingat_pekerjaan_harian dengan versi final
CREATE OR REPLACE FUNCTION klaim_pengingat_pekerjaan_harian()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    pengaturan RECORD;
    waktu_lokal TIMESTAMPTZ;
    jam_skrng_detik INTEGER;
    jam_pulang_detik INTEGER;
    jam_reminder_detik INTEGER;
    menit_int INTEGER;
    hasil JSONB := '[]'::JSONB;
    hasil_item JSONB;
    v_user_id UUID;
    v_jumlah INTEGER;
BEGIN
    -- Ambil pengaturan
    SELECT * INTO pengaturan FROM public.pengaturan_pengingat_pekerjaan WHERE id = 1;

    -- Jika tidak ada pengaturan atau tidak aktif, return empty
    IF NOT FOUND OR NOT pengaturan.aktif THEN
        RETURN '[]'::JSONB;
    END IF;

    -- Hitung waktu lokal WITA
    waktu_lokal := NOW() AT TIME ZONE 'Asia/Makassar';

    -- Konversi jam sekarang ke detik dari midnight
    jam_skrng_detik := EXTRACT(HOUR FROM waktu_lokal)::INTEGER * 3600
                      + EXTRACT(MINUTE FROM waktu_lokal)::INTEGER * 60
                      + EXTRACT(SECOND FROM waktu_lokal)::INTEGER;

    -- Tentukan jam pulang dalam detik (Senin-Jumat: 16:30, Sabtu: 01:30)
    IF EXTRACT(DOW FROM waktu_lokal) = 6 THEN
        jam_pulang_detik := 1 * 3600 + 30 * 60; -- 01:30 = 5400 detik
    ELSE
        jam_pulang_detik := 16 * 3600 + 30 * 60; -- 16:30 = 59400 detik
    END IF;

    -- Iterasi setiap opsi menit_sebelum_pulang
    FOREACH menit_int IN ARRAY pengaturan.menit_sebelum_pulang
    LOOP
        -- Hitung jam reminder dalam detik
        jam_reminder_detik := jam_pulang_detik - (menit_int * 60);

        -- Handle sabtu: jika jam_reminder < 0, tambahkan 24 jam
        IF jam_reminder_detik < 0 THEN
            jam_reminder_detik := jam_reminder_detik + 86400;
        END IF;

        -- Trigger jika jam sekarang >= jam reminder
        IF jam_skrng_detik >= jam_reminder_detik THEN
            -- Insert log untuk cegah duplikasi
            INSERT INTO public.log_pengingat_pekerjaan_harian (user_id, menit_sebelum_pulang, tanggal)
            SELECT
                pk.penanggung_jawab_id,
                menit_int,
                (waktu_lokal)::DATE
            FROM public.pekerjaan pk
            JOIN public.profil p ON p.id = pk.penanggung_jawab_id
            WHERE pk.jenis = 'harian'
            AND pk.tanggal = (waktu_lokal)::DATE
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
                AND pk.tanggal = (waktu_lokal)::DATE
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL
                AND p.peran IN ('super_admin', 'hcm', 'karyawan')
            LOOP
                SELECT COUNT(*) INTO v_jumlah
                FROM public.pekerjaan pk
                WHERE pk.penanggung_jawab_id = v_user_id
                AND pk.jenis = 'harian'
                AND pk.tanggal = (waktu_lokal)::DATE
                AND pk.hasil IN ('belum_mulai', 'tertunda')
                AND pk.dihapus_di IS NULL;

                IF v_jumlah > 0 THEN
                    hasil_item := jsonb_build_object(
                        'user_id', v_user_id,
                        'menit_sebelum_pulang', menit_int,
                        'tanggal', (waktu_lokal)::DATE,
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

-- Revoke dari public untuk keamanan
DO $$
BEGIN
    REVOKE ALL ON FUNCTION klaim_pengingat_pekerjaan_harian() FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Revoke sudah dilakukan: %', SQLERRM;
END $$;

-- Update komentar fungsi
DO $$
BEGIN
    COMMENT ON FUNCTION klaim_pengingat_pekerjaan_harian() IS 'Klaim reminder pekerjaan harian. Trigger jika jam sekarang >= jam reminder (jam_pulang - menit_sebelum_pulang) dalam detik';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Comment sudah ada: %', SQLERRM;
END $$;
