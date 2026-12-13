import { redirect } from "next/navigation";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import {
  TabsSesi,
} from "@/components/features/sesi-satu-satu/list/tabs-sesi";
import { TombolEksporData } from "@/components/features/sesi-satu-satu/recap/tombol-ekspor";
import type { IsuTindakLanjut } from "@/components/features/sesi-satu-satu/list/follow-up-list";
import {
  ambilDaftarProfil,
  ambilDaftarSesi,
  ambilDaftarTindakLanjut,
  ambilUnitKerja,
} from "@/lib/actions/sesi-satu-satu";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";

interface HalamanSesiProps {
  searchParams: Promise<{
    status?: string;
    q?: string;
  }>;
}

export default async function HalamanSesi({ searchParams }: HalamanSesiProps) {
  const profil = await ambilProfilSaya();

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  const params = await searchParams;
  const status =
    params.status === "draf" || params.status === "selesai"
      ? params.status
      : undefined;

  const [{ sesi, total }, { isu, total: totalIsu }, daftarProfil, daftarUnit] =
    await Promise.all([
      ambilDaftarSesi({
        status,
        pencarian: params.q,
        halaman: 1,
        ukuran: 100,
      }),
      ambilDaftarTindakLanjut({ halaman: 1, ukuran: 100 }),
      ambilDaftarProfil(),
      ambilUnitKerja(),
    ]);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Sesi Satu-Satu</h1>
            <p className="text-sm text-muted-foreground">
              Kelola sesi one-on-one Human Capital. Data dapat diakses bersama
              oleh Super Admin dan HCM.
            </p>
          </div>
          <TombolEksporData />
        </div>

        <TabsSesi
          sesiAwal={sesi}
          totalSesi={total}
          filterAwal={{ status, pencarian: params.q }}
          isuAwal={isu as unknown as IsuTindakLanjut[]}
          totalIsu={totalIsu}
          profilAwal={daftarProfil}
          unitKerjaAwal={daftarUnit}
        />
      </div>
    </AuthenticatedLayout>
  );
}
