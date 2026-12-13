import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PanelInstrumen360 } from "@/components/features/kinerja-360/instrumen/panel-instrumen";
import {
  ambilSemuaInstrumenLengkap,
  pastikanAksesAdmin360,
} from "@/lib/360/queries";

export const metadata = {
  title: "Instrumen 360° – Re:Form",
};

export default async function HalamanInstrumen360() {
  const akses = await pastikanAksesAdmin360();
  if (!akses) {
    redirect("/beranda");
  }

  const { instrumen, penilaiTetap, belumMigrasi } =
    await ambilSemuaInstrumenLengkap();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Konfigurasi Instrumen 360°
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola dimensi, butir perilaku, relevansi kelompok penilai, skala,
            pertanyaan esai, dan master penilai tetap tanpa merusak siklus yang
            sedang berjalan.
          </p>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/kinerja/360/siklus" />}
        >
          Kelola Siklus 360°
          <ArrowRight className="ml-1.5 size-4" />
        </Button>
      </div>

      {belumMigrasi ? (
        <Alert>
          <AlertTitle>Migrasi Database Modul 360° Belum Diterapkan</AlertTitle>
          <AlertDescription>
            Jalankan <code>supabase db push</code> di terminal untuk menerapkan
            migrasi <code>20261214010000_modul_360.sql</code> dan mengaktifkan
            seed Instrumen Kepemimpinan YHC 2026.
          </AlertDescription>
        </Alert>
      ) : (
        <PanelInstrumen360
          instrumenList={instrumen}
          penilaiTetap={penilaiTetap}
        />
      )}
    </div>
  );
}
