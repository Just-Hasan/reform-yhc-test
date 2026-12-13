/**
 * Layout untuk halaman publik (tanpa sidebar, tanpa login).
 */

import Image from "next/image";
import Link from "next/link";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";

export default function LayoutPublik({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-secondary selection:text-secondary-foreground">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Lewati ke konten
      </a>

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/karir"
            className="-ml-1 rounded-md p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Image
              src={LOGO_ORGANISASI.src}
              alt={NAMA_ORGANISASI}
              width={LOGO_ORGANISASI.lebar}
              height={LOGO_ORGANISASI.tinggi}
              priority
              className="h-9 w-auto sm:h-10"
            />
          </Link>

          <nav aria-label="Navigasi utama" className="flex items-center gap-1 text-sm font-medium">
            <Link
              href="/karir"
              className="rounded-lg px-3 py-2 text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
            >
              Lowongan
            </Link>
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Masuk staf
            </Link>
          </nav>
        </div>
      </header>

      <main id="konten" className="flex-1">
        {children}
      </main>

      <footer className="mt-20 border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <Image
              src={LOGO_ORGANISASI.src}
              alt=""
              width={LOGO_ORGANISASI.lebar}
              height={LOGO_ORGANISASI.tinggi}
              className="h-12 w-auto"
            />
          </div>
          <div className="text-sm text-muted-foreground sm:text-right">
            <p className="font-medium text-foreground">{NAMA_ORGANISASI}</p>
            <p className="mt-1">
              © {new Date().getFullYear()} Hak cipta dilindungi.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
