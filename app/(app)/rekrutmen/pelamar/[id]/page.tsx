/**
 * Halaman detail pelamar (lamaran lowongan kerja).
 * Menampilkan CV, Cover Letter, Dokumen Tambahan, Hasil Tes Tertulis Online,
 * Skor Kecocokan CV (ATS + tombol OCR Non-ATS), dan kontrol 10 tahap HRMS.
 * Khusus HCM dan Super Admin.
 */

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  CalendarClock,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Mail,
  Paperclip,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";

import { AksiPrioritasLamaran } from "@/components/features/rekrutmen/aksi-prioritas-lamaran";
import { AksiStatusLamaran } from "@/components/features/rekrutmen/aksi-status-lamaran";
import { TombolOcrCv } from "@/components/features/rekrutmen/tombol-ocr-cv";
import { TombolUnduhBerkasPelamar } from "@/components/features/rekrutmen/tombol-unduh-berkas-pelamar";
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
import { LABEL_SUB_STATUS_TES } from "@/lib/rekrutmen/tahapan";

interface HalamanDetailPelamarProps {
  params: Promise<{ id: string }>;
}

function formatUkuranBerkas(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
  const urlCoverLetter = lamaran.path_cover_letter
    ? `/api/rekrutmen/pelamar/${lamaran.id}/berkas?jenis=cover_letter`
    : null;
  const urlHasilTes = lamaran.path_hasil_tes
    ? `/api/rekrutmen/pelamar/${lamaran.id}/berkas?jenis=hasil_tes`
    : null;

  const punyaBanyakBerkas =
    Boolean(lamaran.path_cover_letter) ||
    Boolean(lamaran.cover_letter_teks) ||
    lamaran.dokumen_tambahan.length > 0 ||
    Boolean(lamaran.path_hasil_tes);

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
              {lamaran.status === "tes_tertulis" && lamaran.sub_status_tes && (
                <Badge variant="secondary" className="text-[11px]">
                  {lamaran.mode_tes_tertulis === "online"
                    ? "Online · "
                    : lamaran.mode_tes_tertulis === "offline"
                      ? "Offline · "
                      : ""}
                  {LABEL_SUB_STATUS_TES[lamaran.sub_status_tes]}
                </Badge>
              )}
              {lamaran.prioritas === "tinggi" && (
                <span className="inline-flex h-5 items-center gap-1 rounded-full bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <Star className="size-2.5 fill-amber-400 text-amber-500" />
                  Prioritas
                </span>
              )}
              {lamaran.skor_kecocokan !== null && (
                <span className="inline-flex h-5 items-center gap-1 rounded-full bg-emerald-500/15 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="size-2.5" />
                  Cocok {lamaran.skor_kecocokan}%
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
          {punyaBanyakBerkas ? (
            <TombolUnduhBerkasPelamar
              lamaranId={lamaran.id}
              namaPelamar={lamaran.nama}
            />
          ) : (
            urlUnduhCv && (
              <Button
                nativeButton={false}
                render={<a href={urlUnduhCv} download />}
              >
                <Download />
                Unduh CV
              </Button>
            )
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Informasi Pelamar */}
          <Card>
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
                  <p className="text-xs text-muted-foreground">
                    Tanggal Melamar
                  </p>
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
                <p className="text-xs text-muted-foreground">
                  Posisi yang Dilamar
                </p>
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      <ShieldCheck className="size-3.5 text-muted-foreground" />
                      Tersimpan pada bucket privat (akses terautentikasi)
                    </p>
                    {urlUnduhCv && (
                      <Button
                        size="xs"
                        variant="ghost"
                        nativeButton={false}
                        render={<a href={urlUnduhCv} download />}
                      >
                        <Download className="mr-1 size-3" />
                        Unduh CV saja
                      </Button>
                    )}
                  </div>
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
                          className="space-y-1 rounded-lg border bg-muted/20 p-3 text-xs"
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

          {/* Cover Letter */}
          {(lamaran.cover_letter_teks || urlCoverLetter) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="size-4 text-primary" />
                  Cover Letter
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {lamaran.cover_letter_teks && (
                  <div className="rounded-lg border bg-muted/25 p-3.5 text-sm leading-relaxed whitespace-pre-line">
                    {lamaran.cover_letter_teks}
                  </div>
                )}
                {urlCoverLetter && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <a
                          href={urlCoverLetter}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <Eye className="mr-1.5 size-3.5" />
                      Lihat PDF Cover Letter
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      nativeButton={false}
                      render={
                        <a href={`${urlCoverLetter}&unduh=1`} download />
                      }
                    >
                      <Download className="mr-1.5 size-3.5" />
                      Unduh PDF
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Dokumen Tambahan */}
          {lamaran.dokumen_tambahan.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Paperclip className="size-4 text-primary" />
                  Dokumen Tambahan ({lamaran.dokumen_tambahan.length})
                </CardTitle>
                <CardDescription>
                  Sertifikat, portofolio, atau berkas pendukung lainnya
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y rounded-lg border">
                  {lamaran.dokumen_tambahan.map((dok, idx) => {
                    const urlDok = `/api/rekrutmen/pelamar/${lamaran.id}/berkas?jenis=dokumen&idx=${idx}`;
                    return (
                      <div
                        key={`${dok.path}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{dok.nama}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatUkuranBerkas(dok.ukuran)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            nativeButton={false}
                            render={
                              <a
                                href={urlDok}
                                target="_blank"
                                rel="noopener noreferrer"
                              />
                            }
                          >
                            <Eye className="mr-1 size-3" />
                            Lihat
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            nativeButton={false}
                            render={<a href={`${urlDok}&unduh=1`} download />}
                          >
                            <Download className="mr-1 size-3" />
                            Unduh
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Hasil Tes Tertulis Online */}
          {(lamaran.status === "tes_tertulis" || urlHasilTes) && (
            <Card className="border-indigo-500/30">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="size-4 text-indigo-600 dark:text-indigo-400" />
                  Tes Tertulis
                </CardTitle>
                <CardDescription>
                  {lamaran.mode_tes_tertulis === "online"
                    ? "Pelaksanaan Online — Kandidat dapat mengunggah hasil tes via Portal Lacak Lamaran"
                    : lamaran.mode_tes_tertulis === "offline"
                      ? "Pelaksanaan Offline (Tatap Muka)"
                      : "Detail berkas dan hasil evaluasi tes tertulis"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {lamaran.instruksi_tes && (
                  <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed whitespace-pre-line">
                    <p className="mb-1 font-medium text-foreground">
                      Instruksi Tes untuk Kandidat:
                    </p>
                    <p className="text-muted-foreground">
                      {lamaran.instruksi_tes}
                    </p>
                  </div>
                )}

                {urlHasilTes ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/25 bg-indigo-500/[0.04] p-3">
                    <div>
                      <p className="font-medium">
                        {lamaran.nama_hasil_tes ?? "Hasil Tes Tertulis"}
                      </p>
                      {lamaran.hasil_tes_diunggah_di && (
                        <p className="text-xs text-muted-foreground">
                          Diunggah:{" "}
                          {formatTanggalWaktu(lamaran.hasil_tes_diunggah_di)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={
                          <a
                            href={urlHasilTes}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <Eye className="mr-1.5 size-3.5" />
                        Lihat Hasil Tes
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        nativeButton={false}
                        render={<a href={`${urlHasilTes}&unduh=1`} download />}
                      >
                        <Download className="mr-1.5 size-3.5" />
                        Unduh
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Kandidat belum mengunggah berkas hasil tes tertulis online.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Kolom Kanan: Status Proses, CV Match & Persetujuan */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Status Proses</CardTitle>
              <CardDescription>Ubah tahap rekrutmen pelamar</CardDescription>
            </CardHeader>
            <CardContent>
              <AksiStatusLamaran
                id={lamaran.id}
                statusAwal={lamaran.status}
                judulLowongan={lamaran.judulLowongan}
                tahapanLowongan={lamaran.tahapanLowongan}
                modeTesAwal={lamaran.mode_tes_tertulis}
                subStatusTesAwal={lamaran.sub_status_tes}
                instruksiTesAwal={lamaran.instruksi_tes}
              />
            </CardContent>
          </Card>

          {/* Kartu Analisis Kecocokan CV */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-emerald-600" />
                Kecocokan CV
              </CardTitle>
              <CardDescription>
                Perbandingan teks CV terhadap persyaratan lowongan
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {lamaran.skor_kecocokan !== null ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {lamaran.skor_kecocokan}%
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {lamaran.status_ekstrak_cv === "ocr"
                        ? "Hasil OCR"
                        : "CV ATS (Teks)"}
                    </Badge>
                  </div>
                  {lamaran.kata_kunci_cocok.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">
                        Kata kunci persyaratan yang cocok:
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {lamaran.kata_kunci_cocok.map((kata) => (
                          <Badge
                            key={kata}
                            variant="outline"
                            className="text-[11px] font-normal"
                          >
                            {kata}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : lamaran.status_ekstrak_cv === "scan_non_ats" ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    CV terdeteksi sebagai gambar/scan (Non-ATS) sehingga teks
                    tidak terbaca langsung di server. Jalankan OCR gratis di
                    browser untuk menghitung skor kecocokan.
                  </p>
                  <TombolOcrCv
                    lamaranId={lamaran.id}
                    ukuran="sm"
                    label="Jalankan Scan OCR CV"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Skor kecocokan belum dihitung. Anda dapat menjalankan
                    analisis massal di halaman Daftar Pelamar atau jalankan OCR
                    di sini.
                  </p>
                  <TombolOcrCv
                    lamaranId={lamaran.id}
                    ukuran="sm"
                    label="Scan OCR & Hitung Skor"
                  />
                </div>
              )}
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
