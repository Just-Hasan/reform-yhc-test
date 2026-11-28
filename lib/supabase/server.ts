import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { gabungOpsiCookie } from "@/supabase/helper/opsi-cookie";

/**
 * Konfigurasi untuk klien Supabase server-side.
 * Menggunakan cookie untuk menyimpan dan mengambil sesi.
 */
export async function createClient() {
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
}

/**
 * Ambil sesi dari cookie. JANGAN dipakai untuk keputusan akses,
 * karena tidak diverifikasi ke server Auth. Gunakan ambilPengguna().
 */
export async function ambilSesi() {
  const supabase = await createClient();
  return supabase.auth.getSession();
}

/**
 * Ambil pengguna yang terautentikasi (diverifikasi ke server Auth).
 * Jika tidak ada sesi, hasilnya berisi error dan user null.
 */
export async function ambilPengguna() {
  const supabase = await createClient();
  return supabase.auth.getUser();
}