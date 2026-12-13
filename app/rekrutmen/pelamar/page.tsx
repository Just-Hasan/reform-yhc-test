/**
 * Halaman Pelamar - Daftar pelamar (lamaran) lowongan kerja.
 * Khusus HCM dan Super Admin.
 *
 * Peng filtrean dan paginasi berjalan di sisi klien (lihat
 * `components/rekrutmen/daftar-pelamar-klien.tsx`) supaya tidak ada
 * navigasi setiap kali filter berubah.
 */

import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";

import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { DaftarPelamarKlien } from "@/components/features/rekrutmen/daftar-pelamar-klien";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  ambilDaftarLamaran,
  ambilStatistikLamaran,
} from "@/lib/supabase/queries/lamaran";
import { getJobPostingList } from "@/lib/actions/rekrutmen";

export default async function HalamanPelamar() {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/beranda");
  }

  const [daftar, statistik, dataLowongan] = await Promise.all([
    ambilDaftarLamaran({ ukuranHalaman: 500 }),
    ambilStatistikLamaran(),
    getJobPostingList({ ukuran: 100 }),
  ]);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">Pelamar</h1>
          <p className="text-sm text-muted-foreground">
            Kelola pelamar yang masuk dari halaman Karir
          </p>
        </div>

        {/* Ringkasan */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card size="sm">
            <CardHeader>
              <CardDescription>Total Lamaran</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {statistik.total}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardDescription>Bulan Ini</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {statistik.bulanIni}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardDescription>Bulan Lalu</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {statistik.bulanLalu}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardDescription>Lowongan dengan Pelamar</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {statistik.perLowongan.length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Daftar + filter (client-side) */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="size-4" />
              Daftar Pelamar
            </CardTitle>
            <CardDescription>
              Cari, saring, dan buka detail pelamar tanpa meninggalkan halaman
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DaftarPelamarKlien
              lamaran={daftar.lamaran}
              daftarLowongan={dataLowongan.lowongan.map((lowongan) => ({
                id: lowongan.id,
                judul: lowongan.judul,
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </AuthenticatedLayout>
  );
}
