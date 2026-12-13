import Image from "next/image";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";

/**
 * Layout terisolasi khusus Portal Responden 360° (/360/[token]).
 * Tanpa sidebar internal dan tanpa navbar halaman Karir agar fokus & mobile-first.
 */
export default function LayoutPortal360({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-background dark:text-foreground">
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur dark:bg-card/95">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-md dark:bg-white/95 dark:px-1.5 dark:py-0.5">
              <Image
                src={LOGO_ORGANISASI.src}
                alt={NAMA_ORGANISASI}
                width={LOGO_ORGANISASI.lebar}
                height={LOGO_ORGANISASI.tinggi}
                className="h-7 w-auto"
                priority
              />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold tracking-tight text-primary">
                Re:Form 360°
              </p>
              <p className="text-[10px] text-muted-foreground">
                Human Capital YHC
              </p>
            </div>
          </div>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
            Portal Aman OTP
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t py-4 text-center text-[11px] text-muted-foreground">
        © {new Date().getFullYear()} {NAMA_ORGANISASI} • Seluruh jawaban dijaga
        kerahasiaannya.
      </footer>
    </div>
  );
}
