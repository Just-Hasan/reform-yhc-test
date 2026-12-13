import type { CookieOptions } from "@supabase/ssr";

/**
 * Umur cookie sesi: 30 hari (sliding setiap kali refresh token diputar).
 * Sebelumnya 24 jam (86400 detik), yang menyebabkan sesi sering hilang
 * mendadak keesokan harinya padahal refresh token Supabase masih valid.
 */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

/**
 * Gabungkan opsi cookie dari Supabase dengan kebijakan sesi aplikasi.
 * maxAge 0 (penghapusan cookie saat logout) tetap dipertahankan.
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
