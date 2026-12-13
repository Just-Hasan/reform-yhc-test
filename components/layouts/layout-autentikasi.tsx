/**
 * Tata letak halaman autentikasi (masuk & daftar).
 * Desktop: panel merek navy di kiri, formulir di kanan.
 * Mobile: formulir saja, dengan logo di atas.
 */

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";

const POIN = [
  "Pekerjaan harian, proyek bertahap, dan kolaborasi",
  "Progres dihitung otomatis dari tahap yang selesai",
  "Kegiatan, pengingat, dan sesi satu-satu di satu tempat",
];

export function LayoutAutentikasi({
  judul,
  deskripsi,
  children,
}: {
  judul: string;
  deskripsi: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-svh bg-background selection:bg-secondary selection:text-secondary-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Panel merek — selalu deep navy YHC di mode terang & gelap */}
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col xl:p-16">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-40 size-[32rem] rounded-full border-[4rem] border-white/[0.04]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full border-[1.5rem] border-secondary/25"
        />

        <Link
          href="/"
          className="relative inline-flex w-fit items-center gap-2 rounded-lg text-sm text-sidebar-foreground/75 transition-colors hover:text-sidebar-foreground"
        >
          <ArrowLeft className="size-4" />
          Beranda Publik
        </Link>

        <div className="relative my-auto max-w-md">
          <p className="text-4xl leading-[1.12] font-semibold tracking-[-0.03em] text-balance xl:text-[2.75rem]">
            Lacak setiap proyek tim HC sampai tuntas.
          </p>
          <div className="mt-6 h-1 w-16 rounded-full bg-secondary" />
          <ul className="mt-10 space-y-4">
            {POIN.map((poin) => (
              <li
                key={poin}
                className="flex items-start gap-3 text-sidebar-foreground/85"
              >
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {poin}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-sidebar-foreground/60">
          Tim Human Capital · {NAMA_ORGANISASI}
        </p>
      </aside>

      {/* Formulir */}
      <main className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-sm text-muted-foreground transition-colors hover:text-foreground lg:hidden"
          >
            <ArrowLeft className="size-4" />
            Beranda
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <div className="inline-flex rounded-lg dark:bg-white/95 dark:px-3 dark:py-1.5">
            <Image
              src={LOGO_ORGANISASI.src}
              alt={NAMA_ORGANISASI}
              width={LOGO_ORGANISASI.lebar}
              height={LOGO_ORGANISASI.tinggi}
              priority
              className="h-11 w-auto"
            />
          </div>
          <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">
            {judul}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{deskripsi}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
