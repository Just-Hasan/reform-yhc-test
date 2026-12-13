"use client";

/**
 * Kartu pelamar (lamaran lowongan kerja).
 * Mendukung mode seleksi opsional (checkbox) untuk bulk actions di halaman Pelamar.
 */

import Link from "next/link";
import { ArrowRight, Briefcase } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { LABEL_STATUS_LAMARAN, KELAS_STATUS_LAMARAN } from "@/lib/status";
import { formatTanggalSingkat } from "@/lib/tanggal";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

interface KartuPelamarProps {
  pelamar: BarisLamaran[];
  selectedIds?: Set<number>;
  onToggleSelect?: (id: number) => void;
}

export function KartuPelamar({
  pelamar,
  selectedIds,
  onToggleSelect,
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

        return (
          <div
            key={item.id}
            className={`group relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md ${
              isChecked
                ? "border-primary/60 bg-primary/[0.03]"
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
              <span
                className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_LAMARAN[item.status] ?? "bg-muted text-muted-foreground"}`}
              >
                {LABEL_STATUS_LAMARAN[item.status] ?? item.status}
              </span>
            </div>

            <Link
              href={`/rekrutmen/pelamar/${item.id}`}
              className="flex flex-1 flex-col gap-3"
            >
              <div className="space-y-0.5">
                <p className="truncate font-medium group-hover:text-primary transition-colors">
                  {item.nama}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.judulLowongan}
                </p>
                <p className="truncate text-xs text-muted-foreground/80">
                  {item.email}
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span>{formatTanggalSingkat(item.dilamar_di)}</span>
                <span className="inline-flex items-center gap-1 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  Detail <ArrowRight className="size-3" />
                </span>
              </div>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
