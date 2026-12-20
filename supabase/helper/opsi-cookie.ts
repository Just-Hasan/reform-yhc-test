import crypto from "node:crypto";
import type { CookieOptions } from "@supabase/ssr";

/**
 * Umur sesi aplikasi: tepat 24 jam (86.400 detik).
 * Ditegakkan melalui maxAge cookie auth & cookie penanda batas absolut `reform_sesi_exp`
 * bertanda tangan HMAC agar sesi tidak terus diperpanjang melewati 24 jam sejak login.
 */
export const SESSION_MAX_AGE = 60 * 60 * 24; // 24 jam
export const COOKIE_BATAS_SESI = "reform_sesi_exp";

function ambilKunciSesi(): string {
  const basis =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "reform-sesi-24h-fallback";
  return crypto
    .createHmac("sha256", basis)
    .update("reform-yhc:session-timebox:v1")
    .digest("hex");
}

function tandaTanganExp(expSec: number): string {
  return crypto
    .createHmac("sha256", ambilKunciSesi())
    .update(String(expSec))
    .digest("base64url");
}

/**
 * Buat nilai cookie bertanda tangan `<expEpochDetik>.<hmac>` berlaku tepat 24 jam sejak `mulaiMs`.
 */
export function buatNilaiBatasSesi(mulaiMs: number = Date.now()): string {
  const expSec = Math.floor(mulaiMs / 1000) + SESSION_MAX_AGE;
  return `${expSec}.${tandaTanganExp(expSec)}`;
}

/**
 * Validasi tanda tangan dan masa berlaku cookie `reform_sesi_exp`.
 * Mengembalikan `true` hanya jika tanda tangan sah dan belum melewati batas 24 jam.
 */
export function apakahBatasSesiValid(
  nilaiCookie: string | undefined | null,
  sekarangMs: number = Date.now()
): boolean {
  if (!nilaiCookie) return false;
  const bagian = nilaiCookie.split(".");
  if (bagian.length !== 2) return false;

  const expSec = Number(bagian[0]);
  if (!Number.isInteger(expSec) || expSec <= 0) return false;

  const diharapkan = tandaTanganExp(expSec);
  const bufA = Buffer.from(bagian[1], "utf8");
  const bufB = Buffer.from(diharapkan, "utf8");
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return false;
  }

  return Math.floor(sekarangMs / 1000) < expSec;
}

/**
 * Gabungkan opsi cookie dari Supabase dengan kebijakan sesi 24 jam.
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
