/**
 * Baris lowongan untuk halaman daftar.
 */

import Link from "next/link";
import { type LowonganPublik } from "@/lib/supabase/queries/karir";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  Laptop,
  MapPin,
  Wallet,
} from "lucide-react";
import {
  LABEL_JENIS_KONTRAK,
  LABEL_MODEL_KERJA,
  label,
  rentangGaji,
  teksTenggat,
} from "@/lib/label-karir";
import { cn } from "@/lib/utils";

interface KartuLowonganProps {
  lowongan: LowonganPublik;
}

export function KartuLowongan({ lowongan }: KartuLowonganProps) {
  const gaji = rentangGaji(lowongan);
  const tenggat = teksTenggat(lowongan.berakhir_pada);

  const meta = [
    lowongan.lokasi && { ikon: MapPin, teks: lowongan.lokasi },
    lowongan.jenis_kontrak && {
      ikon: Briefcase,
      teks: label(LABEL_JENIS_KONTRAK, lowongan.jenis_kontrak),
    },
    lowongan.model_kerja && {
      ikon: Laptop,
      teks: label(LABEL_MODEL_KERJA, lowongan.model_kerja),
    },
  ].filter(Boolean) as { ikon: typeof MapPin; teks: string }[];

  return (
    <Link
      href={`/karir/${lowongan.slug}`}
      className="group relative flex flex-col gap-4 px-5 py-5 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:flex-row sm:items-center sm:gap-6 sm:px-6"
    >
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
          {lowongan.judul}
        </h3>
        {lowongan.unit && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Building2 className="size-3.5 shrink-0" />
            {lowongan.unit}
          </p>
        )}

        {meta.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-foreground/75">
            {meta.map(({ ikon: Ikon, teks }) => (
              <li key={teks} className="flex items-center gap-1.5">
                <Ikon className="size-3.5 shrink-0 text-muted-foreground" />
                {teks}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
        {gaji && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground tabular-nums">
            <Wallet className="size-3.5 text-muted-foreground" />
            {gaji}
          </p>
        )}
        <p
          className={cn(
            "flex items-center gap-1.5 text-xs",
            tenggat.mendesak
              ? "rounded-full bg-secondary/25 px-2 py-0.5 font-medium text-[oklch(0.42_0.09_75)]"
              : "text-muted-foreground"
          )}
        >
          <CalendarClock className="size-3.5" />
          {tenggat.teks}
        </p>
      </div>

      <ArrowRight
        aria-hidden
        className="hidden size-5 shrink-0 text-muted-foreground transition-[transform,color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1 group-hover:text-primary sm:block"
      />
    </Link>
  );
}
