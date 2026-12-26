"use client";

/**
 * Mode Tabel untuk Daftar Pelamar — dirancang untuk menyaring ratusan pelamar secara cepat
 * lengkap dengan checkbox massal, prioritas bintang 1-klik, skor kecocokan CV (ATS/OCR),
 * indikator lampiran (Cover Letter, Dokumen Tambahan, Hasil Tes), dan tahap rekrutmen.
 */

import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  Eye,
  FileText,
  Paperclip,
  Sparkles,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TombolOcrCv } from "./tombol-ocr-cv";
import {
  KELAS_STATUS_LAMARAN,
  LABEL_STATUS_LAMARAN,
  type PrioritasKandidat,
} from "@/lib/status";
import { LABEL_SUB_STATUS_TES } from "@/lib/rekrutmen/tahapan";
import { formatTanggalSingkat } from "@/lib/tanggal";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

interface TabelPelamarProps {
  pelamar: BarisLamaran[];
  selectedIds: Set<number>;
  semuaTerpilih: boolean;
  onTogglePilihSemua: () => void;
  onToggleSelect: (id: number) => void;
  onQuickViewCv: (item: BarisLamaran) => void;
  onUbahPrioritas: (id: number, prioritas: PrioritasKandidat) => void;
  onOcrSelesai?: () => void;
}

function kelasSkorKecocokan(skor: number): string {
  if (skor >= 70) {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (skor >= 45) {
    return "bg-sky-500/15 text-sky-700 dark:text-sky-300";
  }
  return "bg-muted text-muted-foreground";
}

export function TabelPelamar({
  pelamar,
  selectedIds,
  semuaTerpilih,
  onTogglePilihSemua,
  onToggleSelect,
  onQuickViewCv,
  onUbahPrioritas,
  onOcrSelesai,
}: TabelPelamarProps) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10">
              <Checkbox
                checked={semuaTerpilih}
                onCheckedChange={onTogglePilihSemua}
                aria-label="Pilih semua di halaman ini"
              />
            </TableHead>
            <TableHead className="w-10 text-center" title="Prioritas">
              <Star className="mx-auto size-3.5 text-muted-foreground" />
            </TableHead>
            <TableHead>Kandidat</TableHead>
            <TableHead>Lowongan</TableHead>
            <TableHead>Kecocokan CV</TableHead>
            <TableHead>Tahap</TableHead>
            <TableHead className="whitespace-nowrap">Melamar</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pelamar.map((item) => {
            const isChecked = selectedIds.has(item.id);
            const adalahPrioritas = item.prioritas === "tinggi";
            const labelSubTes = item.sub_status_tes
              ? LABEL_SUB_STATUS_TES[item.sub_status_tes]
              : null;

            return (
              <TableRow
                key={item.id}
                className={
                  isChecked
                    ? "bg-primary/[0.04]"
                    : adalahPrioritas
                      ? "bg-amber-500/[0.02]"
                      : undefined
                }
              >
                <TableCell>
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => onToggleSelect(item.id)}
                    aria-label={`Pilih ${item.nama}`}
                  />
                </TableCell>
                <TableCell className="text-center">
                  <button
                    type="button"
                    onClick={() =>
                      onUbahPrioritas(
                        item.id,
                        adalahPrioritas ? "normal" : "tinggi"
                      )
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
                        : "text-muted-foreground/50 hover:bg-muted hover:text-amber-500"
                    }`}
                  >
                    <Star
                      className={`size-4 ${
                        adalahPrioritas ? "fill-amber-400 text-amber-500" : ""
                      }`}
                    />
                  </button>
                </TableCell>

                <TableCell className="max-w-[260px]">
                  <div className="space-y-0.5">
                    <Link
                      href={`/rekrutmen/pelamar/${item.id}`}
                      className="block truncate font-medium hover:text-primary hover:underline"
                    >
                      {item.nama}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      {item.ada_cover_letter && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          <FileText className="size-2.5" />
                          Cover Letter
                        </span>
                      )}
                      {item.jumlah_dokumen_tambahan > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          <Paperclip className="size-2.5" />+
                          {item.jumlah_dokumen_tambahan} dok
                        </span>
                      )}
                      {item.ada_hasil_tes && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                          <ClipboardCheck className="size-2.5" />
                          Hasil Tes
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>

                <TableCell className="max-w-[200px]">
                  <p className="truncate text-sm">{item.judulLowongan}</p>
                  {item.unitLowongan && (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.unitLowongan}
                    </p>
                  )}
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  {item.skor_kecocokan !== null ? (
                    <div className="space-y-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${kelasSkorKecocokan(item.skor_kecocokan)}`}
                        title={
                          item.kata_kunci_cocok.length > 0
                            ? `Cocok: ${item.kata_kunci_cocok.slice(0, 6).join(", ")}`
                            : undefined
                        }
                      >
                        <Sparkles className="size-3" />
                        {item.skor_kecocokan}%
                        {item.status_ekstrak_cv === "ocr" && (
                          <span className="text-[10px] font-normal opacity-80">
                            (OCR)
                          </span>
                        )}
                      </span>
                    </div>
                  ) : item.status_ekstrak_cv === "scan_non_ats" ? (
                    <TombolOcrCv
                      lamaranId={item.id}
                      onSelesai={() => onOcrSelesai?.()}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>

                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium whitespace-nowrap ${KELAS_STATUS_LAMARAN[item.status] ?? "bg-muted text-muted-foreground"}`}
                    >
                      {LABEL_STATUS_LAMARAN[item.status] ?? item.status}
                    </span>
                    {item.status === "tes_tertulis" && labelSubTes && (
                      <span className="text-[10px] text-muted-foreground">
                        {item.mode_tes_tertulis === "online"
                          ? "Online · "
                          : item.mode_tes_tertulis === "offline"
                            ? "Offline · "
                            : ""}
                        {labelSubTes}
                      </span>
                    )}
                  </div>
                </TableCell>

                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatTanggalSingkat(item.dilamar_di)}
                </TableCell>

                <TableCell className="text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 gap-1 px-2 text-[11px]"
                      onClick={() => onQuickViewCv(item)}
                    >
                      <Eye className="size-3" />
                      CV
                    </Button>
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
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
