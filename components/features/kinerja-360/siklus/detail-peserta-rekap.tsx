"use client";

/**
 * Detail Rekap per Peserta 360° (HC View):
 * - 4 Kartu KPI
 * - Tabel Matriks Dimensi × 5 Kelompok + Diri + Skor 360° + Selisih
 * - Panel Analisis Selisih (Kekuatan Tersembunyi vs Titik Buta)
 * - Panel Sinyal Kualitas Data HC (Median vs Mean, Straight-lining, Ragu)
 * - Jawaban Uraian Anonim
 * - 3 Tombol Cetak dengan hierarki visual tegas (termasuk modal audit untuk Rinci per Penilai)
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  FileText,
  Printer,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { catatAuditCetakRinciPenilai360 } from "@/lib/actions/kinerja-360-siklus";
import type { HcReportDTO, SelDimensiKelompok } from "@/lib/360/calculator";
import {
  KELOMPOK_ORANG_LAIN,
  LABEL_KELOMPOK_SINGKAT,
  type BobotKelompokMap,
} from "@/lib/360/types";

function renderSelMatriks(sel: SelDimensiKelompok) {
  if (sel.status === "dinilai" && sel.skor !== null) {
    return (
      <span className="font-semibold tabular-nums">
        {sel.skor.toFixed(2)}
        {sel.jumlah_ragu > 0 && (
          <span
            className="ml-1 text-[10px] font-normal text-amber-600 dark:text-amber-400"
            title={`${sel.jumlah_ragu} jawaban ditandai ragu`}
          >
            ({sel.jumlah_ragu}?)
          </span>
        )}
      </span>
    );
  }
  if (sel.status === "tidak_ditanyakan") {
    return (
      <span
        className="text-muted-foreground/50"
        title="Tidak ada butir untuk kelompok ini pada dimensi ini"
      >
        ·
      </span>
    );
  }
  if (sel.status === "semua_no") {
    return (
      <Badge variant="outline" className="text-[10px]">
        N/O
      </Badge>
    );
  }
  if (sel.status === "opsional_kosong") {
    return (
      <span className="text-muted-foreground" title="Kelompok opsional kosong">
        –
      </span>
    );
  }
  return (
    <span
      className="text-[11px] text-amber-600 dark:text-amber-400"
      title="Belum ada pengisi"
    >
      kosong
    </span>
  );
}

interface DetailPesertaRekapProps {
  siklusId: string;
  hc: HcReportDTO;
  bobot: BobotKelompokMap;
}

export function DetailPesertaRekap({
  siklusId,
  hc,
  bobot,
}: DetailPesertaRekapProps) {
  const [sedangAudit, startTransition] = useTransition();
  const [dialogRinci, setDialogRinci] = useState(false);
  const [alasanRinci, setAlasanRinci] = useState("");

  const penilaiBermasalah = hc.kualitas_data.sinyal_penilai.filter(
    (s) => s.straight_lining || s.ragu_tinggi || s.ekstrem
  );

  const handleBukaCetakRinci = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await catatAuditCetakRinciPenilai360({
        siklusId,
        pesertaId: hc.peserta.id,
        pesertaNama: hc.peserta.nama,
        alasan: alasanRinci,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      setDialogRinci(false);
      setAlasanRinci("");
      toast.success("Akses dicatat ke Log Audit. Membuka laporan rinci...");
      window.open(
        `/kinerja/360/siklus/${siklusId}/cetak/rinci-penilai?pesertaId=${encodeURIComponent(hc.peserta.id)}`,
        "_blank",
        "noopener,noreferrer"
      );
    });
  };

  return (
    <div className="space-y-6">
      {/* Bar Tombol Cetak dengan Hierarki Visual Tegas */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          size="sm"
          nativeButton={false}
          render={
            <Link
              href={`/kinerja/360/siklus/${siklusId}/cetak/hc?pesertaId=${hc.peserta.id}`}
              target="_blank"
            />
          }
        >
          <Printer className="mr-1.5 size-4" />
          Laporan 360° · Versi HC
        </Button>

        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={
            <Link
              href={`/kinerja/360/siklus/${siklusId}/cetak/peserta?pesertaId=${hc.peserta.id}`}
              target="_blank"
            />
          }
        >
          <FileText className="mr-1.5 size-4" />
          Laporan 360° · Versi Peserta
        </Button>

        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => setDialogRinci(true)}
        >
          <ShieldAlert className="mr-1.5 size-4" />
          Rinci per Penilai
        </Button>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Skor 360° (Orang Lain)</CardDescription>
            <CardTitle className="text-3xl tabular-nums text-primary">
              {hc.skor_360 !== null ? hc.skor_360.toFixed(2) : "—"}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Skala {hc.skala_min}–{hc.skala_max} • Median:{" "}
              {hc.skor_median_orang_lain !== null
                ? hc.skor_median_orang_lain.toFixed(2)
                : "—"}
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription>Penilaian Diri</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {hc.skor_diri !== null ? hc.skor_diri.toFixed(2) : "—"}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Bobot 0% (pembanding persepsi)
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription>Selisih (Diri − 360°)</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {hc.selisih_total !== null
                ? `${hc.selisih_total >= 0 ? "+" : ""}${hc.selisih_total.toFixed(2)}`
                : "—"}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Positif = diri lebih tinggi • Negatif = rekan lebih tinggi
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription>Pengisi Selesai</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {hc.progres.terkirim}/{hc.progres.total}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {hc.progres.draf} draf • {hc.progres.belum} belum mulai
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* Peringatan Anonimitas */}
      {hc.kualitas_data.peringatan_anonimitas.length > 0 && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Peringatan Ambang Anonimitas</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 text-xs space-y-0.5">
              {hc.kualitas_data.peringatan_anonimitas.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Matriks Dimensi × 5 Kelompok */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Matriks Dimensi × Kelompok Penilai
          </CardTitle>
          <CardDescription>
            Legenda simbol: <strong>·</strong> tidak ditanyakan •{" "}
            <strong>N/O</strong> semua tidak dapat mengamati •{" "}
            <strong>–</strong> opsional kosong • <strong>kosong</strong> wajib
            belum mengisi • <strong>(n?)</strong> jumlah tanda ragu
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[220px]">Dimensi</TableHead>
                  {KELOMPOK_ORANG_LAIN.map((k) => (
                    <TableHead key={k} className="text-center">
                      <div>{LABEL_KELOMPOK_SINGKAT[k]}</div>
                      <div className="text-[10px] font-normal text-muted-foreground">
                        {bobot[k]?.bobot ?? 0}% (n={hc.progres.per_kelompok[k].terkirim})
                      </div>
                    </TableHead>
                  ))}
                  <TableHead className="text-center bg-muted/40">
                    Skor 360°
                  </TableHead>
                  <TableHead className="text-center">Diri</TableHead>
                  <TableHead className="text-center">Selisih</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hc.dimensi.map((d) => (
                  <TableRow key={d.dimensi_id}>
                    <TableCell>
                      <span className="mr-1.5 font-mono text-xs font-semibold text-primary">
                        {d.kode}
                      </span>
                      <span className="text-sm font-medium">{d.nama}</span>
                    </TableCell>
                    {KELOMPOK_ORANG_LAIN.map((k) => (
                      <TableCell key={k} className="text-center text-sm">
                        {renderSelMatriks(d.sel[k])}
                      </TableCell>
                    ))}
                    <TableCell className="bg-muted/40 text-center font-bold tabular-nums">
                      {d.skor_360 !== null ? d.skor_360.toFixed(2) : "—"}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {d.skor_diri !== null ? d.skor_diri.toFixed(2) : "—"}
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-xs">
                      {d.selisih !== null
                        ? `${d.selisih >= 0 ? "+" : ""}${d.selisih.toFixed(2)}`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Analisis Selisih & Kualitas Data HC */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Analisis Selisih (Gap)</CardTitle>
            <CardDescription>
              Perbandingan persepsi diri terhadap penilaian orang lain
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="size-4" />
                Kekuatan Tersembunyi (Diri &lt; 360°)
              </p>
              {hc.kekuatan_tersembunyi.length === 0 ? (
                <p className="text-xs text-muted-foreground">Tidak ada data.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {hc.kekuatan_tersembunyi.map((k) => (
                    <li
                      key={k.dimensi_id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        <strong>{k.kode}</strong> {k.nama}
                      </span>
                      <Badge variant="secondary" className="tabular-nums">
                        {k.selisih.toFixed(2)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 rounded-lg border p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <TrendingDown className="size-4" />
                Titik Buta (Diri &gt; 360°)
              </p>
              {hc.titik_buta.length === 0 ? (
                <p className="text-xs text-muted-foreground">Tidak ada data.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {hc.titik_buta.map((k) => (
                    <li
                      key={k.dimensi_id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        <strong>{k.kode}</strong> {k.nama}
                      </span>
                      <Badge variant="outline" className="tabular-nums">
                        +{k.selisih.toFixed(2)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sinyal Kualitas Data HC</CardTitle>
            <CardDescription>
              Deteksi straight-lining, nilai ekstrem, dan tingkat keraguan
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-3 text-center">
              <div>
                <p className="text-muted-foreground">Mean vs Median</p>
                <p className="font-semibold tabular-nums">
                  {hc.skor_360?.toFixed(2) ?? "—"} /{" "}
                  {hc.skor_median_orang_lain?.toFixed(2) ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Ragu</p>
                <p className="font-semibold tabular-nums">
                  {hc.kualitas_data.total_ragu} (
                  {hc.kualitas_data.persen_ragu_total}%)
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Total N/O</p>
                <p className="font-semibold tabular-nums">
                  {hc.kualitas_data.total_no}
                </p>
              </div>
            </div>

            {penilaiBermasalah.length === 0 ? (
              <p className="text-muted-foreground">
                Tidak terdeteksi pola straight-lining atau keraguan tinggi (≥
                30%) pada penilai yang sudah mengirim.
              </p>
            ) : (
              <div className="space-y-1.5">
                {penilaiBermasalah.map((s) => (
                  <div
                    key={s.penugasan_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border p-2"
                  >
                    <span className="font-medium">
                      Kelompok {LABEL_KELOMPOK_SINGKAT[s.kelompok]} (rata-rata{" "}
                      {s.rata_rata?.toFixed(2) ?? "—"})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {s.straight_lining && (
                        <Badge variant="destructive" className="text-[10px]">
                          Straight-lining (σ={s.standar_deviasi})
                        </Badge>
                      )}
                      {s.ragu_tinggi && (
                        <Badge variant="secondary" className="text-[10px]">
                          Ragu {s.persen_ragu}%
                        </Badge>
                      )}
                      {s.ekstrem && (
                        <Badge variant="outline" className="text-[10px]">
                          Skor Ekstrem
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Jawaban Uraian (Esai Anonim) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Jawaban Uraian (Anonim — Dilabeli Kelompok Saja)
          </CardTitle>
          <CardDescription>
            Hanya terlihat di tampilan HC; tidak pernah muncul di Laporan Versi
            Peserta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {hc.esai.map((item) => (
            <div key={item.terbuka_id} className="space-y-2">
              <h4 className="text-sm font-semibold">
                <span className="mr-1.5 font-mono text-primary">
                  {item.kode}
                </span>
                {item.judul}
              </h4>
              {item.daftar.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada jawaban uraian.
                </p>
              ) : (
                <div className="space-y-2">
                  {item.daftar.map((d, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border bg-muted/20 p-3 text-sm"
                    >
                      <Badge variant="outline" className="mb-1.5 text-[10px]">
                        {d.label_kelompok}
                      </Badge>
                      <p className="whitespace-pre-line text-sm leading-relaxed">
                        {d.teks}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Dialog Konfirmasi + Alasan Wajib sebelum Rinci per Penilai */}
      <Dialog open={dialogRinci} onOpenChange={setDialogRinci}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="size-5" />
              Akses Laporan Rinci per Penilai (Sangat Rahasia)
            </DialogTitle>
            <DialogDescription>
              Laporan ini menampilkan skor dan uraian lengkap beserta{" "}
              <strong>nama & email masing-masing penilai</strong>. Akses ini
              hanya untuk kalibrasi/investigasi HC dan wajib dicatat ke{" "}
              <code>audit_360</code>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBukaCetakRinci} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="alasan-rinci">Alasan Akses (Wajib)</Label>
              <Textarea
                id="alasan-rinci"
                rows={3}
                value={alasanRinci}
                onChange={(e) => setAlasanRinci(e.target.value)}
                placeholder="Contoh: Verifikasi indikasi straight-lining sebelum sesi kalibrasi HC..."
                required
                minLength={5}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogRinci(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={sedangAudit}
              >
                Catat Audit & Buka Laporan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
