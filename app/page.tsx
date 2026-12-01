import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Info,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Loader,
  MessagesSquare,
  UserSearch,
  X,
} from "lucide-react";
import { LOGO_ORGANISASI, NAMA_ORGANISASI } from "@/lib/label-karir";

const MODUL = [
  {
    ikon: Briefcase,
    nama: "Re:Track",
    teks: "Catat pekerjaan harian, proyek bertahap, dan kolaborasi dengan pihak luar. Progres dihitung otomatis dari tahap yang selesai.",
  },
  {
    ikon: CalendarDays,
    nama: "Kegiatan & pengingat",
    teks: "Kalender kegiatan berulang, pengingat pekerjaan harian, dan ulang tahun rekan kerja, lengkap dengan notifikasi.",
  },
  {
    ikon: MessagesSquare,
    nama: "Sesi satu-satu",
    teks: "Dokumentasikan percakapan one-on-one dan tindak lanjutnya, lalu ekspor ke CSV atau Excel.",
  },
  {
    ikon: UserSearch,
    nama: "Rekrutmen",
    teks: "Terbitkan lowongan di halaman karier publik dan kelola pelamar yang masuk dari satu tempat.",
  },
];

const JENIS = [
  {
    nama: "Harian",
    teks: "Selesai dalam satu hari dan wajib disertai hasil kerja.",
  },
  {
    nama: "Proyek",
    teks: "Dipecah menjadi tahap-tahap; persentase mengikuti tahap yang selesai.",
  },
  {
    nama: "Kolaborasi",
    teks: "Melibatkan pihak luar, dengan pihak terkait dan lingkup yang jelas.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-secondary selection:text-secondary-foreground">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Lewati ke konten
      </a>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="-ml-1 rounded-md p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Image
              src="/new-logo/logo-new.png"
              alt="Re:Form Human Capital"
              width={5644}
              height={2722}
              priority
              className="h-12 w-auto"
            />
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="flex items-center gap-1 text-sm font-medium"
          >
            <Link
              href="#fitur"
              className="hidden rounded-lg px-3 py-2 text-foreground/80 transition-colors hover:bg-muted hover:text-foreground sm:block"
            >
              Fitur
            </Link>
            <Link
              href="/karir"
              className="rounded-lg px-3 py-2 text-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
            >
              Karier
            </Link>
            <Link
              href="/login"
              className="ml-1 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-primary-foreground transition-colors hover:bg-primary/85"
            >
              Masuk
            </Link>
          </nav>
        </div>
      </header>

      <main id="konten" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-28">
            <div>
              <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.5rem]">
                Pelacakan proyek tim Human Capital,{" "}
                <span className="relative whitespace-nowrap">
                  tercatat rapi
                  <span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-1 h-2 rounded-full bg-secondary/70 sm:h-2.5"
                  />
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
                Re:Form membantu tim HC {NAMA_ORGANISASI} melacak pekerjaan
                dan proyek dari tahap ke tahap, mengatur kegiatan, dan
                mengelola rekrutmen dalam satu sistem.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/login"
                  className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
                >
                  Masuk ke Re:Form
                  <ArrowRight className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/karir"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-6 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  Lihat lowongan kerja
                </Link>
              </div>
            </div>

            <PratinjauReTrack />
          </div>
        </section>

        {/* Modul */}
        <section id="fitur" className="scroll-mt-20 border-t bg-muted/40">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[20rem_1fr] lg:gap-20 lg:py-28">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="text-3xl leading-tight font-semibold tracking-[-0.025em] text-balance">
                Satu tempat untuk seluruh pekerjaan HC
              </h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Dari tugas harian sampai rekrutmen, setiap pekerjaan punya
                pemilik, tahap, dan jejak yang jelas.
              </p>
            </div>

            <ul className="divide-y border-y">
              {MODUL.map(({ ikon: Ikon, nama, teks }) => (
                <li
                  key={nama}
                  className="grid grid-cols-[2.75rem_1fr] gap-x-5 py-7 sm:grid-cols-[2.75rem_12rem_1fr]"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Ikon className="size-5" strokeWidth={1.75} />
                  </span>
                  <h3 className="self-center text-lg font-semibold tracking-tight">
                    {nama}
                  </h3>
                  <p className="col-start-2 mt-1.5 max-w-[60ch] leading-relaxed text-muted-foreground sm:col-start-3 sm:mt-0 sm:self-center">
                    {teks}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Jenis pekerjaan */}
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
            <h2 className="max-w-xl text-3xl leading-tight font-semibold tracking-[-0.025em] text-balance">
              Tiga jenis pekerjaan, satu tempat pelacakan
            </h2>
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
              {JENIS.map(({ nama, teks }) => (
                <div key={nama} className="bg-primary p-7">
                  <p className="text-xl font-semibold text-secondary">{nama}</p>
                  <p className="mt-3 leading-relaxed text-primary-foreground/75">
                    {teks}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-8 flex items-center gap-2 text-sm text-primary-foreground/70">
              <Info className="size-4 shrink-0" />
              Tahap yang dibatalkan tidak dihitung, jadi persentase selalu
              mencerminkan pekerjaan yang benar-benar berjalan.
            </p>
          </div>
        </section>

        {/* Karier */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="flex flex-col gap-8 rounded-3xl bg-secondary p-8 text-secondary-foreground sm:p-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl leading-tight font-semibold tracking-[-0.02em] sm:text-3xl">
                Ingin bergabung dengan {NAMA_ORGANISASI}?
              </h2>
              <p className="mt-3 max-w-lg leading-relaxed text-secondary-foreground/80">
                Lihat posisi yang sedang dibuka dan kirim lamaran Anda secara
                daring.
              </p>
            </div>
            <Link
              href="/karir"
              className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
            >
              Lihat lowongan
              <ArrowRight className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-5">
            <Image
              src={LOGO_ORGANISASI.src}
              alt={NAMA_ORGANISASI}
              width={LOGO_ORGANISASI.lebar}
              height={LOGO_ORGANISASI.tinggi}
              className="h-11 w-auto"
            />
          </div>
          <div className="text-sm text-muted-foreground sm:text-right">
            <p>Re:Form dikelola oleh tim Human Capital {NAMA_ORGANISASI}.</p>
            <p className="mt-1">
              © {new Date().getFullYear()} Hak cipta dilindungi.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * Ilustrasi tampilan Re:Track: satu pekerjaan proyek dengan tahapnya.
 * Data contoh; tahap dibatalkan tidak dihitung dalam persentase.
 */
function PratinjauReTrack() {
  const tahap = [
    { nama: "Susun kebutuhan formasi", status: "selesai" },
    { nama: "Publikasi lowongan", status: "selesai" },
    { nama: "Seleksi berkas", status: "sedang_jalan" },
    { nama: "Microteaching", status: "dibatalkan" },
    { nama: "Wawancara akhir", status: "belum_mulai" },
  ] as const;

  return (
    <figure className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div
        aria-hidden
        className="absolute -inset-x-6 -top-6 -bottom-10 -z-10 rounded-[2rem] bg-primary/[0.04]"
      />
      <div
        aria-hidden
        className="rounded-2xl bg-card p-6 shadow-[0_24px_48px_-20px_oklch(0.22_0.04_265/0.35)] ring-1 ring-border sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Proyek · Rekrutmen
            </p>
            <p className="mt-1 text-lg font-semibold tracking-tight">
              Rekrutmen guru tahun ajaran baru
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-secondary/30 px-2.5 py-1 text-xs font-medium text-[oklch(0.42_0.09_75)]">
            Sedang jalan
          </span>
        </div>

        <div className="mt-6">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Progres</span>
            <span className="font-semibold tabular-nums">50%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="landing-progres h-full w-1/2 rounded-full bg-primary" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            2 dari 4 tahap selesai · tahap dibatalkan tidak dihitung
          </p>
        </div>

        <ol className="mt-6 space-y-1">
          {tahap.map(({ nama, status }, i) => (
            <li
              key={nama}
              className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm"
            >
              <span
                className="landing-tahap flex size-5 shrink-0 items-center justify-center"
                style={{ animationDelay: `${300 + i * 140}ms` }}
              >
                {status === "selesai" && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
                {status === "sedang_jalan" && (
                  <Loader className="size-4 text-[oklch(0.55_0.12_75)]" />
                )}
                {status === "dibatalkan" && (
                  <X className="size-4 text-muted-foreground/60" />
                )}
                {status === "belum_mulai" && (
                  <Circle className="size-4 text-muted-foreground/50" />
                )}
              </span>
              <span
                className={
                  status === "dibatalkan"
                    ? "text-muted-foreground line-through"
                    : status === "selesai"
                      ? "text-foreground/70"
                      : "font-medium"
                }
              >
                {nama}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div
        aria-hidden
        className="landing-notifikasi absolute -bottom-6 -left-4 flex items-center gap-3 rounded-xl bg-card px-4 py-3 shadow-[0_16px_32px_-16px_oklch(0.22_0.04_265/0.4)] ring-1 ring-border sm:-left-8"
      >
        <CheckCircle2 className="size-5 text-primary" />
        <div className="text-xs">
          <p className="font-semibold">Tahap ditandai selesai</p>
          <p className="text-muted-foreground">Publikasi lowongan</p>
        </div>
      </div>

      <figcaption className="sr-only">
        Ilustrasi tampilan Re:Track: pekerjaan proyek dengan daftar tahap dan
        persentase progres.
      </figcaption>
    </figure>
  );
}
