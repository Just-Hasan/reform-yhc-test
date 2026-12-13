/**
 * Halaman detail lowongan kerja dan form lamaran.
 */

import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarClock,
  Laptop,
  MapPin,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ambilLowonganPublik } from "@/lib/supabase/queries/karir";
import { FormLamaran } from "@/components/features/karir/form-lamaran";
import {
  LABEL_JENIS_KONTRAK,
  LABEL_MODEL_KERJA,
  LABEL_TINGKAT,
  NAMA_ORGANISASI,
  formatGajiPenuh,
  formatTanggalWita,
  label,
  rentangGaji,
  teksTenggat,
} from "@/lib/label-karir";
import { cn } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const lowongan = await ambilLowonganPublik(slug);

  if (!lowongan) {
    return { title: "Lowongan Tidak Ditemukan" };
  }

  return {
    title: `${lowongan.judul} – Karier ${NAMA_ORGANISASI}`,
    description: `Lamar posisi ${lowongan.judul}${
      lowongan.lokasi ? ` di ${lowongan.lokasi}` : ""
    }. ${lowongan.unit ? `Unit: ${lowongan.unit}` : ""}`,
  };
}

export default async function KarirDetailPage({ params }: Props) {
  const { slug } = await params;
  const lowongan = await ambilLowonganPublik(slug);

  if (!lowongan) {
    notFound();
  }

  const gaji = rentangGaji(lowongan, formatGajiPenuh);
  const tenggat = teksTenggat(lowongan.berakhir_pada);

  const ringkasan = [
    lowongan.lokasi && { ikon: MapPin, label: "Lokasi", nilai: lowongan.lokasi },
    lowongan.jenis_kontrak && {
      ikon: Briefcase,
      label: "Jenis kontrak",
      nilai: label(LABEL_JENIS_KONTRAK, lowongan.jenis_kontrak),
    },
    lowongan.model_kerja && {
      ikon: Laptop,
      label: "Model kerja",
      nilai: label(LABEL_MODEL_KERJA, lowongan.model_kerja),
    },
    lowongan.tingkat_pengalaman && {
      ikon: TrendingUp,
      label: "Tingkat pengalaman",
      nilai: label(LABEL_TINGKAT, lowongan.tingkat_pengalaman),
    },
    gaji && { ikon: Wallet, label: "Gaji", nilai: gaji },
    {
      ikon: CalendarClock,
      label: "Batas pendaftaran",
      nilai: lowongan.berakhir_pada
        ? formatTanggalWita(lowongan.berakhir_pada)
        : "Tidak ada batas",
    },
  ].filter(Boolean) as {
    ikon: typeof MapPin;
    label: string;
    nilai: string;
  }[];

  return (
    <>
      {/* Header */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-14 sm:px-6 sm:pt-10 sm:pb-16">
          <Link
            href="/karir"
            className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-primary-foreground/70 transition-colors hover:bg-white/10 hover:text-primary-foreground"
          >
            <ArrowLeft className="size-4" />
            Semua lowongan
          </Link>

          <h1 className="mt-8 max-w-3xl text-3xl leading-tight font-semibold tracking-[-0.025em] text-balance sm:text-4xl">
            {lowongan.judul}
          </h1>
          {lowongan.unit && (
            <p className="mt-3 flex items-center gap-2 text-primary-foreground/75">
              <Building2 className="size-4 shrink-0" />
              {lowongan.unit}
            </p>
          )}
          <div className="mt-5 h-1 w-16 rounded-full bg-secondary" />
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        {/* Ringkasan: di atas pada mobile, menempel di samping pada desktop */}
        <aside className="lg:order-2">
          <div className="rounded-2xl border bg-card p-5 lg:sticky lg:top-24">
            <dl className="space-y-4">
              {ringkasan.map(({ ikon: Ikon, label, nilai }) => (
                <div key={label} className="flex gap-3">
                  <Ikon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-foreground tabular-nums">
                      {nilai}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>

            {tenggat.mendesak && (
              <p className="mt-5 rounded-lg bg-secondary/25 px-3 py-2 text-xs font-medium text-[oklch(0.42_0.09_75)]">
                {tenggat.teks}. Segera kirim lamaran Anda.
              </p>
            )}

            <a
              href="#lamar"
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-secondary text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_8%)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              Lamar posisi ini
              <ArrowDown className="size-4" />
            </a>
          </div>
        </aside>

        {/* Konten */}
        <div className="min-w-0 lg:order-1">
          {lowongan.deskripsi_json && (
            <Bagian judul="Deskripsi pekerjaan">
              {lowongan.deskripsi_json}
            </Bagian>
          )}

          {lowongan.persyaratan_json && (
            <Bagian judul="Persyaratan">{lowongan.persyaratan_json}</Bagian>
          )}

          <section
            id="lamar"
            aria-labelledby="judul-lamar"
            className={cn(
              "scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-8",
              (lowongan.deskripsi_json || lowongan.persyaratan_json) && "mt-4"
            )}
          >
            <h2
              id="judul-lamar"
              className="text-xl font-semibold tracking-tight sm:text-2xl"
            >
              Kirim lamaran
            </h2>
            <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
              Lengkapi data di bawah ini dan unggah CV Anda dalam format PDF.
            </p>
            <FormLamaran lowonganId={lowongan.id} />
          </section>
        </div>
      </div>
    </>
  );
}

function Bagian({
  judul,
  children,
}: {
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-lg font-semibold tracking-tight">{judul}</h2>
      <p className="max-w-[68ch] text-[0.95rem] leading-7 whitespace-pre-line text-foreground/85">
        {children}
      </p>
    </section>
  );
}
