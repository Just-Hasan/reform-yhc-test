import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { WizardSiklus360 } from "@/components/features/kinerja-360/siklus/wizard-siklus";
import {
  tanggalHariIniWita360,
  tanggalTambahHariWita360,
} from "@/lib/360/auth-publik";
import {
  ambilKatalogStafDanUnit,
  pastikanAksesAdmin360,
} from "@/lib/360/queries";

export const metadata = {
  title: "Buat Siklus 360° – Re:Form",
};

export default async function HalamanBuatSiklus360() {
  const akses = await pastikanAksesAdmin360();
  if (!akses) {
    redirect("/beranda");
  }

  const katalog = await ambilKatalogStafDanUnit();
  const hariIni = tanggalHariIniWita360();
  const duaMingguLagi = tanggalTambahHariWita360(14);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Buat Siklus Penilaian 360°
          </h1>
          <p className="text-sm text-muted-foreground">
            Ikuti 4 langkah untuk menentukan peserta, bobot kelompok, matriks
            penilai, dan mengunci snapshot instrumen.
          </p>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/kinerja/360/siklus" />}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Kembali
        </Button>
      </div>

      <WizardSiklus360
        staf={katalog.staf}
        unitKerja={katalog.unitKerja}
        penilaiTetap={katalog.penilaiTetap}
        instrumen={katalog.instrumen}
        hariIni={hariIni}
        duaMingguLagi={duaMingguLagi}
      />
    </div>
  );
}
