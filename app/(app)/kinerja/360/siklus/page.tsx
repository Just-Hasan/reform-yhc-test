import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, SlidersHorizontal } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DaftarSiklus360 } from "@/components/features/kinerja-360/siklus/daftar-siklus";
import {
  ambilDaftarSiklus360,
  pastikanAksesAdmin360,
} from "@/lib/360/queries";

export const metadata = {
  title: "Penilaian 360° – Re:Form",
};

export default async function HalamanSiklus360() {
  const akses = await pastikanAksesAdmin360();
  if (!akses) {
    redirect("/beranda");
  }

  const { daftar, belumMigrasi } = await ambilDaftarSiklus360();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Siklus Penilaian 360°
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola siklus umpan balik 360°, pantau progres penilai, dan unduh
            laporan versi HC, Peserta, maupun Slide Ringkasan 16:9.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/kinerja/360/instrumen" />}
          >
            <SlidersHorizontal className="mr-1.5 size-4" />
            Instrumen 360°
          </Button>
          <Button
            nativeButton={false}
            render={<Link href="/kinerja/360/siklus/baru" />}
          >
            <Plus className="mr-1.5 size-4" />
            Buat Siklus Baru
          </Button>
        </div>
      </div>

      {belumMigrasi ? (
        <Alert>
          <AlertTitle>Migrasi Database Modul 360° Belum Diterapkan</AlertTitle>
          <AlertDescription>
            Jalankan <code>supabase db push</code> untuk menerapkan migrasi{" "}
            <code>20261214010000_modul_360.sql</code> terlebih dahulu.
          </AlertDescription>
        </Alert>
      ) : (
        <DaftarSiklus360 daftar={daftar} />
      )}
    </div>
  );
}
