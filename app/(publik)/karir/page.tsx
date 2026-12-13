/**
 * Halaman daftar lowongan kerja publik.
 */

import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, SearchX } from "lucide-react";
import {
  ambilLowonganTerbit,
  ambilJenisKontrak,
  ambilModelKerja,
} from "@/lib/supabase/queries/karir";
import { KartuLowongan } from "@/components/features/karir/kartu-lowongan";
import { FormPencarian } from "@/components/features/karir/form-pencarian";
import {
  LABEL_JENIS_KONTRAK,
  LABEL_MODEL_KERJA,
  NAMA_ORGANISASI,
} from "@/lib/label-karir";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `Lowongan Kerja – Karier di ${NAMA_ORGANISASI}`,
  description: `Lihat lowongan kerja terbaru di ${NAMA_ORGANISASI} dan kirim lamaran Anda secara daring.`,
};

interface Props {
  searchParams: Promise<{
    q?: string;
    jenis?: string;
    model?: string;
    halaman?: string;
  }>;
}

export default async function KarirPage({ searchParams }: Props) {
  const params = await searchParams;
  const pencarian = params.q ?? "";
  const jenisKontrak = params.jenis ?? "";
  const modelKerja = params.model ?? "";
  const halaman = Math.max(1, parseInt(params.halaman ?? "1", 10) || 1);
  const adaFilter = Boolean(pencarian || jenisKontrak || modelKerja);

  const [{ lowongan, total, totalHalaman }, jenisList, modelList] =
    await Promise.all([
      ambilLowonganTerbit({ pencarian, jenisKontrak, modelKerja, halaman }),
      ambilJenisKontrak(),
      ambilModelKerja(),
    ]);

  const hrefHalaman = (page: number) =>
    `/karir?${new URLSearchParams({
      ...(pencarian && { q: pencarian }),
      ...(jenisKontrak && { jenis: jenisKontrak }),
      ...(modelKerja && { model: modelKerja }),
      halaman: page.toString(),
    }).toString()}`;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full border-[3.5rem] border-white/[0.04]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-6 bottom-[-9rem] size-72 rounded-full border-[1.25rem] border-secondary/20"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-24 sm:px-6 sm:pt-20 sm:pb-28">
          <h1 className="max-w-2xl text-4xl leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-5xl">
            Berkarier di {NAMA_ORGANISASI}
          </h1>
          <div className="mt-5 h-1 w-16 rounded-full bg-secondary" />
          <p className="mt-5 max-w-xl text-base leading-relaxed text-primary-foreground/75 sm:text-lg">
            Temukan posisi yang sesuai dengan keahlian Anda, pelajari
            kebutuhannya, dan kirim lamaran langsung secara daring.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Pencarian, menumpang di tepi bawah hero */}
        <div className="relative -mt-10 rounded-2xl bg-card p-3 shadow-[0_12px_32px_-12px_oklch(0.22_0.04_265/0.25)] ring-1 ring-border sm:p-4">
          <FormPencarian
            jenisList={jenisList}
            modelList={modelList}
            labelJenis={LABEL_JENIS_KONTRAK}
            labelModel={LABEL_MODEL_KERJA}
          />
        </div>

        {/* Ringkasan hasil */}
        <div className="mt-12 mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">
            {adaFilter ? "Hasil pencarian" : "Posisi terbuka"}
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            {total} lowongan
            {totalHalaman > 1 && ` · halaman ${halaman} dari ${totalHalaman}`}
          </p>
        </div>

        {lowongan.length === 0 ? (
          <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
            <SearchX
              className="mx-auto size-10 text-muted-foreground/70"
              strokeWidth={1.5}
            />
            <h3 className="mt-4 text-base font-semibold">
              {adaFilter
                ? "Tidak ada lowongan yang cocok"
                : "Belum ada lowongan yang dibuka"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
              {adaFilter
                ? "Coba kata kunci lain atau hapus beberapa filter."
                : "Silakan kembali lagi nanti. Lowongan baru akan tampil di halaman ini."}
            </p>
            {adaFilter && (
              <Link
                href="/karir"
                className="mt-6 inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium transition-colors hover:bg-muted"
              >
                Lihat semua lowongan
              </Link>
            )}
          </div>
        ) : (
          <>
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {lowongan.map((item) => (
                <li key={item.id}>
                  <KartuLowongan lowongan={item} />
                </li>
              ))}
            </ul>

            {totalHalaman > 1 && (
              <nav
                aria-label="Navigasi halaman"
                className="mt-8 flex items-center justify-center gap-1"
              >
                <TautanHalaman
                  href={hrefHalaman(halaman - 1)}
                  nonaktif={halaman <= 1}
                  label="Halaman sebelumnya"
                >
                  <ArrowLeft className="size-4" />
                </TautanHalaman>
                {Array.from({ length: totalHalaman }, (_, i) => i + 1).map(
                  (page) => (
                    <TautanHalaman
                      key={page}
                      href={hrefHalaman(page)}
                      aktif={page === halaman}
                      label={`Halaman ${page}`}
                    >
                      {page}
                    </TautanHalaman>
                  )
                )}
                <TautanHalaman
                  href={hrefHalaman(halaman + 1)}
                  nonaktif={halaman >= totalHalaman}
                  label="Halaman berikutnya"
                >
                  <ArrowRight className="size-4" />
                </TautanHalaman>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  );
}

function TautanHalaman({
  href,
  aktif,
  nonaktif,
  label,
  children,
}: {
  href: string;
  aktif?: boolean;
  nonaktif?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const kelas =
    "inline-flex size-9 items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors";

  if (nonaktif) {
    return (
      <span
        aria-disabled="true"
        aria-label={label}
        className={cn(kelas, "text-muted-foreground/40")}
      >
        {children}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={aktif ? "page" : undefined}
      className={cn(
        kelas,
        aktif
          ? "bg-primary text-primary-foreground"
          : "text-foreground/80 hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </Link>
  );
}
