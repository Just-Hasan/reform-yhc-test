"use client";

/**
 * Portal Pelacakan Status Lamaran Publik (tanpa login).
 * - Menampilkan 5 Parent Category horizontal (Applied -> Screening -> Tes & Wawancara -> Offering -> Selesai)
 * - Aksi kontekstual "Upload / Unggah Ulang Hasil Tes Tertulis" saat status HRMS = `tes_tertulis` (Online)
 * - Pesan penolakan kontekstual otomatis menyesuaikan tahap terakhir sebelum ditolak
 */

import { useState, useTransition } from "react";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  FileUp,
  Loader2,
  Search,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  lacakStatusLamaran,
  unggahHasilTesOnline,
  type DataLacakLamaran,
} from "@/lib/actions/lamaran";
import {
  buatPesanPenolakanOtomatis,
  LABEL_SUB_STATUS_TES,
  PARENT_KATEGORI_PUBLIK,
  petakanStatusKePublik,
} from "@/lib/rekrutmen/tahapan";
import { formatTanggalSingkat } from "@/lib/tanggal";

export function FormLacakLamaran({ kodeAwal = "" }: { kodeAwal?: string }) {
  const [kode, setKode] = useState(kodeAwal);
  const [email, setEmail] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<DataLacakLamaran | null>(null);
  const [isPending, startTransition] = useTransition();
  const [sedangUnggahTes, setSedangUnggahTes] = useState(false);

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

  const handleUploadHasilTes = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !hasil) return;

    setSedangUnggahTes(true);
    try {
      const fd = new FormData();
      fd.set("hasilTes", file);
      const res = await unggahHasilTesOnline(hasil.kodeLacak, email, fd);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Hasil tes berhasil diunggah.");
      const segar = await lacakStatusLamaran(hasil.kodeLacak, email);
      if (segar.berhasil && segar.data) {
        setHasil(segar.data);
      }
    } finally {
      setSedangUnggahTes(false);
    }
  };

  const pemetaanPublik = hasil ? petakanStatusKePublik(hasil.status) : null;
  const tampilkanUploadTesOnline =
    hasil?.status === "tes_tertulis" && hasil.modeTesTertulis === "online";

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

            <Button
              type="submit"
              disabled={isPending}
              className="w-full sm:w-auto"
            >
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

      {hasil && pemetaanPublik && (
        <Card>
          <CardHeader className="border-b pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Briefcase className="size-3.5" />
                  <span>{hasil.unitLowongan ?? "Yayasan Hasnur Centre"}</span>
                  <span>•</span>
                  <code className="font-mono">{hasil.kodeLacak}</code>
                </div>
                <CardTitle className="text-xl">{hasil.judulLowongan}</CardTitle>
                <CardDescription>
                  Pelamar:{" "}
                  <strong className="text-foreground">{hasil.nama}</strong> •
                  Dilamar pada {formatTanggalSingkat(hasil.dilamarDi)}
                </CardDescription>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                  pemetaanPublik.finalState === "diterima"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : pemetaanPublik.finalState === "ditolak"
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : "bg-primary/10 text-primary"
                }`}
              >
                {pemetaanPublik.badgeLabel}
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {/* Stepper Horizontal 5 Langkah Utama Sisi Publik */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {PARENT_KATEGORI_PUBLIK.map((tahap, idx) => {
                const adalahAkhir = idx === 4;
                const ditolak = pemetaanPublik.finalState === "ditolak";
                const diterima = pemetaanPublik.finalState === "diterima";
                const selesai =
                  (!ditolak && idx < pemetaanPublik.indeksLangkah) ||
                  (diterima && adalahAkhir);
                const aktif =
                  !ditolak && !diterima && idx === pemetaanPublik.indeksLangkah;
                const akhirDitolak = ditolak && adalahAkhir;

                const labelLangkah = adalahAkhir
                  ? diterima
                    ? "Diterima"
                    : ditolak
                      ? "Belum Lolos"
                      : tahap.label
                  : tahap.label;

                return (
                  <div
                    key={tahap.kode}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-colors ${
                      akhirDitolak
                        ? "border-rose-500/40 bg-rose-500/5"
                        : aktif
                          ? "border-primary bg-primary/5"
                          : selesai
                            ? "border-emerald-500/40 bg-emerald-500/5"
                            : "border-border/60 bg-muted/20 opacity-60"
                    }`}
                  >
                    {akhirDitolak ? (
                      <XCircle className="size-5 text-rose-600" />
                    ) : selesai ? (
                      <CheckCircle2 className="size-5 text-emerald-600" />
                    ) : aktif ? (
                      <Clock className="size-5 text-primary" />
                    ) : (
                      <span className="flex size-5 items-center justify-center rounded-full border text-[11px] font-medium text-muted-foreground">
                        {idx + 1}
                      </span>
                    )}
                    <span className="text-xs font-semibold leading-tight">
                      {labelLangkah}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {tahap.sublabel}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Ringkasan Status / Pesan Penolakan Kontekstual */}
            {pemetaanPublik.finalState === "ditolak" ? (
              <div className="flex items-start gap-3 rounded-xl border border-rose-500/25 bg-rose-500/5 p-4 text-sm">
                <XCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">
                    Lamaran Belum Dapat Dilanjutkan
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    {buatPesanPenolakanOtomatis(
                      hasil.statusSebelumDitolak,
                      hasil.judulLowongan
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                {pemetaanPublik.keterangan}
              </p>
            )}

            {/* Kartu Aksi Kontekstual: Upload / Upload Ulang Hasil Tes Tertulis Online */}
            {tampilkanUploadTesOnline && (
              <div className="space-y-3 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.04] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileUp className="size-4 text-indigo-600 dark:text-indigo-400" />
                    <p className="text-sm font-semibold">
                      Tes Tertulis Online — Unggah Hasil Tes
                    </p>
                  </div>
                  {hasil.subStatusTes && (
                    <Badge variant="secondary" className="text-xs">
                      {LABEL_SUB_STATUS_TES[hasil.subStatusTes]}
                    </Badge>
                  )}
                </div>

                {hasil.instruksiTes && (
                  <p className="whitespace-pre-line rounded-lg border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
                    {hasil.instruksiTes}
                  </p>
                )}

                {hasil.namaHasilTes && (
                  <p className="text-xs text-muted-foreground">
                    Berkas terakhir diunggah:{" "}
                    <strong className="text-foreground">
                      {hasil.namaHasilTes}
                    </strong>
                    {hasil.hasilTesDiunggahDi &&
                      ` (${formatTanggalSingkat(hasil.hasilTesDiunggahDi)})`}
                  </p>
                )}

                {hasil.subStatusTes !== "lolos_wawancara" && (
                  <div>
                    <label
                      htmlFor="upload-hasil-tes"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      {sedangUnggahTes ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          Mengunggah...
                        </>
                      ) : (
                        <>
                          <Upload className="size-3.5" />
                          {hasil.namaHasilTes
                            ? "Unggah Ulang Hasil Tes"
                            : "Upload Hasil Tes"}
                        </>
                      )}
                      <input
                        id="upload-hasil-tes"
                        type="file"
                        disabled={sedangUnggahTes}
                        accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp"
                        onChange={handleUploadHasilTes}
                        className="sr-only"
                      />
                    </label>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Format PDF, DOCX, JPG, atau PNG (maksimal 8 MB). Anda
                      dapat mengunggah ulang selama hasil tes belum dikunci.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Timeline Riwayat (hanya menampilkan kategori induk publik agar internal tidak bocor) */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Riwayat Pembaruan
              </h3>
              <ol className="space-y-3 border-l-2 border-border pl-4">
                {hasil.riwayat.map((item, i) => {
                  const publikItem = petakanStatusKePublik(item.statusKe);
                  return (
                    <li
                      key={`${item.statusKe}-${item.diubahDi}-${i}`}
                      className="space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {publikItem.badgeLabel}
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
                  );
                })}
              </ol>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
