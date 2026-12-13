/**
 * Proxy untuk autentikasi dan session management.
 *
 * Catatan:
 * - /karir dikecualikan lewat matcher (proxy tidak berjalan sama sekali).
 * - Opsi cookie memakai modul bersama agar sama dengan server client.
 */

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { gabungOpsiCookie } from "./supabase/helper/opsi-cookie";

/**
 * Validasi environment variables.
 */
function validasiLingkungan(): void {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL environment variable. " +
        "Check your .env.local file."
    );
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variable. " +
        "Check your .env.local file."
    );
  }
}

// Rute yang dilindungi (perlu login)
const RUTE_DILINDUNGI = [
  "/beranda",
  "/pekerjaan",
  "/follow-up",
  "/persetujuan",
  "/profil",
  "/pengguna",
  "/pengaturan",
  "/kategori",
  "/kegiatan",
  "/ulang-tahun",
  "/pengingat",
  "/rekrutmen",
  "/sesi-satu-satu",
];

// Rute yang hanya bisa diakses saat BELUM login
const RUTE_PUBLIK = ["/login", "/register"];

/**
 * Redirect sambil membawa cookie hasil refresh token.
 * Tanpa ini, cookie baru dari setAll hilang karena redirect
 * membuat response baru.
 */
function redirectDenganCookie(url: URL, sumber: NextResponse) {
  const res = NextResponse.redirect(url);
  sumber.cookies.getAll().forEach((cookie) => res.cookies.set(cookie));
  return res;
}

/**
 * Fungsi utama proxy.
 */
export async function proxy(request: NextRequest) {
  // 1. Validasi environment
  try {
    validasiLingkungan();
  } catch (error) {
    console.error("[Auth] Environment validation failed:", error);
  }

  // 2. Inisialisasi response sebelum createServerClient
  let supabaseResponse = NextResponse.next({ request });

  // 3. Buat Supabase client
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Terapkan ke request agar Server Component pada request yang
          // sama langsung membaca token baru
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );

          supabaseResponse = NextResponse.next({ request });

          // Terapkan ke response agar browser menerima cookie baru
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, gabungOpsiCookie(options))
          );

          // Cegah cookie di-cache oleh CDN/proxy
          supabaseResponse.headers.set(
            "Cache-Control",
            "private, no-cache, no-store, must-revalidate, max-age=0"
          );
          supabaseResponse.headers.set("Expires", "0");
          supabaseResponse.headers.set("Pragma", "no-cache");
        },
      },
    }
  );

  // 4. Cek pengguna memakai getClaims() (verifikasi lokal via JWKS bila asymmetric,
  // fallback otomatis ke getUser() bila symmetric, sekaligus refresh token bila perlu)
  let sudahLogin = false;

  try {
    const { data, error } = await supabase.auth.getClaims();

    if (!error && data?.claims?.sub) {
      sudahLogin = true;
    } else if (error && error.name !== "AuthSessionMissingError") {
      console.warn("[Auth] getClaims error:", error.message);

      // Coba refresh manual bila terkait token kedaluwarsa/tidak valid
      if (
        error.message.includes("refresh_token") ||
        error.message.includes("Invalid") ||
        error.message.includes("expired") ||
        error.message.includes("JWT")
      ) {
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) {
          console.error("[Auth] Refresh failed:", refreshError.message);
        } else {
          const { data: refreshed } = await supabase.auth.getClaims();
          sudahLogin = Boolean(refreshed?.claims?.sub);
        }
      }
    }
  } catch (error) {
    console.error("[Auth] Unexpected error during auth check:", error);
  }

  // 5. Tentukan tipe rute
  const jalurSaatIni = request.nextUrl.pathname;
  const adalahRuteDilindungi = RUTE_DILINDUNGI.some((rute) =>
    jalurSaatIni.startsWith(rute)
  );
  const adalahRutePublik = RUTE_PUBLIK.some((rute) =>
    jalurSaatIni.startsWith(rute)
  );

  // 6. Redirect
  if (sudahLogin && adalahRutePublik) {
    // Sudah login tapi membuka halaman login/register
    const url = request.nextUrl.clone();
    url.pathname = "/pekerjaan";
    return redirectDenganCookie(url, supabaseResponse);
  }

  if (!sudahLogin && adalahRuteDilindungi) {
    // Belum login: arahkan ke login dengan return URL
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirect", jalurSaatIni);
    return redirectDenganCookie(url, supabaseResponse);
  }

  // 7. Lanjutkan dengan cookie yang sudah di-set
  return supabaseResponse;
}

/**
 * Konfigurasi matcher.
 *
 * Dikecualikan:
 * - /api/*, /_next/*, file statis (termasuk webmanifest)
 * - /login, /register
 * - /karir (halaman publik rekrutmen)
 */
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|_next/fonts|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$|login|register|karir).*)",
  ],
};