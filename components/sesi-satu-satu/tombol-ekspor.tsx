"use client";

/**
 * Tombol export data sesi.
 *
 * Satu tombol dengan tiga pilihan: Excel (.xlsx), CSV, dan salin ke
 * clipboard. Data diambil dari server (satu baris per sesi, 48 kolom),
 * lalu file dibuat di sisi klien memakai SheetJS.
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
  async function ambilData(): Promise<(string | number)[][] | null> {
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
    const isi = await ambilData();
    if (!isi) return;

    const lembar = XLSX.utils.aoa_to_sheet(isi);
    lembar["!cols"] = isi[0].map((_, index) => ({
      wch: index < 8 ? 18 : index < 27 ? 10 : 42,
    }));

    const buku = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(buku, lembar, "Sesi Satu-Satu");

    XLSX.writeFile(buku, namaBerkas("xlsx"), { compression: true });

    toast.success(`${isi.length - 1} sesi diekspor ke Excel`);
  }

  async function eksporCsv() {
    const isi = await ambilData();
    if (!isi) return;

    const lembar = XLSX.utils.aoa_to_sheet(isi);
    const csv = XLSX.utils.sheet_to_csv(lembar);

    unduhBerkas(csv, namaBerkas("csv"), "text/csv;charset=utf-8");

    toast.success(`${isi.length - 1} sesi diekspor ke CSV`);
  }

  async function salinKeClipboard() {
    const isi = await ambilData();
    if (!isi) return;

    const lembar = XLSX.utils.aoa_to_sheet(isi);
    const tsv = XLSX.utils.sheet_to_csv(lembar, { FS: "\t" });

    try {
      await navigator.clipboard.writeText(tsv);
      toast.success("Data sesi disalin ke clipboard");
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
          Excel (.xlsx)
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
