import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { gabungOpsiCookie } from "@/supabase/helper/opsi-cookie";

/**
 * Konfigurasi untuk klien Supabase server-side.
 * Dibungkus React.cache() agar dalam satu request RSC / Server Action
 * tidak membuat klien dan membaca cookies berulang kali.
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, gabungOpsiCookie(options))
            );
          } catch {
            // Dipanggil dari Server Component: abaikan,
            // proxy yang bertugas me-refresh sesi.
          }
        },
      },
    }
  );
});

/**
 * Ambil ID pengguna terverifikasi (per-request cached).
 * Memakai `getClaims()` sehingga memverifikasi JWT secara lokal via JWKS
 * tanpa round-trip ke server Auth (otomatis fallback ke getUser() untuk HS256).
 */
export const ambilUserIdTerverifikasi = cache(
  async (): Promise<string | null> => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();

    if (error || !data?.claims?.sub) {
      return null;
    }

    return data.claims.sub;
  }
);

/**
 * Ambil sesi dari cookie. JANGAN dipakai untuk keputusan akses,
 * karena tidak diverifikasi. Gunakan ambilUserIdTerverifikasi() atau ambilPengguna().
 */
export const ambilSesi = cache(async () => {
  const supabase = await createClient();
  return supabase.auth.getSession();
});

/**
 * Ambil objek pengguna penuh yang terautentikasi (per-request cached).
 */
export const ambilPengguna = cache(async () => {
  const supabase = await createClient();
  return supabase.auth.getUser();
});
