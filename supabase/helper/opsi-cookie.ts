import type { CookieOptions } from "@supabase/ssr";
 
export const SESSION_MAX_AGE = 86400; // 24 jam dalam detik
 
/**
 * Gabungkan opsi cookie dari Supabase dengan kebijakan sesi aplikasi.
 * maxAge 0 (penghapusan cookie saat logout) dipertahankan.
 */
export function gabungOpsiCookie(options?: CookieOptions): CookieOptions {
  return {
    ...options,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: options?.maxAge === 0 ? 0 : SESSION_MAX_AGE,
  };
}
 