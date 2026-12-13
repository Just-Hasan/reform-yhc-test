"use client";

/**
 * Panel analitik Time to Hire & Time to Fill beserta Ekspor Excel (.xlsx).
 *
 * Rumus standar HR (Klipfolio / SHRM):
 * - Time to Hire = Tanggal Diterima - Tanggal Melamar
 * - Time to Fill = Tanggal Diterima - Tanggal Requisisi Disetujui (fallback: Tanggal Terbit)
 * - Selisih Internal (Pre-Apply Delay) = Time to Fill - Time to Hire
 */

import Link from "next/link";
import * as XLSX from "xlsx";
import {
  Clock,
  FileSpreadsheet,
  Hourglass,
  Info,
  Timer,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KELAS_STATUS_LAMARAN } from "@/lib/status";
import { formatTanggalSingkat } from "@/lib/tanggal";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import type { DataMetrikRekrutmen } from "@/lib/supabase/queries/lamaran";

function formatHari(nilai: number | null): string {
  if (nilai === null) return "—";
  return `${nilai} hari`;
}

function formatTanggalIso(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function PanelMetrikRekrutmen({
  metrik,
}: {
  metrik: DataMetrikRekrutmen;
}) {
  const { ringkasan, perLowongan, detailDiterima } = metrik;

  const handleEksporExcel = () => {
    const buku = XLSX.utils.book_new();

    // Sheet 1: Ringkasan KPI & Funnel
    const sheetRingkasanData: (string | number)[][] = [
      ["LAPORAN TIME TO HIRE & TIME TO FILL — HUMAN CAPITAL YHC"],
      ["Tanggal Ekspor", tanggalHariIniWita()],
      [],
      ["Metrik", "Nilai", "Keterangan / Rumus"],
      [
        "Time to Hire (Rata-rata)",
        ringkasan.timeToHireHari ?? "-",
        "Hari (Tanggal Diterima - Tanggal Melamar; acuan industri ~24 hari)",
      ],
      [
        "Time to Fill (Rata-rata)",
        ringkasan.timeToFillHari ?? "-",
        "Hari (Tanggal Diterima - Tanggal Requisisi Disetujui / Terbit; acuan ~35+ hari)",
      ],
      [
        "Selisih Internal (Pre-Apply Delay)",
        ringkasan.internalDelayHari ?? "-",
        "Hari (Time to Fill - Time to Hire; waktu proses internal sebelum kandidat melamar)",
      ],
      ["Total Lamaran (Valid Metrik)", ringkasan.total, "Mengecualikan data exclude metrik"],
      ["Lamaran Bulan Ini", ringkasan.bulanIni, "Berdasarkan zona waktu WITA"],
      ["Kandidat Diterima", ringkasan.jumlahDiterima, `Rasio penerimaan ${ringkasan.rasioPenerimaan}%`],
      [],
      ["SEBARAN TAHAP REKRUTMEN (FUNNEL)"],
      ["Tahap", "Jumlah Kandidat"],
      ...ringkasan.funnel.map((f) => [f.label, f.jumlah]),
    ];

    const wsRingkasan = XLSX.utils.aoa_to_sheet(sheetRingkasanData);
    wsRingkasan["!cols"] = [{ wch: 36 }, { wch: 18 }, { wch: 68 }];
    XLSX.utils.book_append_sheet(buku, wsRingkasan, "Ringkasan KPI");

    // Sheet 2: Breakdown per Lowongan
    const sheetLowonganData: (string | number)[][] = [
      [
        "Judul Lowongan",
        "Unit",
        "Status",
        "Jumlah Posisi",
        "Tanggal Requisisi Disetujui",
        "Tanggal Terbit",
        "Total Pelamar",
        "Diterima",
        "Rata-rata Time to Hire (Hari)",
        "Rata-rata Time to Fill (Hari)",
        "Selisih Internal (Hari)",
      ],
      ...perLowongan.map((l) => [
        l.judul,
        l.unit ?? "",
        l.status,
        l.jumlahPosisi,
        formatTanggalIso(l.tanggalRequisisi),
        formatTanggalIso(l.tanggalTerbit),
        l.totalPelamar,
        l.diterima,
        l.rataTimeToHire ?? "",
        l.rataTimeToFill ?? "",
        l.rataInternalDelay ?? "",
      ]),
    ];

    const wsLowongan = XLSX.utils.aoa_to_sheet(sheetLowonganData);
    wsLowongan["!cols"] = [
      { wch: 32 },
      { wch: 22 },
      { wch: 12 },
      { wch: 14 },
      { wch: 24 },
      { wch: 16 },
      { wch: 14 },
      { wch: 12 },
      { wch: 26 },
      { wch: 26 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(buku, wsLowongan, "Per Lowongan");

    // Sheet 3: Detail Kandidat Diterima (format siap olah spreadsheet)
    const sheetDetailData: (string | number)[][] = [
      [
        "Nama Kandidat",
        "Email",
        "Posisi",
        "Unit",
        "Sumber Awal Fill",
        "Tanggal Requisisi / Terbit",
        "Tanggal Melamar",
        "Tanggal Diterima",
        "Time to Hire (Hari)",
        "Time to Fill (Hari)",
        "Selisih Internal (Hari)",
      ],
      ...detailDiterima.map((d) => [
        d.nama,
        d.email,
        d.judulLowongan,
        d.unit ?? "",
        d.sumberAwalFill ?? "",
        formatTanggalIso(d.tanggalRequisisi ?? d.tanggalTerbit),
        formatTanggalIso(d.tanggalMelamar),
        formatTanggalIso(d.tanggalDiterima),
        d.timeToHireHari ?? "",
        d.timeToFillHari ?? "",
        d.internalDelayHari ?? "",
      ]),
    ];

    const wsDetail = XLSX.utils.aoa_to_sheet(sheetDetailData);
    wsDetail["!cols"] = [
      { wch: 26 },
      { wch: 28 },
      { wch: 28 },
      { wch: 20 },
      { wch: 16 },
      { wch: 22 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
      { wch: 18 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(buku, wsDetail, "Detail Kandidat Diterima");

    XLSX.writeFile(
      buku,
      `time-to-hire-fill-${tanggalHariIniWita()}.xlsx`,
      { compression: true }
    );
    toast.success("Laporan Time to Hire & Time to Fill berhasil diekspor (.xlsx)");
  };

  return (
    <div className="space-y-6">
      {/* Action bar & Penjelasan Ringkas */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            Analitik Time to Hire & Time to Fill
          </h2>
          <p className="text-sm text-muted-foreground">
            Mengukur kecepatan pengalaman kandidat (Time to Hire) dan efisiensi
            proses internal organisasi (Time to Fill).
          </p>
        </div>
        <Button onClick={handleEksporExcel} className="w-fit">
          <FileSpreadsheet className="mr-2 size-4" />
          Ekspor Excel (.xlsx)
        </Button>
      </div>

      {/* 4 Kartu KPI Utama */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Time to Hire</span>
              <Timer className="size-4 text-indigo-600 dark:text-indigo-400" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {formatHari(ringkasan.timeToHireHari)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Melamar → Diterima • Acuan industri ~24 hari
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Time to Fill</span>
              <Clock className="size-4 text-amber-600 dark:text-amber-400" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {formatHari(ringkasan.timeToFillHari)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Requisisi disetujui → Diterima • Acuan ~35+ hari
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Selisih Internal (Pre-Apply)</span>
              <Hourglass className="size-4 text-sky-600 dark:text-sky-400" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {formatHari(ringkasan.internalDelayHari)}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Time to Fill − Time to Hire (proses persetujuan & sourcing)
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Kandidat Diterima</span>
              <UserCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {ringkasan.jumlahDiterima}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Dari {ringkasan.total} lamaran ({ringkasan.rasioPenerimaan}% rasio
              penerimaan)
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* Info Rumus */}
      <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            Cara Membaca & Sumber Data
          </p>
          <p>
            <strong>Time to Hire</strong> = Tanggal Diterima − Tanggal Melamar
            (menunjukkan gesekan proses seleksi & wawancara).{" "}
            <strong>Time to Fill</strong> = Tanggal Diterima − Tanggal Requisisi
            Disetujui (bila tanggal requisisi kosong, memakai Tanggal Terbit
            lowongan). Selisih keduanya menunjukkan waktu yang terpakai di
            proses internal sebelum kandidat masuk.
          </p>
        </div>
      </div>

      {/* Pipeline Funnel */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Sebaran Tahap Rekrutmen (Pipeline Funnel)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {ringkasan.funnel.map((tahap) => (
              <div
                key={tahap.status}
                className="flex flex-col gap-1 rounded-lg border bg-muted/20 p-3"
              >
                <span
                  className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    KELAS_STATUS_LAMARAN[tahap.status] ??
                    "bg-muted text-muted-foreground"
                  }`}
                >
                  {tahap.label}
                </span>
                <span className="text-2xl font-semibold tabular-nums">
                  {tahap.jumlah}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Breakdown per Lowongan */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Ringkasan per Lowongan / Posisi
          </CardTitle>
          <CardDescription>
            Perbandingan kecepatan pengisian posisi dan jumlah pelamar di setiap
            lowongan
          </CardDescription>
        </CardHeader>
        <CardContent>
          {perLowongan.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada data lamaran yang dapat dihitung.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lowongan</TableHead>
                    <TableHead>Tgl Requisisi</TableHead>
                    <TableHead className="text-right">Pelamar</TableHead>
                    <TableHead className="text-right">Diterima</TableHead>
                    <TableHead className="text-right">Time to Hire</TableHead>
                    <TableHead className="text-right">Time to Fill</TableHead>
                    <TableHead className="text-right">Selisih Internal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {perLowongan.map((l) => (
                    <TableRow key={l.lowonganId}>
                      <TableCell>
                        <Link
                          href={`/rekrutmen/lowongan/${l.lowonganId}`}
                          className="font-medium hover:underline"
                        >
                          {l.judul}
                        </Link>
                        {l.unit && (
                          <div className="text-xs text-muted-foreground">
                            {l.unit}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {l.tanggalRequisisi
                          ? formatTanggalSingkat(l.tanggalRequisisi)
                          : l.tanggalTerbit
                            ? `${formatTanggalSingkat(l.tanggalTerbit)} (terbit)`
                            : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.totalPelamar}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {l.diterima}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatHari(l.rataTimeToHire)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatHari(l.rataTimeToFill)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatHari(l.rataInternalDelay)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Kandidat Diterima */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Rincian Kandidat Diterima ({detailDiterima.length})
          </CardTitle>
          <CardDescription>
            Data baris per kandidat yang menjadi dasar perhitungan rata-rata
            Time to Hire dan Time to Fill
          </CardDescription>
        </CardHeader>
        <CardContent>
          {detailDiterima.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada kandidat berstatus <strong>Diterima</strong>. Ubah
              status pelamar menjadi <strong>Diterima</strong> untuk mulai
              menghitung Time to Hire dan Time to Fill.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kandidat</TableHead>
                    <TableHead>Posisi</TableHead>
                    <TableHead>Awal Fill</TableHead>
                    <TableHead>Tgl Melamar</TableHead>
                    <TableHead>Tgl Diterima</TableHead>
                    <TableHead className="text-right">Time to Hire</TableHead>
                    <TableHead className="text-right">Time to Fill</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detailDiterima.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <Link
                          href={`/rekrutmen/pelamar/${d.id}`}
                          className="font-medium hover:underline"
                        >
                          {d.nama}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {d.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{d.judulLowongan}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {d.tanggalRequisisi || d.tanggalTerbit ? (
                          <div className="flex items-center gap-1.5">
                            <span>
                              {formatTanggalSingkat(
                                (d.tanggalRequisisi ?? d.tanggalTerbit)!
                              )}
                            </span>
                            {d.sumberAwalFill && (
                              <Badge variant="outline" className="text-[10px]">
                                {d.sumberAwalFill}
                              </Badge>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatTanggalSingkat(d.tanggalMelamar)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {d.tanggalDiterima
                          ? formatTanggalSingkat(d.tanggalDiterima)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatHari(d.timeToHireHari)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatHari(d.timeToFillHari)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
