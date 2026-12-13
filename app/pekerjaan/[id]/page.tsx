/**
 * Halaman Detail Pekerjaan
 * OPTIMIZED untuk Next.js 16.3 Instant Navigations
 *
 * Teknik:
 * 1. Parallel data fetching
 * 2. Granular Suspense boundaries
 * 3. Streaming content
 */

import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ambilDetailPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ActionButtons } from "@/components/features/pekerjaan/action-buttons";
import { TahapList } from "@/components/features/pekerjaan/tahap-list";
import { LoadingDetail } from "@/components/shared/feedback/loading";
import { ambilSeriPekerjaan } from "@/lib/actions/pekerjaan";
import {
  ArrowLeft,
  Calendar,
  Lock,
  Clock,
  CheckCircle,
  RotateCcw,
  User,
  Repeat,
} from "lucide-react";
import { capitalizeFirstLetter } from "@/lib/helper/helper";
import { formatAturan, formatTanggalLengkap } from "@/lib/pengulangan";
import {
  DetailHeaderSkeleton,
  DetailInfoSkeleton,
  TahapContentSkeleton,
  SidebarSkeleton,
} from "@/components/features/pekerjaan/suspense-detail";

interface Props {
  params: Promise<{ id: string }>;
}

/**
 * Parallel data fetching untuk detail pekerjaan
 */
async function getDetailData(id: string) {
  const [pekerjaan, profil] = await Promise.all([
    ambilDetailPekerjaan(parseInt(id)),
    ambilProfilSaya(),
  ]);

  return { pekerjaan, profil };
}

export default async function HalamanDetailPekerjaan({ params }: Props) {
  const { id } = await params;

  // OPTIMIZED: Parallel fetch
  const [{ pekerjaan, profil }, serial] = await Promise.all([
    getDetailData(id),
    ambilSeriPekerjaan(parseInt(id)).catch(() => null),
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

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6 max-w-4xl">
        {/* OPTIMIZED: Header dengan Suspense granular */}
        <Suspense fallback={<DetailHeaderSkeleton />}>
          <DetailHeader
            pekerjaan={pekerjaan}
            serial={serial}
            isOwner={isOwner}
            isHcm={isHcm}
            isAdmin={isAdmin}
          />
        </Suspense>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* OPTIMIZED: Main content dengan Suspense granular */}
          <div className="lg:col-span-2 space-y-6">
            <Suspense fallback={<TahapContentSkeleton />}>
              <TahapContent
                pekerjaan={pekerjaan}
                canEditTahap={canEditTahap}
              />
            </Suspense>
          </div>

          {/* OPTIMIZED: Sidebar info dengan Suspense granular */}
          <div className="space-y-6">
            <Suspense fallback={<SidebarSkeleton />}>
              <DetailSidebar
                pekerjaan={pekerjaan}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}

/**
 * Detail Header Component
 */
async function DetailHeader({
  pekerjaan,
  serial,
  isOwner,
  isHcm,
  isAdmin,
}: {
  pekerjaan: any;
  serial: any;
  isOwner: boolean;
  isHcm: boolean;
  isAdmin: boolean;
}) {
  const {
    nama,
    jenis,
    privat,
    status_persetujuan,
    seri_id,
    jobId = pekerjaan.id,
  } = pekerjaan;

  const statusConfig: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
    ditulis: { variant: "secondary", label: "Draft" },
    menunggu_persetujuan: { variant: "outline", label: "Menunggu Persetujuan" },
    disetujui: { variant: "default", label: "Disetujui" },
    dikembalikan: { variant: "destructive", label: "Dikembalikan" },
  };

  const status = statusConfig[status_persetujuan] ?? { variant: "secondary", label: status_persetujuan };

  return (
    <>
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
          tanggal={pekerjaan.tanggal}
          seriId={seri_id}
        />
      </div>
    </>
  );
}

/**
 * Tahap Content Component
 */
async function TahapContent({
  pekerjaan,
  canEditTahap,
}: {
  pekerjaan: any;
  canEditTahap: boolean;
}) {
  const {
    id: jobId,
    jenis,
    keterangan,
    hasil,
    alasan,
    tanggal_harapan,
    catatan_persetujuan,
    tahap,
    seri_id,
  } = pekerjaan;

  return (
    <>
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
        <TahapList tahap={tahap} pekerjaanId={jobId} canEdit={canEditTahap} seriId={seri_id} />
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
    </>
  );
}

/**
 * Detail Sidebar Component
 */
async function DetailSidebar({ pekerjaan }: { pekerjaan: any }) {
  const {
    profil: pembuat,
    penanggung_jawab,
    tanggal,
    tanggal_selesai,
    kategori,
    kolaborator,
    jenis,
    pihak_kolaborator,
    lingkup,
  } = pekerjaan;

  return (
    <>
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
    </>
  );
}
