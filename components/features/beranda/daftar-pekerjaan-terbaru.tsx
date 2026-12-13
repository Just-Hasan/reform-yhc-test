/**
 * Daftar pekerjaan terbaru di beranda, lengkap dengan progress bar.
 */

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import {
  KELAS_STATUS_PERSETUJUAN,
  LABEL_JENIS_PEKERJAAN,
  LABEL_STATUS_PERSETUJUAN,
} from "@/lib/status";
import { formatTanggalSingkat } from "@/lib/tanggal";
import type { BarisPekerjaanRingkas } from "@/lib/supabase/queries/beranda";

export function DaftarPekerjaanTerbaru({
  pekerjaan,
}: {
  pekerjaan: BarisPekerjaanRingkas[];
}) {
  if (pekerjaan.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <p className="text-sm font-medium">Belum ada pekerjaan</p>
        <p className="text-xs text-muted-foreground">
          Pekerjaan yang dibuat akan tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pekerjaan.map((item) => (
        <Link
          key={item.id}
          href={`/pekerjaan/${item.id}`}
          className="group block space-y-2 rounded-lg border border-transparent p-2.5 transition-colors hover:border-border hover:bg-accent/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                {item.nama}
                {item.privat && (
                  <Lock className="size-3 shrink-0 text-muted-foreground" />
                )}
              </p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <span>{LABEL_JENIS_PEKERJAAN[item.jenis] ?? item.jenis}</span>
                <span aria-hidden>•</span>
                <span>{formatTanggalSingkat(item.tanggal)}</span>
                {item.penanggung_jawab && (
                  <>
                    <span aria-hidden>•</span>
                    <span className="truncate">{item.penanggung_jawab}</span>
                  </>
                )}
              </p>
            </div>

            <span
              className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_PERSETUJUAN[item.status_persetujuan] ?? "bg-muted text-muted-foreground"}`}
            >
              {LABEL_STATUS_PERSETUJUAN[item.status_persetujuan] ??
                item.status_persetujuan}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Progress
              value={item.persentase ?? 0}
              className="h-1.5 flex-1 [&_[data-slot=progress-indicator]]:bg-primary"
            />
            <span className="w-9 text-right text-xs font-medium tabular-nums text-muted-foreground">
              {item.persentase ?? 0}%
            </span>
            <ArrowRight className="size-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
        </Link>
      ))}
    </div>
  );
}
