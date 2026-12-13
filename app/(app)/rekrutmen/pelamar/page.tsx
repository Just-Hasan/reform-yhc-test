/**
 * Halaman Pelamar - Daftar pelamar (lamaran) lowongan kerja.
 * Khusus HCM dan Super Admin.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";

import { DaftarPelamarKlien } from "@/components/features/rekrutmen/daftar-pelamar-klien";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  ambilDaftarLamaran,
  ambilStatistikLamaran,
} from "@/lib/supabase/queries/lamaran";
import { ambilOpsiLowongan } from "@/lib/actions/rekrutmen";

async function KontenPelamar() {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/beranda");
  }

  const [daftar, statistik, daftarLowongan] = await Promise.all([
    ambilDaftarLamaran({ ukuranHalaman: 500 }),
    ambilStatistikLamaran(),
    ambilOpsiLowongan(),
  ]);

  return (
    <>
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
            daftarLowongan={daftarLowongan}
          />
        </CardContent>
      </Card>
    </>
  );
}

export default function HalamanPelamar() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Pelamar</h1>
        <p className="text-sm text-muted-foreground">
          Kelola pelamar yang masuk dari halaman Karir
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <KontenPelamar />
      </Suspense>
    </div>
  );
}
