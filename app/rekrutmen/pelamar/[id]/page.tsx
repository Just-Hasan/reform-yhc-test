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
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";

import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { AksiStatusLamaran } from "@/components/features/rekrutmen/aksi-status-lamaran";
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
import {
  ambilDetailLamaran,
  buatTautanCv,
} from "@/lib/supabase/queries/lamaran";
import { formatTanggalWaktu } from "@/lib/tanggal";
import { KELAS_STATUS_LAMARAN, LABEL_STATUS_LAMARAN } from "@/lib/status";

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

  const tautanCv = await buatTautanCv(lamaran.path_cv);

  return (
    <AuthenticatedLayout profil={profil}>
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
              <span
                className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_LAMARAN[lamaran.status] ?? "bg-muted text-muted-foreground"}`}
              >
                {LABEL_STATUS_LAMARAN[lamaran.status] ?? lamaran.status}
              </span>
            </div>
          </div>

          {tautanCv && (
            <Button
              render={
                <a href={tautanCv} target="_blank" rel="noopener noreferrer" />
              }
            >
              <Download />
              Unduh CV
            </Button>
          )}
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
                {tautanCv ? (
                  <p className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="size-3.5 text-muted-foreground" />
                    Tersimpan pada bucket privat
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Berkas CV tidak dapat dimuat saat ini.
                  </p>
                )}
              </div>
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
    </AuthenticatedLayout>
  );
}
