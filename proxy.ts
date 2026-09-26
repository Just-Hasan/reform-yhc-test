import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Middleware untuk menangani autentikasi dan refresh sesi.
 *
 * Setiap request akan:
 * 1. Coba refresh sesi jika ada cookie sesi
 * 2. Menyegarkan cookie jika token di-refresh
 * 3. Melanjutkan request atau redirect ke login
 *
 * Rute yang dilindungi didefinisikan di dalam switch.
 */

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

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
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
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

// Konfigurasi matcher middleware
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
