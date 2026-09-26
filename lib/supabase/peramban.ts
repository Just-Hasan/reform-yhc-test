import { createBrowserClient } from "@supabase/ssr";
import { lingkungan } from "../lingkungan";

/**
 * Klien Supabase untuk sisi peramban (browser).
 * Hanya menggunakan kunci publishable, aman untuk diekspos ke klien.
 */
export function buatKlienPeramban() {
  return createBrowserClient(
    lingkungan.NEXT_PUBLIC_SUPABASE_URL,
    lingkungan.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

/**
 * Instance klien peramban singleton.
 * Gunakan ini di komponen klien.
 */
export const klienPeramban = buatKlienPeramban();
