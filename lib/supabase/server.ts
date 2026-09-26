import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { lingkungan } from "../lingkungan";

/**
 * Konfigurasi untuk klien Supabase server-side.
 * Menggunakan cookie untuk menyimpan dan mengambil sesi.
 */
export async function buatKlienServer() {
  const cookieStore = await cookies();

  return createServerClient(
    lingkungan.NEXT_PUBLIC_SUPABASE_URL,
    lingkungan.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Handler error ketika set cookie di Server Component
            // Error ini bisa diabaikan dalam konteks tertentu
          }
        },
      },
    }
  );
}

/**
 * Fungsi helper untuk mendapatkan sesi saat ini di server.
 * Gunakan di Server Components atau Server Actions.
 */
export async function ambilSesi() {
  const supabase = await buatKlienServer();
  return supabase.auth.getSession();
}

/**
 * Fungsi helper untuk mendapatkan pengguna yang terautentikasi.
 * Jika tidak ada sesi, возвращает null.
 */
export async function ambilPengguna() {
  const supabase = await buatKlienServer();
  return supabase.auth.getUser();
}
