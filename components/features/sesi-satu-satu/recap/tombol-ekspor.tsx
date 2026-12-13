"use client";

/**
 * Tombol export data sesi.
 *
 * - Excel (.xlsx) menghasilkan workbook multi-sheet (Ringkasan & eNPS,
 *   Daftar Sesi, Skor & Alasan, Percakapan & Masukan, Isu & Tindak Lanjut).
 * - CSV dan Salin ke clipboard mengekspor sheet utama "Daftar Sesi".
 */

import { useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { ChevronDown, ClipboardCopy, FileSpreadsheet, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { eksporDataSesi } from "@/lib/actions/sesi-satu-satu";
import type { HasilEksporSesi } from "@/lib/ekspor-sesi";

/** Nama file export, memakai tanggal WITA. */
function namaBerkas(ekstensi: string): string {
  const hari = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
  }).format(new Date());

  return `sesi-satu-satu-${hari}.${ekstensi}`;
}

/** Unduh teks sebagai file. BOM dipakai agar Excel membaca UTF-8. */
function unduhBerkas(teks: string, nama: string, tipe: string): void {
  const blob = new Blob(["\uFEFF" + teks], { type: tipe });
  const url = URL.createObjectURL(blob);

  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = nama;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();

  URL.revokeObjectURL(url);
}

export function TombolEksporData() {
  const [sibuk, setSibuk] = useState(false);

  /** Ambil data export dari server. Null bila gagal. */
  async function ambilData(): Promise<HasilEksporSesi | null> {
    setSibuk(true);
    const hasil = await eksporDataSesi();
    setSibuk(false);

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return null;
    }

    return hasil.data ?? null;
  }

  async function eksporXlsx() {
    const data = await ambilData();
    if (!data) return;

    const buku = XLSX.utils.book_new();
    for (const item of data.lembar) {
      const lembar = XLSX.utils.aoa_to_sheet(item.baris);
      lembar["!cols"] = item.lebarKolom.map((wch) => ({ wch }));
      XLSX.utils.book_append_sheet(buku, lembar, item.nama);
    }

    XLSX.writeFile(buku, namaBerkas("xlsx"), { compression: true });

    toast.success(
      `${data.jumlahSesi} sesi diekspor ke Excel (${data.lembar.length} sheet)`
    );
  }

  async function eksporCsv() {
    const data = await ambilData();
    if (!data) return;

    const utama =
      data.lembar.find((l) => l.nama === "Daftar Sesi") ?? data.lembar[0];
    const lembar = XLSX.utils.aoa_to_sheet(utama.baris);
    const csv = XLSX.utils.sheet_to_csv(lembar);

    unduhBerkas(csv, namaBerkas("csv"), "text/csv;charset=utf-8");

    toast.success(`${data.jumlahSesi} sesi diekspor ke CSV`);
  }

  async function salinKeClipboard() {
    const data = await ambilData();
    if (!data) return;

    const utama =
      data.lembar.find((l) => l.nama === "Daftar Sesi") ?? data.lembar[0];
    const lembar = XLSX.utils.aoa_to_sheet(utama.baris);
    const tsv = XLSX.utils.sheet_to_csv(lembar, { FS: "\t" });

    try {
      await navigator.clipboard.writeText(tsv);
      toast.success("Daftar sesi disalin ke clipboard");
    } catch {
      toast.error("Clipboard tidak dapat diakses. Gunakan export CSV.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" disabled={sibuk}>
            {sibuk ? "Menyiapkan..." : "Export"}
            <ChevronDown className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={eksporXlsx}>
          <FileSpreadsheet className="size-4 mr-2" />
          Excel (.xlsx) — 5 sheet
        </DropdownMenuItem>
        <DropdownMenuItem onClick={eksporCsv}>
          <FileText className="size-4 mr-2" />
          CSV (.csv)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={salinKeClipboard}>
          <ClipboardCopy className="size-4 mr-2" />
          Salin ke clipboard
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
