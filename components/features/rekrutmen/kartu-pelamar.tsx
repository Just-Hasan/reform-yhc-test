"use client";

/**
 * Kartu pelamar (lamaran lowongan kerja).
 * Mendukung:
 * - Mode seleksi (checkbox) untuk bulk actions
 * - Tombol bintang 1-klik untuk menandai kandidat sebagai Prioritas
 * - Quick View CV langsung dari kartu via route handler aman
 */

import Link from "next/link";
import { ArrowRight, Briefcase, Eye, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  KELAS_STATUS_LAMARAN,
  LABEL_STATUS_LAMARAN,
  type PrioritasKandidat,
} from "@/lib/status";
import { formatTanggalSingkat } from "@/lib/tanggal";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

interface KartuPelamarProps {
  pelamar: BarisLamaran[];
  selectedIds?: Set<number>;
  onToggleSelect?: (id: number) => void;
  onQuickViewCv?: (item: BarisLamaran) => void;
  onUbahPrioritas?: (id: number, prioritas: PrioritasKandidat) => void;
}

export function KartuPelamar({
  pelamar,
  selectedIds,
  onToggleSelect,
  onQuickViewCv,
  onUbahPrioritas,
}: KartuPelamarProps) {
  if (pelamar.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <Briefcase className="size-8 text-muted-foreground/60" />
        <p className="text-sm font-medium">Belum ada pelamar</p>
        <p className="text-xs text-muted-foreground">
          Lamaran yang masuk akan tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {pelamar.map((item) => {
        const isChecked = selectedIds?.has(item.id) ?? false;
        const adalahPrioritas = item.prioritas === "tinggi";

        return (
          <div
            key={item.id}
            className={`group relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md ${
              isChecked
                ? "border-primary/60 bg-primary/[0.03]"
                : adalahPrioritas
                  ? "border-amber-400/60 bg-amber-500/[0.02]"
                  : "border-border/70"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {onToggleSelect && (
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => onToggleSelect(item.id)}
                    aria-label={`Pilih ${item.nama}`}
                  />
                )}
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {item.nama
                    .split(" ")
                    .slice(0, 2)
                    .map((bagian) => bagian.charAt(0).toUpperCase())
                    .join("")}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {onUbahPrioritas ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUbahPrioritas(
                        item.id,
                        adalahPrioritas ? "normal" : "tinggi"
                      )
                    }
                    aria-label={
                      adalahPrioritas
                        ? `Hapus ${item.nama} dari prioritas`
                        : `Tandai ${item.nama} sebagai prioritas`
                    }
                    aria-pressed={adalahPrioritas}
                    title={
                      adalahPrioritas
                        ? "Kandidat Prioritas (klik untuk hapus)"
                        : "Tandai sebagai Prioritas"
                    }
                    className={`inline-flex size-7 items-center justify-center rounded-full transition-colors ${
                      adalahPrioritas
                        ? "bg-amber-500/15 text-amber-500 hover:bg-amber-500/25"
                        : "text-muted-foreground/60 hover:bg-muted hover:text-amber-500"
                    }`}
                  >
                    <Star
                      className={`size-4 ${adalahPrioritas ? "fill-amber-400 text-amber-500" : ""}`}
                    />
                  </button>
                ) : (
                  adalahPrioritas && (
                    <span
                      title="Kandidat Prioritas"
                      className="inline-flex size-6 items-center justify-center rounded-full bg-amber-500/15"
                    >
                      <Star className="size-3.5 fill-amber-400 text-amber-500" />
                    </span>
                  )
                )}

                <span
                  className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_LAMARAN[item.status] ?? "bg-muted text-muted-foreground"}`}
                >
                  {LABEL_STATUS_LAMARAN[item.status] ?? item.status}
                </span>
              </div>
            </div>

            <Link
              href={`/rekrutmen/pelamar/${item.id}`}
              className="flex flex-1 flex-col gap-1"
            >
              <p className="truncate font-medium transition-colors group-hover:text-primary">
                {item.nama}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {item.judulLowongan}
              </p>
              <p className="truncate text-xs text-muted-foreground/80">
                {item.email}
              </p>
            </Link>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
              <span>{formatTanggalSingkat(item.dilamar_di)}</span>
              <div className="flex items-center gap-1.5">
                {onQuickViewCv && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 gap-1 px-2 text-[11px]"
                    onClick={() => onQuickViewCv(item)}
                  >
                    <Eye className="size-3" />
                    Lihat CV
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-7 gap-1 px-2 text-[11px] text-primary"
                  nativeButton={false}
                  render={<Link href={`/rekrutmen/pelamar/${item.id}`} />}
                >
                  Detail
                  <ArrowRight className="size-3" />
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
