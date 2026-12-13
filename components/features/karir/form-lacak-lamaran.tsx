"use client";

/**
 * Form & tampilan stepper pelacakan status lamaran publik (tanpa login).
 * Memverifikasi kombinasi Kode Pelacakan + Email untuk melindungi privasi kandidat.
 */

import { useState, useTransition } from "react";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  lacakStatusLamaran,
  type DataLacakLamaran,
} from "@/lib/actions/lamaran";
import { KELAS_STATUS_LAMARAN, LABEL_STATUS_LAMARAN } from "@/lib/status";
import { formatTanggalSingkat } from "@/lib/tanggal";

const TAHAP_UTAMA = [
  { key: "baru", label: "Lamaran Diterima" },
  { key: "ditinjau", label: "Sedang Ditinjau" },
  { key: "wawancara", label: "Wawancara" },
  { key: "ditawarkan", label: "Penawaran" },
  { key: "diterima", label: "Diterima" },
] as const;

function indeksTahap(status: string): number {
  const idx = TAHAP_UTAMA.findIndex((t) => t.key === status);
  return idx >= 0 ? idx : 0;
}

export function FormLacakLamaran({ kodeAwal = "" }: { kodeAwal?: string }) {
  const [kode, setKode] = useState(kodeAwal);
  const [email, setEmail] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<DataLacakLamaran | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGalat(null);

    startTransition(async () => {
      const res = await lacakStatusLamaran(kode, email);
      if (!res.berhasil || !res.data) {
        setHasil(null);
        setGalat(res.berhasil ? "Data tidak ditemukan." : res.galat);
        return;
      }
      setHasil(res.data);
    });
  };

  const ditolak = hasil?.status === "ditolak";
  const langkahAktif = hasil ? indeksTahap(hasil.status) : 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Periksa Status Lamaran</CardTitle>
          <CardDescription>
            Masukkan kode pelacakan (contoh: YHC-8K4M-92PA) dan alamat email
            yang Anda gunakan saat melamar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lacak-kode">Kode Pelacakan</Label>
                <Input
                  id="lacak-kode"
                  value={kode}
                  onChange={(e) => setKode(e.target.value.toUpperCase())}
                  placeholder="YHC-XXXX-XXXX"
                  className="font-mono uppercase"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lacak-email">Email Pelamar</Label>
                <Input
                  id="lacak-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  required
                />
              </div>
            </div>

            {galat && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span>{galat}</span>
              </div>
            )}

            <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Mencari...
                </>
              ) : (
                <>
                  <Search className="mr-2 size-4" />
                  Lacak Status
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {hasil && (
        <Card>
          <CardHeader className="border-b pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Briefcase className="size-3.5" />
                  <span>{hasil.unitLowongan ?? "Yayasan Hasnur Center"}</span>
                  <span>•</span>
                  <code className="font-mono">{hasil.kodeLacak}</code>
                </div>
                <CardTitle className="text-xl">{hasil.judulLowongan}</CardTitle>
                <CardDescription>
                  Pelamar: <strong className="text-foreground">{hasil.nama}</strong>{" "}
                  • Dilamar pada {formatTanggalSingkat(hasil.dilamarDi)}
                </CardDescription>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                  KELAS_STATUS_LAMARAN[hasil.status] ??
                  "bg-muted text-muted-foreground"
                }`}
              >
                {LABEL_STATUS_LAMARAN[hasil.status] ?? hasil.status}
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {/* Visual Progress Stepper */}
            {ditolak ? (
              <div className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
                <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="space-y-1">
                  <p className="font-medium text-foreground">
                    Proses lamaran belum dapat dilanjutkan
                  </p>
                  <p className="text-muted-foreground">
                    Terima kasih atas minat dan waktu Anda melamar di Yayasan
                    Hasnur Center. Anda tetap dapat melamar posisi lain yang
                    sesuai di halaman Karir.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {TAHAP_UTAMA.map((tahap, idx) => {
                  const selesai = idx < langkahAktif || hasil.status === "diterima";
                  const aktif = idx === langkahAktif && hasil.status !== "diterima";

                  return (
                    <div
                      key={tahap.key}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors ${
                        aktif
                          ? "border-primary bg-primary/5"
                          : selesai
                            ? "border-emerald-500/40 bg-emerald-500/5"
                            : "border-border/60 bg-muted/20 opacity-60"
                      }`}
                    >
                      {selesai ? (
                        <CheckCircle2 className="size-5 text-emerald-600" />
                      ) : aktif ? (
                        <Clock className="size-5 text-primary" />
                      ) : (
                        <span className="flex size-5 items-center justify-center rounded-full border text-[11px] font-medium text-muted-foreground">
                          {idx + 1}
                        </span>
                      )}
                      <span className="text-xs font-medium leading-tight">
                        {tahap.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Timeline Riwayat */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Riwayat Pembaruan
              </h3>
              <ol className="space-y-3 border-l-2 border-border pl-4">
                {hasil.riwayat.map((item, i) => (
                  <li key={`${item.statusKe}-${item.diubahDi}-${i}`} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {LABEL_STATUS_LAMARAN[item.statusKe] ?? item.statusKe}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatTanggalSingkat(item.diubahDi)}
                      </span>
                    </div>
                    {item.catatan && (
                      <p className="text-sm text-muted-foreground">
                        {item.catatan}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
