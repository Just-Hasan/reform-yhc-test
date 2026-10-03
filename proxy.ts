import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Konstanta untuk durasi session (24 jam dalam detik)
const SESSION_MAX_AGE = 86400; // 24 jam

/**
 * Konfigurasi cookie dengan expiry tetap 24 jam.
 */
function getCookieOptions() {
  return {
    maxAge: SESSION_MAX_AGE,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  };
}

/**
 * Middleware untuk menangani autentikasi dan refresh sesi.
 *
 * Setiap request akan:
 * 1. Coba refresh sesi jika ada cookie sesi
 * 2. Menyegarkan cookie jika token di-refresh
 * 3. Melanjutkan request atau redirect ke login
 *
 * Session expiry: 24 jam (dari login terakhir, bukan refresh)
 */

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const cookieOptions = getCookieOptions();

  // Buat klien Supabase dengan akses ke cookie
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          // Set cookie dengan expiry 24 jam
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, {
              ...options,
              ...cookieOptions,
            })
          );
        },
      },
    }
  );

  // Ambil sesi saat ini
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Rute yang dilindungi (perlu login)
  const ruteDilindungi = [
    "/", "/beranda", "/pekerjaan", "/persetujuan",
    "/profil", "/pengguna", "/pengaturan"
  ];
  const adalahRuteDilindungi = ruteDilindungi.some((rute) =>
    request.nextUrl.pathname.startsWith(rute)
  );

  // Rute yang hanya bisa diakses saat BELUM login
  const rutePublik = ["/login", "/register"];
  const adalahRutePublik = rutePublik.some((rute) =>
    request.nextUrl.pathname.startsWith(rute)
  );

  // Jika akses ke rute publik saat sudah login, redirect ke home
  if (user && adalahRutePublik) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Jika akses ke rute dilindungi tanpa login, redirect ke login
  if (!user && adalahRuteDilindungi) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

// Konfigurasi matcher - exclude static files dan API routes
export const config = {
  matcher: [
    /*
     * Cocokkan semua request route KECUALI:
     * - /api/* (API routes)
     * - /_next/* (Next.js internals)
     * - /.*\..* (file dengan ekstensi seperti .ico, .png, dll)
     * - /login (halaman login publik)
     * - /register (halaman register publik)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|login|register).*)",
  ],
};
