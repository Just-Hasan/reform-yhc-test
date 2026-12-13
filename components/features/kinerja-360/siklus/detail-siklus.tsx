"use client";

/**
 * Dashboard Detail Siklus 360°:
 * - Tab 1: Monitoring & Penugasan (KPI, Tabel Penilai + Reminder Brevo, Tabel Penugasan + Buka Kunci)
 * - Tab 2: Ringkasan Lintas Peserta (Perbandingan Skor, Sakelar Hasil Peserta, Cetak Slide 16:9)
 * - Tab 3: Log Audit & Analisis Butir (Riwayat audit_360 + Peringkat butir ragu/N/O)
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Mail,
  Plus,
  Presentation,
  Rocket,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  aturHasilDibukaSiklus360,
  bukaKunciPenugasan360,
  deploySiklus360,
  hapusPenugasan360,
  kirimEmailSiklus360,
  tambahPenugasanDiSiklus360,
  ubahKelompokPenugasan360,
  ubahStatusSiklus360,
} from "@/lib/actions/kinerja-360-siklus";
import type { DetailSiklusLengkap } from "@/lib/360/queries";
import {
  KELOMPOK_PENILAI,
  LABEL_KELOMPOK_SINGKAT,
  LABEL_STATUS_PENUGASAN,
  LABEL_STATUS_SIKLUS,
  type KelompokPenilai,
} from "@/lib/360/types";

function formatWaktuSingkat(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Makassar",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DetailSiklus360({ detail }: { detail: DetailSiklusLengkap }) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const { siklus, peserta, penilai, penugasan, audit, rekapPeserta, analisisButir } =
    detail;

  // Dialog Buka Kunci
  const [dialogBukaKunci, setDialogBukaKunci] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [alasanBukaKunci, setAlasanBukaKunci] = useState("");
  const [kosongkanJawaban, setKosongkanJawaban] = useState(false);

  // Dialog Tambah Penugasan
  const [dialogTambahPg, setDialogTambahPg] = useState(false);
  const [pgPesertaId, setPgPesertaId] = useState(peserta[0]?.id ?? "");
  const [pgNama, setPgNama] = useState("");
  const [pgEmail, setPgEmail] = useState("");
  const [pgKelompok, setPgKelompok] = useState<KelompokPenilai>("peer");

  // Konfirmasi sakelar hasil peserta
  const [dialogHasil, setDialogHasil] = useState<boolean | null>(null);

  // Konfirmasi hapus penugasan
  const [hapusPgId, setHapusPgId] = useState<string | null>(null);

  const pesertaMap = new Map(peserta.map((p) => [p.id, p]));
  const penilaiMap = new Map(penilai.map((r) => [r.id, r]));

  const jmlTotal = penugasan.length;
  const jmlTerkirim = penugasan.filter((p) => p.status === "terkirim").length;
  const jmlDraf = penugasan.filter((p) => p.status === "draf").length;
  const jmlBelum = penugasan.filter((p) => p.status === "belum").length;

  const handleSalinTautan = async () => {
    const url = `${window.location.origin}/360/${siklus.token_publik}`;
    await navigator.clipboard.writeText(url);
    toast.success("Tautan publik disalin ke clipboard.");
  };

  const handleKirimEmail = (
    jenis: "undangan" | "pengingat",
    penilaiIds?: string[]
  ) => {
    startTransition(async () => {
      const res = await kirimEmailSiklus360({
        siklusId: siklus.id,
        jenis,
        penilaiIds,
      });
      if (!res.berhasil) toast.error(res.galat);
      else toast.success(res.pesan);
      router.refresh();
    });
  };

  const handleBukaKunci = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialogBukaKunci) return;
    startTransition(async () => {
      const res = await bukaKunciPenugasan360({
        siklusId: siklus.id,
        penugasanId: dialogBukaKunci.id,
        alasan: alasanBukaKunci,
        kosongkanJawaban,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan);
      setDialogBukaKunci(null);
      setAlasanBukaKunci("");
      setKosongkanJawaban(false);
      router.refresh();
    });
  };

  const handleTambahPenugasan = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await tambahPenugasanDiSiklus360({
        siklusId: siklus.id,
        pesertaId: pgPesertaId,
        penilaiNama: pgNama,
        penilaiEmail: pgEmail,
        kelompok: pgKelompok,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan);
      setDialogTambahPg(false);
      setPgNama("");
      setPgEmail("");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Aksi Siklus */}
      <Card size="sm">
        <CardContent className="flex flex-col gap-3 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{LABEL_STATUS_SIKLUS[siklus.status]}</Badge>
              <Badge variant="outline">
                Tautan: {siklus.tautan_mulai} s.d. {siklus.tautan_akhir} (WITA)
              </Badge>
              {siklus.hasil_dibuka && (
                <Badge variant="secondary">Hasil Versi Peserta Dibuka</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Instrumen terkunci:{" "}
              <strong>
                {siklus.snapshot_instrumen_json?.nama ??
                  "Belum di-deploy (Rancangan)"}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {siklus.status === "rancangan" ? (
              <Button
                type="button"
                size="sm"
                disabled={sedangProses}
                onClick={() =>
                  startTransition(async () => {
                    const res = await deploySiklus360(siklus.id);
                    if (!res.berhasil) toast.error(res.galat);
                    else toast.success(res.pesan);
                    router.refresh();
                  })
                }
              >
                <Rocket className="mr-1.5 size-4" />
                Deploy Sekarang
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSalinTautan}
                >
                  <Copy className="mr-1.5 size-4" />
                  Salin Tautan Publik
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={
                    <a
                      href={`/360/${siklus.token_publik}`}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <ExternalLink className="mr-1.5 size-4" />
                  Buka Portal
                </Button>
                {siklus.status === "berjalan" && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={sedangProses}
                      onClick={() => handleKirimEmail("undangan")}
                    >
                      <Mail className="mr-1.5 size-4" />
                      Kirim Undangan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={sedangProses}
                      onClick={() => handleKirimEmail("pengingat")}
                    >
                      <Bell className="mr-1.5 size-4" />
                      Ingatkan Belum Selesai
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={sedangProses}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await ubahStatusSiklus360(
                            siklus.id,
                            "terkunci"
                          );
                          if (!res.berhasil) toast.error(res.galat);
                          else toast.success(res.pesan);
                          router.refresh();
                        })
                      }
                    >
                      <Lock className="mr-1.5 size-4" />
                      Kunci Siklus
                    </Button>
                  </>
                )}
                {siklus.status === "terkunci" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sedangProses}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await ubahStatusSiklus360(
                          siklus.id,
                          "berjalan"
                        );
                        if (!res.berhasil) toast.error(res.galat);
                        else toast.success(res.pesan);
                        router.refresh();
                      })
                    }
                  >
                    <LockOpen className="mr-1.5 size-4" />
                    Buka Kembali
                  </Button>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4 KPI Ringkas */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Total Penugasan</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{jmlTotal}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Terkirim</CardDescription>
            <CardTitle className="text-3xl tabular-nums text-emerald-600 dark:text-emerald-400">
              {jmlTerkirim}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Sedang Draf</CardDescription>
            <CardTitle className="text-3xl tabular-nums text-amber-600 dark:text-amber-400">
              {jmlDraf}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Belum Membuka</CardDescription>
            <CardTitle className="text-3xl tabular-nums text-muted-foreground">
              {jmlBelum}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Tabs Utama */}
      <Tabs defaultValue="monitoring" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="monitoring">Monitoring & Penugasan</TabsTrigger>
          <TabsTrigger value="ringkasan">
            Ringkasan Lintas Peserta ({peserta.length})
          </TabsTrigger>
          <TabsTrigger value="audit">
            Log Audit & Analisis Butir ({audit.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: MONITORING & PENUGASAN */}
        <TabsContent value="monitoring" className="space-y-5">
          {/* Tabel per Penilai */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Progres per Penilai ({penilai.length} email unik)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Penilai</TableHead>
                      <TableHead>Progres</TableHead>
                      <TableHead>Terakhir Masuk</TableHead>
                      <TableHead>Terakhir Diingatkan</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {penilai.map((r) => {
                      const tugasR = penugasan.filter(
                        (p) => p.penilai_id === r.id
                      );
                      const selesai = tugasR.filter(
                        (p) => p.status === "terkirim"
                      ).length;
                      const belumSelesai = tugasR.length - selesai;

                      return (
                        <TableRow key={r.id}>
                          <TableCell>
                            <div className="font-medium text-sm">{r.nama}</div>
                            <div className="text-xs text-muted-foreground">
                              {r.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                belumSelesai === 0 && tugasR.length > 0
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {selesai}/{tugasR.length} selesai
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatWaktuSingkat(r.terakhir_masuk_pada)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatWaktuSingkat(r.terakhir_diingatkan_pada)}
                          </TableCell>
                          <TableCell className="text-right">
                            {siklus.status === "berjalan" &&
                              belumSelesai > 0 && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  disabled={sedangProses}
                                  onClick={() =>
                                    handleKirimEmail("pengingat", [r.id])
                                  }
                                >
                                  <Bell className="mr-1 size-3" />
                                  Ingatkan
                                </Button>
                              )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Tabel Matriks Penugasan */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Daftar Seluruh Penugasan ({penugasan.length})
                </CardTitle>
                <CardDescription>
                  Ubah kedudukan (sebelum terkirim), buka kunci jawaban terkirim
                  (tercatat di audit), atau tambah penugasan baru.
                </CardDescription>
              </div>
              {siklus.status !== "selesai" && siklus.status !== "terkunci" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDialogTambahPg(true)}
                >
                  <Plus className="mr-1.5 size-4" />
                  Tambah Penugasan
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Peserta Dinilai</TableHead>
                      <TableHead>Penilai</TableHead>
                      <TableHead>Kedudukan</TableHead>
                      <TableHead>Status & Progres</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {penugasan.map((pg) => {
                      const ps = pesertaMap.get(pg.peserta_id);
                      const r = penilaiMap.get(pg.penilai_id);
                      return (
                        <TableRow key={pg.id}>
                          <TableCell className="font-medium text-sm">
                            {ps?.nama ?? "—"}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{r?.nama ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">
                              {r?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {pg.status !== "terkirim" ? (
                              <Select
                                value={pg.kelompok}
                                disabled={sedangProses}
                                onValueChange={(v) => {
                                  if (!v || v === pg.kelompok) return;
                                  startTransition(async () => {
                                    const res = await ubahKelompokPenugasan360({
                                      siklusId: siklus.id,
                                      penugasanId: pg.id,
                                      kelompokBaru: v as KelompokPenilai,
                                    });
                                    if (!res.berhasil) toast.error(res.galat);
                                    else toast.success(res.pesan);
                                    router.refresh();
                                  });
                                }}
                              >
                                <SelectTrigger className="h-8 w-[125px] text-xs">
                                  <SelectValue>
                                    {(val: string | null) =>
                                      val
                                        ? (LABEL_KELOMPOK_SINGKAT[
                                            val as KelompokPenilai
                                          ] ?? val)
                                        : "Kelompok"
                                    }
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {KELOMPOK_PENILAI.map((k) => (
                                    <SelectItem key={k} value={k}>
                                      {LABEL_KELOMPOK_SINGKAT[k]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge variant="outline">
                                {LABEL_KELOMPOK_SINGKAT[pg.kelompok]}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={
                                  pg.status === "terkirim"
                                    ? "default"
                                    : pg.status === "draf"
                                      ? "secondary"
                                      : "outline"
                                }
                              >
                                {LABEL_STATUS_PENUGASAN[pg.status]}
                              </Badge>
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {pg.butir_terisi}/{pg.butir_wajib} butir
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {pg.status === "terkirim" && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  onClick={() =>
                                    setDialogBukaKunci({
                                      id: pg.id,
                                      label: `${r?.nama ?? ""} → ${ps?.nama ?? ""}`,
                                    })
                                  }
                                >
                                  <LockOpen className="mr-1 size-3" />
                                  Buka Kunci
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="text-destructive"
                                onClick={() => setHapusPgId(pg.id)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: RINGKASAN LINTAS PESERTA */}
        <TabsContent value="ringkasan" className="space-y-4">
          <Card size="sm">
            <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">
                  Akses Laporan Versi Peserta & Cetak Ringkasan
                </p>
                <p className="text-xs text-muted-foreground">
                  Jika dibuka, peserta dapat melihat Laporan Versi Peserta
                  (terlebur & tersamarkan &lt;{" "}
                  {siklus.kebijakan_json?.min_anonimitas ?? 3} penilai, tanpa
                  esai) lewat portal <code>/360/[token]</code>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={siklus.hasil_dibuka ? "outline" : "default"}
                  disabled={!siklus.snapshot_instrumen_json || sedangProses}
                  onClick={() => setDialogHasil(!siklus.hasil_dibuka)}
                >
                  {siklus.hasil_dibuka ? (
                    <>
                      <EyeOff className="mr-1.5 size-4" />
                      Kunci Hasil Peserta
                    </>
                  ) : (
                    <>
                      <Eye className="mr-1.5 size-4" />
                      Buka Hasil untuk Peserta
                    </>
                  )}
                </Button>
                {siklus.snapshot_instrumen_json && (
                  <Button
                    size="sm"
                    variant="secondary"
                    nativeButton={false}
                    render={
                      <Link
                        href={`/kinerja/360/siklus/${siklus.id}/cetak/slide`}
                        target="_blank"
                      />
                    }
                  >
                    <Presentation className="mr-1.5 size-4" />
                    Slide Ringkasan 16:9
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Peserta</TableHead>
                      <TableHead className="text-right">Skor 360°</TableHead>
                      <TableHead className="text-right">Skor Diri</TableHead>
                      <TableHead className="text-right">Selisih</TableHead>
                      <TableHead>Pengisi Selesai</TableHead>
                      <TableHead>Catatan / Peringatan</TableHead>
                      <TableHead className="text-right">Rekap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rekapPeserta.map(({ peserta: ps, hc }) => (
                      <TableRow key={ps.id}>
                        <TableCell>
                          <div className="font-medium text-sm">{ps.nama}</div>
                          <div className="text-xs text-muted-foreground">
                            {ps.jabatan ?? "—"}
                            {ps.unit_nama ? ` • ${ps.unit_nama}` : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {hc?.skor_360 !== null && hc?.skor_360 !== undefined
                            ? hc.skor_360.toFixed(2)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {hc?.skor_diri !== null && hc?.skor_diri !== undefined
                            ? hc.skor_diri.toFixed(2)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {hc?.selisih_total !== null &&
                          hc?.selisih_total !== undefined
                            ? `${hc.selisih_total >= 0 ? "+" : ""}${hc.selisih_total.toFixed(2)}`
                            : "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {hc ? (
                            <div>
                              <span className="font-medium">
                                {hc.progres.terkirim}/{hc.progres.total}
                              </span>{" "}
                              <span className="text-muted-foreground">
                                ({hc.progres.draf} draf, {hc.progres.belum}{" "}
                                belum)
                              </span>
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {hc &&
                          hc.kualitas_data.peringatan_anonimitas.length > 0 ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="size-3.5 shrink-0" />
                              {hc.kualitas_data.peringatan_anonimitas.length}{" "}
                              kelompok &lt; ambang anonimitas
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Aman</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {siklus.snapshot_instrumen_json ? (
                            <Button
                              size="xs"
                              variant="outline"
                              nativeButton={false}
                              render={
                                <Link
                                  href={`/kinerja/360/siklus/${siklus.id}/peserta/${ps.id}`}
                                />
                              }
                            >
                              Detail Rekap
                              <ArrowRight className="ml-1 size-3" />
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Belum deploy
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: LOG AUDIT & ANALISIS BUTIR */}
        <TabsContent value="audit" className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Peringkat Butir Ragu / N/O Tertinggi
              </CardTitle>
              <CardDescription>
                Bantu tim HR menemukan redaksi pertanyaan yang paling sering
                diragukan atau sulit diamati untuk revisi siklus berikutnya.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {analisisButir.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Belum ada data jawaban terkirim.
                </p>
              ) : (
                <div className="max-h-96 overflow-y-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Butir</TableHead>
                        <TableHead className="text-right">Ragu</TableHead>
                        <TableHead className="text-right">N/O</TableHead>
                        <TableHead className="text-right">Rata-rata</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analisisButir.slice(0, 15).map((b) => (
                        <TableRow key={b.butir_id}>
                          <TableCell className="max-w-[260px]">
                            <div className="font-mono text-[11px] font-semibold text-primary">
                              {b.kode}
                            </div>
                            <p className="truncate text-xs">{b.teks}</p>
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {b.jumlah_ragu} ({b.persen_ragu}%)
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {b.jumlah_no} ({b.persen_no}%)
                          </TableCell>
                          <TableCell className="text-right text-xs font-medium tabular-nums">
                            {b.rata_rata !== null ? b.rata_rata.toFixed(2) : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Riwayat Audit Siklus</CardTitle>
              <CardDescription>
                Mencatat setiap deploy, buka kunci jawaban, ubah penugasan, buka
                hasil, pengingat email, dan akses laporan rinci penilai.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {audit.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Belum ada catatan audit.
                </p>
              ) : (
                <div className="max-h-96 divide-y overflow-y-auto rounded-lg border">
                  {audit.map((a) => (
                    <div key={a.id} className="space-y-1 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            a.aksi === "cetak_rinci_penilai" ||
                            a.aksi === "buka_kunci"
                              ? "destructive"
                              : "secondary"
                          }
                          className="text-[10px]"
                        >
                          {a.aksi}
                        </Badge>
                        <span className="text-muted-foreground">
                          {formatWaktuSingkat(a.created_at)}
                        </span>
                      </div>
                      <p className="font-medium">
                        Oleh: {a.aktor_nama ?? "Admin HR"}
                      </p>
                      {a.alasan && (
                        <p className="text-muted-foreground">
                          Alasan: {a.alasan}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Buka Kunci Penugasan */}
      <Dialog
        open={Boolean(dialogBukaKunci)}
        onOpenChange={(b) => !b && setDialogBukaKunci(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Buka Kunci Penugasan Terkirim</DialogTitle>
            <DialogDescription>
              Penugasan <strong>{dialogBukaKunci?.label}</strong> akan dibuka
              kembali agar responden dapat merevisi jawabannya. Aksi ini wajib
              mencantumkan alasan dan tercatat permanen di Log Audit.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBukaKunci} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="alasan-bk">Alasan Buka Kunci (Wajib)</Label>
              <Textarea
                id="alasan-bk"
                rows={3}
                value={alasanBukaKunci}
                onChange={(e) => setAlasanBukaKunci(e.target.value)}
                placeholder="Contoh: Responden salah klik tombol kirim sebelum melengkapi uraian..."
                required
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <Label htmlFor="bk-reset" className="text-sm">
                  Kosongkan Jawaban Lama
                </Label>
                <p className="text-xs text-muted-foreground">
                  Biarkan nonaktif agar jawaban lama tetap tersimpan sebagai
                  draf.
                </p>
              </div>
              <Switch
                id="bk-reset"
                checked={kosongkanJawaban}
                onCheckedChange={setKosongkanJawaban}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogBukaKunci(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangProses}>
                Buka Kunci Sekarang
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Penugasan */}
      <Dialog open={dialogTambahPg} onOpenChange={setDialogTambahPg}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Penugasan Penilai</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTambahPenugasan} className="space-y-3.5">
            <div className="space-y-1">
              <Label>Peserta yang Dinilai</Label>
              <Select
                value={pgPesertaId}
                onValueChange={(v) => v && setPgPesertaId(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      peserta.find((p) => p.id === val)?.nama ?? "Pilih Peserta"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {peserta.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pg-nama">Nama Penilai</Label>
              <Input
                id="pg-nama"
                value={pgNama}
                onChange={(e) => setPgNama(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pg-email">Email Penilai</Label>
              <Input
                id="pg-email"
                type="email"
                value={pgEmail}
                onChange={(e) => setPgEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Kedudukan Penilai</Label>
              <Select
                value={pgKelompok}
                onValueChange={(v) => v && setPgKelompok(v as KelompokPenilai)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      val
                        ? (LABEL_KELOMPOK_SINGKAT[val as KelompokPenilai] ??
                          val)
                        : "Pilih Kedudukan"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {KELOMPOK_PENILAI.map((k) => (
                    <SelectItem key={k} value={k}>
                      {LABEL_KELOMPOK_SINGKAT[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogTambahPg(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangProses}>
                Simpan Penugasan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Sakelar Hasil Peserta */}
      <AlertDialog
        open={dialogHasil !== null}
        onOpenChange={(b) => !b && setDialogHasil(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-amber-500" />
              {dialogHasil
                ? "Buka Laporan Versi Peserta?"
                : "Kunci Akses Laporan Peserta?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dialogHasil
                ? `Peserta yang masuk ke portal /360/[token] akan dapat melihat Laporan Versi Peserta mereka. Sistem secara otomatis melebur Atasan & Pengurus, menyamarkan kelompok dengan kurang dari ${siklus.kebijakan_json?.min_anonimitas ?? 3} penilai, dan tidak pernah menampilkan esai maupun nama penilai.`
                : "Peserta tidak akan lagi dapat melihat laporan hasilnya melalui portal publik."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (dialogHasil === null) return;
                const target = dialogHasil;
                startTransition(async () => {
                  const res = await aturHasilDibukaSiklus360(siklus.id, target);
                  if (!res.berhasil) toast.error(res.galat);
                  else toast.success(res.pesan);
                  setDialogHasil(null);
                  router.refresh();
                });
              }}
            >
              Ya, {dialogHasil ? "Buka Hasil" : "Kunci Hasil"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog Hapus Penugasan */}
      <AlertDialog
        open={Boolean(hapusPgId)}
        onOpenChange={(b) => !b && setHapusPgId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Penugasan?</AlertDialogTitle>
            <AlertDialogDescription>
              Penugasan dan seluruh jawaban terkait pasangan ini akan dihapus
              permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!hapusPgId) return;
                startTransition(async () => {
                  const res = await hapusPenugasan360(siklus.id, hapusPgId);
                  if (!res.berhasil) toast.error(res.galat);
                  else toast.success(res.pesan);
                  setHapusPgId(null);
                  router.refresh();
                });
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
