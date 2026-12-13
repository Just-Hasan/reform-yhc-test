/**
 * Keamanan Akses Publik 360°:
 * - Generator OTP 6 digit kriptografis (`crypto.randomInt`)
 * - Hash HMAC-SHA256 & verifikasi timing-safe (`crypto.timingSafeEqual`)
 * - Signed JWT HS256 (tanpa dependensi eksternal) + HttpOnly Cookie
 * - Validasi jendela tanggal WITA (Asia/Makassar)
 */

import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const COOKIE_SESI_360 = "reform_360_session";
export const MASA_BERLAKU_OTP_MENIT = 10;
export const COOLDOWN_OTP_DETIK = 60;
export const MAKS_REQUEST_OTP_PER_JAM = 5;
export const MAKS_PERCOBAAN_OTP = 5;
export const MASA_BERLAKU_SESI_DETIK = 60 * 60 * 24; // 24 jam

export interface PayloadSesi360 {
  siklusId: string;
  penilaiId: string;
  email: string;
  iat: number;
  exp: number;
}

function ambilSecretOtp(): string {
  if (process.env.OTP_SECRET && process.env.OTP_SECRET.length >= 16) {
    return process.env.OTP_SECRET;
  }
  const basis =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "dev-fallback-otp-360";
  return crypto
    .createHmac("sha256", basis)
    .update("reform-yhc:360:otp-secret:v1")
    .digest("hex");
}

function ambilSecretSesi(): string {
  if (
    process.env.SESSION_SECRET_360 &&
    process.env.SESSION_SECRET_360.length >= 16
  ) {
    return process.env.SESSION_SECRET_360;
  }
  const basis =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "dev-fallback-session-360";
  return crypto
    .createHmac("sha256", basis)
    .update("reform-yhc:360:session-secret:v1")
    .digest("hex");
}

/**
 * Tanggal hari ini (YYYY-MM-DD) akurat di zona waktu Asia/Makassar (WITA),
 * tidak terpengaruh timezone server (aman di Vercel UTC maupun lokal WITA).
 */
export function tanggalHariIniWita360(sekarang: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(sekarang);
}

export function tanggalTambahHariWita360(jumlahHari: number): string {
  const target = new Date(Date.now() + jumlahHari * 24 * 60 * 60 * 1000);
  return tanggalHariIniWita360(target);
}

/**
 * Validasi apakah siklus sedang aktif dan dalam rentang tanggal tautan (WITA).
 */
export function cekStatusJendelaSiklus(
  siklus: {
    status: string;
    tautan_mulai: string;
    tautan_akhir: string;
  },
  sekarang: Date = new Date()
): { aktif: true } | { aktif: false; alasan: string } {
  if (siklus.status === "rancangan") {
    return {
      aktif: false,
      alasan: "Siklus penilaian ini belum dibuka oleh tim Human Capital.",
    };
  }
  if (siklus.status === "terkunci" || siklus.status === "selesai") {
    return {
      aktif: false,
      alasan: "Siklus penilaian ini telah ditutup dan tidak menerima jawaban baru.",
    };
  }
  if (siklus.status !== "berjalan") {
    return {
      aktif: false,
      alasan: "Tautan penilaian sedang tidak aktif.",
    };
  }

  const hariIni = tanggalHariIniWita360(sekarang);
  if (hariIni < siklus.tautan_mulai) {
    return {
      aktif: false,
      alasan: `Jendela pengisian baru dibuka mulai ${siklus.tautan_mulai} (WITA).`,
    };
  }
  if (hariIni > siklus.tautan_akhir) {
    return {
      aktif: false,
      alasan: `Jendela pengisian telah berakhir pada ${siklus.tautan_akhir} (WITA).`,
    };
  }

  return { aktif: true };
}

/**
 * Generate token publik URL-safe 32 karakter kriptografis.
 */
export function buatTokenPublik360(): string {
  return crypto.randomBytes(24).toString("base64url");
}

/**
 * Generate kode OTP 6 digit acak kriptografis (`100000..999999`).
 */
export function buatKodeOtp6Digit(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Hash HMAC-SHA256 untuk OTP (tidak pernah simpan plaintext di DB).
 */
export function hashOtp360(
  siklusId: string,
  email: string,
  kode: string
): string {
  const emailNormal = email.trim().toLowerCase();
  return crypto
    .createHmac("sha256", ambilSecretOtp())
    .update(`${siklusId}|${emailNormal}|${kode.trim()}`)
    .digest("hex");
}

/**
 * Bandingkan hash OTP secara timing-safe.
 */
export function verifikasiHashOtp360(
  siklusId: string,
  email: string,
  kode: string,
  hashTersimpan: string
): boolean {
  const kandidat = hashOtp360(siklusId, email, kode);
  const bufA = Buffer.from(kandidat, "utf8");
  const bufB = Buffer.from(hashTersimpan, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ----------------------------------------------------------------------------
// SIGNED JWT HS256 (RFC 7519)
// ----------------------------------------------------------------------------

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function buatTokenSesi360(
  data: { siklusId: string; penilaiId: string; email: string },
  masaBerlakuDetik: number = MASA_BERLAKU_SESI_DETIK
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: PayloadSesi360 = {
    siklusId: data.siklusId,
    penilaiId: data.penilaiId,
    email: data.email.trim().toLowerCase(),
    iat: nowSec,
    exp: nowSec + masaBerlakuDetik,
  };
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const dataToSign = `${header}.${payloadB64}`;
  const signature = crypto
    .createHmac("sha256", ambilSecretSesi())
    .update(dataToSign)
    .digest("base64url");
  return `${dataToSign}.${signature}`;
}

export function verifikasiTokenSesi360(
  token: string | undefined | null
): PayloadSesi360 | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const expectedSig = crypto
    .createHmac("sha256", ambilSecretSesi())
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");

  const bufA = Buffer.from(signatureB64, "utf8");
  const bufB = Buffer.from(expectedSig, "utf8");
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== "HS256") return null;

    const payload = JSON.parse(
      base64UrlDecode(payloadB64)
    ) as Partial<PayloadSesi360>;

    if (
      typeof payload.siklusId !== "string" ||
      typeof payload.penilaiId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.exp !== "number" ||
      typeof payload.iat !== "number"
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSec) {
      return null;
    }

    return payload as PayloadSesi360;
  } catch {
    return null;
  }
}

/**
 * Baca & verifikasi sesi responden 360° eksklusif dari HttpOnly cookie di server.
 */
export async function bacaSesiPublik360(): Promise<PayloadSesi360 | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_SESI_360)?.value;
  return verifikasiTokenSesi360(raw);
}

/**
 * Pasang HttpOnly session cookie pada NextResponse setelah OTP valid.
 */
export function pasangCookieSesi360(
  response: NextResponse,
  data: { siklusId: string; penilaiId: string; email: string }
): void {
  const jwt = buatTokenSesi360(data);
  response.cookies.set(COOKIE_SESI_360, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MASA_BERLAKU_SESI_DETIK,
  });
}

/**
 * Hapus HttpOnly session cookie (logout responden).
 */
export function hapusCookieSesi360(response: NextResponse): void {
  response.cookies.set(COOKIE_SESI_360, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
