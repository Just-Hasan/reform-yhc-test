"use client";

/**
 * Navbar bersama untuk seluruh halaman publik (/, /karir, /karir/[slug], /karir/lacak).
 * Konsisten memakai logo Yayasan Hasnur Center, menu Lowongan, Lacak Lamaran,
 * tombol Masuk Staf, dan toggle tema Dark/Light.
 */

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";

export function NavbarPublik() {
  const pathname = usePathname();
  const diLowongan =
    pathname === "/karir" ||
    (pathname.startsWith("/karir/") && !pathname.startsWith("/karir/lacak"));
  const diLacak = pathname.startsWith("/karir/lacak");

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="-ml-1 inline-flex items-center rounded-lg p-1 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-white/95 dark:px-2.5 dark:py-1"
        >
          <Image
            src={LOGO_ORGANISASI.src}
            alt={NAMA_ORGANISASI}
            width={LOGO_ORGANISASI.lebar}
            height={LOGO_ORGANISASI.tinggi}
            priority
            className="h-8 w-auto sm:h-9"
          />
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-1 text-sm font-medium"
        >
          <Link
            href="/karir"
            className={`rounded-lg px-3 py-2 transition-colors ${
              diLowongan
                ? "bg-accent text-accent-foreground"
                : "text-foreground/80 hover:bg-muted hover:text-foreground"
            }`}
          >
            Lowongan
          </Link>
          <Link
            href="/karir/lacak"
            className={`rounded-lg px-3 py-2 transition-colors ${
              diLacak
                ? "bg-accent text-accent-foreground"
                : "text-foreground/80 hover:bg-muted hover:text-foreground"
            }`}
          >
            Lacak Lamaran
          </Link>
          <ThemeToggle className="mx-0.5 text-muted-foreground hover:text-foreground" />
          <Link
            href="/login"
            className="ml-1 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-primary-foreground transition-colors hover:bg-primary/90 sm:px-4"
          >
            Masuk Staf
          </Link>
        </nav>
      </div>
    </header>
  );
}
