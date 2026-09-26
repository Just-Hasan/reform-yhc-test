/**
 * Halaman Detail Pekerjaan
 * Server Component - fetch data langsung tanpa API routes
 */

import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import AuthenticatedLayout from "@/components/templates/authenticated-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ambilDetailPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ActionButtons, TahapList } from "@/components/organisms";
import { LoadingDetail } from "@/components/loading";
import {
  ArrowLeft,
  Calendar,
  Lock,
  Clock,
  CheckCircle,
  RotateCcw,
  User,
} from "lucide-react";
import { capitalizeFirstLetter } from "@/lib/helper/helper";

interface Props {
  params: Promise<{ id: string }>;
}

async function DetailContent({ id }: { id: string }) {
  const [pekerjaan, profil] = await Promise.all([
    ambilDetailPekerjaan(parseInt(id)),
    ambilProfilSaya(),
  ]);

  if (!pekerjaan) {
    notFound();
  }

  const isHcm = profil?.peran === "hcm";
  const isAdmin = profil?.peran === "super_admin";
  const isOwner = profil?.id === pekerjaan.pembuat_id;
  const isKolaborator = pekerjaan.kolaborator?.some(
    (k: { profil_id?: string }) => k.profil_id === profil?.id
  );
  const canEditTahap = isOwner || isHcm || isAdmin || isKolaborator;

  const {
    id: jobId,
    nama,
    jenis,
    keterangan,
    tanggal,
    tanggal_selesai,
    privat,
    hasil,
    alasan,
    tanggal_harapan,
    status_persetujuan,
    catatan_persetujuan,
    pihak_kolaborator,
    lingkup,
    profil: pembuat,
    penanggung_jawab,
    tahap,
    kolaborator,
    kategori,
  } = pekerjaan;

  const statusConfig: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
    ditulis: { variant: "secondary", label: "Draft" },
    menunggu_persetujuan: { variant: "outline", label: "Menunggu Persetujuan" },
    disetujui: { variant: "default", label: "Disetujui" },
    dikembalikan: { variant: "destructive", label: "Dikembalikan" },
  };

  const status = statusConfig[status_persetujuan] ?? { variant: "secondary", label: status_persetujuan };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link href="/pekerjaan">
            <button className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-background hover:bg-muted hover:text-accent-foreground h-9 w-9">
              <ArrowLeft className="size-4" />
            </button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{nama}</h1>
              {privat && (
                <Badge variant="outline" className="gap-1">
                  <Lock className="size-3" />
                  Privat
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
              <Badge variant="secondary">{capitalizeFirstLetter(jenis)}</Badge>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <ActionButtons
          pekerjaanId={jobId}
          statusPersetujuan={status_persetujuan}
          isOwner={isOwner}
          isHcm={isHcm}
          isAdmin={isAdmin}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Keterangan */}
          {keterangan && (
            <Card>
              <CardHeader>
                <CardTitle>Keterangan</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{keterangan}</p>
              </CardContent>
            </Card>
          )}

          {/* Tahap (untuk proyek/kolaborasi) */}
          {(jenis === "proyek" || jenis === "kolaborasi") && tahap && tahap.length > 0 && (
            <TahapList tahap={tahap} pekerjaanId={jobId} canEdit={canEditTahap} />
          )}

          {/* Hasil (untuk harian) */}
          {jenis === "harian" && hasil && (
            <Card>
              <CardHeader>
                <CardTitle>Hasil Pekerjaan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  {hasil === "selesai" && (
                    <>
                      <CheckCircle className="size-5 text-green-600" />
                      <span className="font-medium text-green-600">Selesai</span>
                    </>
                  )}
                  {hasil === "tertunda" && (
                    <>
                      <Clock className="size-5 text-yellow-600" />
                      <span className="font-medium text-yellow-600">Tertunda</span>
                    </>
                  )}
                  {hasil === "dibatalkan" && (
                    <>
                      <RotateCcw className="size-5 text-red-600" />
                      <span className="font-medium text-red-600">Dibatalkan</span>
                    </>
                  )}
                </div>
                {alasan && (
                  <div className="mt-2 p-3 bg-muted rounded-lg">
                    <p className="text-sm font-medium text-muted-foreground">Alasan:</p>
                    <p className="text-sm">{alasan}</p>
                  </div>
                )}
                {tanggal_harapan && hasil === "tertunda" && (
                  <p className="text-sm text-muted-foreground">
                    Tanggal penyelesaian diharapkan: {new Date(tanggal_harapan).toLocaleDateString("id-ID", {
                      timeZone: "Asia/Makassar",
                    })}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Catatan Persetujuan */}
          {catatan_persetujuan && (
            <Card>
              <CardHeader>
                <CardTitle>Catatan Persetujuan</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm bg-muted p-3 rounded-lg">{catatan_persetujuan}</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          {/* Informasi Pekerjaan */}
          <Card>
            <CardHeader>
              <CardTitle>Informasi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <User className="size-3" /> Dibuat oleh
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Avatar className="size-6">
                    <AvatarFallback className="text-xs">
                      {pembuat?.nama?.charAt(0)?.toUpperCase() ?? "U"}
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-medium">{pembuat?.nama ?? "Unknown"}</p>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <User className="size-3" /> Penanggung Jawab
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Avatar className="size-6">
                    <AvatarFallback className="text-xs">
                      {penanggung_jawab?.nama?.charAt(0)?.toUpperCase() ?? "U"}
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-medium">{penanggung_jawab?.nama ?? "Unknown"}</p>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="size-3" /> Tanggal Mulai
                </p>
                <p className="text-sm font-medium mt-1">
                  {new Date(tanggal).toLocaleDateString("id-ID", {
                    weekday: "short",
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    timeZone: "Asia/Makassar",
                  })}
                </p>
              </div>
              {tanggal_selesai && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="size-3" /> Tanggal Selesai
                    </p>
                    <p className="text-sm font-medium mt-1">
                      {new Date(tanggal_selesai).toLocaleDateString("id-ID", {
                        weekday: "short",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        timeZone: "Asia/Makassar",
                      })}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Kategori */}
          {kategori && kategori.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Kategori</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {kategori.map((k: { id: number; kategori?: { nama: string } }) => (
                    <Badge key={k.id} variant="secondary">
                      {k.kategori?.nama ?? "Unknown"}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Kolaborator */}
          {kolaborator && kolaborator.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Kolaborator</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {kolaborator.map((k: { id: number; profil?: { nama: string } }) => (
                    <div key={k.id} className="flex items-center gap-2">
                      <Avatar className="size-6">
                        <AvatarFallback className="text-xs">
                          {k.profil?.nama?.charAt(0)?.toUpperCase() ?? "U"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm">{k.profil?.nama ?? "Unknown"}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Info Kolaborasi */}
          {jenis === "kolaborasi" && (
            <Card>
              <CardHeader>
                <CardTitle>Kolaborasi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground">Pihak</p>
                  <p className="text-sm font-medium">{pihak_kolaborator ?? "-"}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground">Lingkup</p>
                  <p className="text-sm font-medium capitalize">{lingkup ?? "-"}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export default async function HalamanDetailPekerjaan({ params }: Props) {
  const { id } = await params;
  const profil = await ambilProfilSaya();

  return (
    <AuthenticatedLayout profil={profil}>
      <Suspense fallback={<LoadingDetail />}>
        <DetailContent id={id} />
      </Suspense>
    </AuthenticatedLayout>
  );
}
