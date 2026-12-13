/**
 * Halaman detail lowongan
 */

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { getJobPostingById } from "@/lib/actions/rekrutmen";
import { BadgeStatus } from "@/components/features/rekrutmen/badge-status";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Pencil,
  MapPin,
  Users,
  Briefcase,
} from "lucide-react";
import { format } from "date-fns";
// Di-alias supaya tidak bentrok dengan `id` dari params
import { id as localeId } from "date-fns/locale";
import {
  isExpired,
  labelJenisKontrak,
  labelModelKerja,
} from "@/lib/mappers/job-posting.mapper";

interface HalamanDetailLowonganProps {
  params: Promise<{ id: string }>;
}

export default async function HalamanDetailLowongan({
  params,
}: HalamanDetailLowonganProps) {
  const { id } = await params;
  const profil = await ambilProfilSaya();

  // Cek akses - hanya super_admin dan hcm
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  // Ambil data lowongan
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) {
    notFound();
  }

  const hasil = await getJobPostingById(idNum);
  if (!hasil.berhasil || !hasil.data) {
    notFound();
  }

  const lowongan = hasil.data;
  console.log(lowongan);
  
  const expired = isExpired(lowongan);

  // Format gaji
  const formatRupiah = (num: number | null) => {
    if (num === null) return "-";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Format tanggal (locale Indonesia)
  const formatTanggal = (tanggal: string | Date) =>
    format(new Date(tanggal), "d MMMM yyyy", { locale: localeId });

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link href="/rekrutmen/lowongan">
              <Button variant="outline" size="icon">
                <ArrowLeft className="size-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{lowongan.judul}</h1>
              <div className="flex items-center gap-2 mt-1">
                {lowongan.unit && (
                  <span className="text-muted-foreground">{lowongan.unit}</span>
                )}
                <BadgeStatus status={lowongan.status} isExpired={expired} />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Link href={`/rekrutmen/lowongan/${id}/ubah`}>
              <Button variant="outline" size="sm">
                <Pencil className="size-4 mr-2" />
                Ubah
              </Button>
            </Link>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Jenis Kontrak */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Briefcase className="size-4" />
              <span className="text-sm">Jenis Kontrak</span>
            </div>
            <div className="font-medium">
              {lowongan.jenisKontrak
                ? labelJenisKontrak[lowongan.jenisKontrak]
                : "-"}
            </div>
          </div>

          {/* Model Kerja */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Users className="size-4" />
              <span className="text-sm">Model Kerja</span>
            </div>
            <div className="font-medium">
              {lowongan.modelKerja
                ? labelModelKerja[lowongan.modelKerja]
                : "-"}
            </div>
          </div>

          {/* Lokasi */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <MapPin className="size-4" />
              <span className="text-sm">Lokasi</span>
            </div>
            <div className="font-medium">{lowongan.lokasi || "-"}</div>
          </div>

          {/* Jumlah Posisi */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Users className="size-4" />
              <span className="text-sm">Jumlah Posisi</span>
            </div>
            <div className="font-medium">{lowongan.jumlahPosisi} posisi</div>
          </div>
        </div>

        {/* Details */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Gaji */}
          <div className="p-4 border rounded-lg">
            <h3 className="font-medium mb-2">Gaji</h3>
            {lowongan.gajiMin || lowongan.gajiMaks ? (
              <div>
                {lowongan.tampilkanGaji ? (
                  <span className="font-medium">
                    {formatRupiah(lowongan.gajiMin)} -{" "}
                    {formatRupiah(lowongan.gajiMaks)}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-sm">
                    Tersedia jika diperlukan
                  </span>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>

          {/* Tanggal */}
          <div className="p-4 border rounded-lg">
            <h3 className="font-medium mb-2">Tanggal</h3>
            <div className="space-y-1 text-sm">
              {lowongan.tanggalRequisisiDisetujui && (
                <div>
                  <span className="text-muted-foreground">
                    Requisisi Disetujui:{" "}
                  </span>
                  <span>{formatTanggal(lowongan.tanggalRequisisiDisetujui)}</span>
                </div>
              )}
              {lowongan.tanggalTerbit && (
                <div>
                  <span className="text-muted-foreground">Terbit: </span>
                  <span>{formatTanggal(lowongan.tanggalTerbit)}</span>
                </div>
              )}
              {lowongan.berakhirPada && (
                <div>
                  <span className="text-muted-foreground">Berakhir: </span>
                  <span className={expired ? "text-destructive" : ""}>
                    {formatTanggal(lowongan.berakhirPada)}
                    {expired && " (Kedaluwarsa)"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Deskripsi */}
        <div className="p-4 border rounded-lg">
          <h3 className="font-medium mb-4">Deskripsi</h3>
          <div className="prose prose-sm max-w-none">
            {lowongan.deskripsiJson ? (
              <p className="text-muted-foreground">
               {lowongan.deskripsiJson}
              </p>
            ) : (
              <p className="text-muted-foreground">Belum ada deskripsi</p>
            )}
          </div>
        </div>

        {/* Persyaratan */}
        <div className="p-4 border rounded-lg">
          <h3 className="font-medium mb-4">Persyaratan</h3>
          <div className="prose prose-sm max-w-none">
            {lowongan.persyaratanJson ? (
              <p className="text-muted-foreground">
                {lowongan.persyaratanJson}
              </p>
            ) : (
              <p className="text-muted-foreground">Belum ada persyaratan</p>
            )}
          </div>
        </div>

        {/* Pelamar Placeholder */}
        <div className="p-4 border rounded-lg">
          <h3 className="font-medium mb-4">Pelamar</h3>
          <div className="text-center py-8 text-muted-foreground">
            <Users className="size-8 mx-auto mb-2 opacity-50" />
            <p>Segera</p>
            <p className="text-sm">Fitur pelamar sedang dalam pengembangan</p>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}