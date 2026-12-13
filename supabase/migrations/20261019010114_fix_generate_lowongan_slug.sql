-- =====================================================
-- Migration: Perbaiki fungsi generate_lowongan_slug
-- - Ganti gen_random_bytes (butuh pgcrypto, tidak ada di search_path kosong)
--   dengan gen_random_uuid (bawaan pg_catalog)
-- - Perbaiki regex: '\\s' menjadi '\s' supaya spasi dikenali
-- - Tandai VOLATILE karena memakai nilai acak
-- - Fallback jika judul tidak menghasilkan karakter valid
-- =====================================================

CREATE OR REPLACE FUNCTION public.generate_lowongan_slug(p_judul text)
 RETURNS text
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    base_slug TEXT;
    final_slug TEXT;
    suffix TEXT;
    counter INT := 0;
BEGIN
    -- Buat slug dasar dari judul (lowercase, alphanumeric + hyphen)
    base_slug := LOWER(
        REGEXP_REPLACE(
            REGEXP_REPLACE(
                TRIM(p_judul),
                '[^a-zA-Z0-9\s]', '', 'g'
            ),
            '\s+', '-', 'g'
        )
    );

    -- Batasi panjang slug dasar (max 50 karakter)
    base_slug := SUBSTRING(base_slug FROM 1 FOR 50);

    -- Hapus hyphen di akhir jika ada
    base_slug := RTRIM(base_slug, '-');

    -- Fallback jika judul hanya berisi simbol
    IF base_slug = '' THEN
        base_slug := 'lowongan';
    END IF;

    -- Loop untuk mencari slug unik
    LOOP
        IF counter = 0 THEN
            final_slug := base_slug;
        ELSE
            -- Suffix acak (6 karakter hex)
            suffix := SUBSTRING(REPLACE(gen_random_uuid()::text, '-', '') FROM 1 FOR 6);
            final_slug := base_slug || '-' || suffix;
        END IF;

        -- Cek apakah slug sudah ada
        IF NOT EXISTS (SELECT 1 FROM public.lowongan WHERE slug = final_slug) THEN
            RETURN final_slug;
        END IF;

        counter := counter + 1;
        -- Safety limit
        IF counter > 100 THEN
            RAISE EXCEPTION 'Gagal membuat slug unik setelah 100 percobaan';
        END IF;
    END LOOP;
END;
$function$;