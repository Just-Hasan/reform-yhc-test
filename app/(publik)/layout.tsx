/**
 * Layout untuk halaman publik (tanpa sidebar, tanpa login).
 */

import Image from "next/image";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";
import { NavbarPublik } from "@/components/layouts/navbar-publik";
import { DialogPeringatanRekrutmen } from "@/components/features/karir/dialog-peringatan-rekrutmen";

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

      <NavbarPublik />
      <DialogPeringatanRekrutmen />

      <main id="konten" className="flex-1">
        {children}
      </main>

      <footer className="mt-20 border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <div className="inline-flex rounded-lg dark:bg-white/95 dark:px-2.5 dark:py-1">
              <Image
                src={LOGO_ORGANISASI.src}
                alt=""
                width={LOGO_ORGANISASI.lebar}
                height={LOGO_ORGANISASI.tinggi}
                className="h-10 w-auto"
              />
            </div>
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
