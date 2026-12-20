/**
 * Halaman detail pelamar (lamaran lowongan kerja).
 * Khusus HCM dan Super Admin.
 */

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  CalendarClock,
  Download,
  Eye,
  Mail,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";

import { AksiPrioritasLamaran } from "@/components/features/rekrutmen/aksi-prioritas-lamaran";
import { AksiStatusLamaran } from "@/components/features/rekrutmen/aksi-status-lamaran";
import { TombolWhatsappPelamar } from "@/components/features/rekrutmen/tombol-whatsapp-pelamar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilDetailLamaran } from "@/lib/supabase/queries/lamaran";
import { ambilRiwayatWhatsappPelamar } from "@/lib/actions/whatsapp";
import { formatTanggalWaktu } from "@/lib/tanggal";
import {
  KELAS_STATUS_LAMARAN,
  LABEL_STATUS_LAMARAN,
} from "@/lib/status";

interface HalamanDetailPelamarProps {
  params: Promise<{ id: string }>;
}

export default async function HalamanDetailPelamar({
  params,
}: HalamanDetailPelamarProps) {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/beranda");
  }

  const { id } = await params;
  const idLamaran = Number(id);

  if (!Number.isInteger(idLamaran) || idLamaran <= 0) {
    notFound();
  }

  const lamaran = await ambilDetailLamaran(idLamaran);

  if (!lamaran) {
    notFound();
  }

  const riwayatWa = await ambilRiwayatWhatsappPelamar(lamaran.id);
  const urlPreviewCv = lamaran.path_cv
    ? `/api/rekrutmen/pelamar/${lamaran.id}/cv`
    : null;
  const urlUnduhCv = lamaran.path_cv
    ? `/api/rekrutmen/pelamar/${lamaran.id}/cv?unduh=1`
    : null;

  return (
      <div className="space-y-6">
        <Link
          href="/rekrutmen/pelamar"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Kembali ke daftar pelamar
        </Link>

        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
              {lamaran.nama
                .split(" ")
                .slice(0, 2)
                .map((bagian) => bagian.charAt(0).toUpperCase())
                .join("")}
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold">{lamaran.nama}</h1>
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="size-3.5" />
                  {lamaran.judulLowongan}
                </span>
                {lamaran.unitLowongan && (
                  <>
                    <span aria-hidden>•</span>
                    <span>{lamaran.unitLowongan}</span>
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_LAMARAN[lamaran.status] ?? "bg-muted text-muted-foreground"}`}
                >
                  {LABEL_STATUS_LAMARAN[lamaran.status] ?? lamaran.status}
                </span>
                {lamaran.prioritas === "tinggi" && (
                  <span className="inline-flex h-5 items-center gap-1 rounded-full bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Star className="size-2.5 fill-amber-400 text-amber-500" />
                    Prioritas
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AksiPrioritasLamaran
              id={lamaran.id}
              prioritasAwal={lamaran.prioritas}
            />
            <TombolWhatsappPelamar
              pelamar={{
                id: lamaran.id,
                nama: lamaran.nama,
                telepon: lamaran.telepon,
                judulLowongan: lamaran.judulLowongan,
                unitLowongan: lamaran.unitLowongan,
              }}
            />
            {urlPreviewCv && (
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <a
                    href={urlPreviewCv}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <Eye />
                Lihat CV
              </Button>
            )}
            {urlUnduhCv && (
              <Button
                nativeButton={false}
                render={<a href={urlUnduhCv} download />}
              >
                <Download />
                Unduh CV
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Informasi Pelamar</CardTitle>
              <CardDescription>
                Data yang dikirim melalui formulir lamaran di halaman Karir
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Nama Lengkap</p>
                  <p className="font-medium">{lamaran.nama}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Tanggal Melamar</p>
                  <p className="font-medium">
                    {formatTanggalWaktu(lamaran.dilamar_di)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <Mail className="size-3.5 text-muted-foreground" />
                    {lamaran.email}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Telepon</p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <Phone className="size-3.5 text-muted-foreground" />
                    {lamaran.telepon}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Posisi yang Dilamar</p>
                <p className="font-medium">{lamaran.judulLowongan}</p>
                {lamaran.slugLowongan && (
                  <Link
                    href={`/karir/${lamaran.slugLowongan}`}
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Lihat halaman lowongan publik
                  </Link>
                )}
              </div>

              <Separator />

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Berkas CV</p>
                {urlPreviewCv ? (
                  <p className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="size-3.5 text-muted-foreground" />
                    Tersimpan pada bucket privat (akses terautentikasi tanpa cache publik)
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Berkas CV tidak dapat dimuat saat ini.
                  </p>
                )}
              </div>

              {riwayatWa.length > 0 && (
                <>
                  <Separator />
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Riwayat Pesan WhatsApp ({riwayatWa.length})
                    </p>
                    <div className="space-y-2">
                      {riwayatWa.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-lg border bg-muted/20 p-3 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant={
                                  log.status === "gagal"
                                    ? "destructive"
                                    : "secondary"
                                }
                                className="text-[10px]"
                              >
                                {log.metode === "wa_web"
                                  ? "WA Web"
                                  : log.metode === "fonnte"
                                    ? "Fonnte"
                                    : "Meta Cloud"}
                                {" • "}
                                {log.status}
                              </Badge>
                            </div>
                            <span className="text-muted-foreground">
                              {formatTanggalWaktu(log.dikirim_pada)}
                            </span>
                          </div>
                          <p className="line-clamp-3 whitespace-pre-line text-muted-foreground">
                            {log.isi_pesan}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Status Proses</CardTitle>
                <CardDescription>Ubah tahap rekrutmen pelamar</CardDescription>
              </CardHeader>
              <CardContent>
                <AksiStatusLamaran id={lamaran.id} statusAwal={lamaran.status} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Persetujuan Data</CardTitle>
                <CardDescription>
                  Pelamar menyetujui pemrosesan data pribadi saat melamar
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="flex items-center gap-2">
                  <CalendarClock className="size-4 text-muted-foreground" />
                  {formatTanggalWaktu(lamaran.persetujuan_data_di)}
                </p>
                {lamaran.dikecualikan_metrik && (
                  <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                    Lamaran ini dikecualikan dari perhitungan metrik dashboard.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
  );
}
