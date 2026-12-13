import { Suspense } from "react";
import { redirect } from "next/navigation";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { getJobPostingList } from "@/lib/actions/rekrutmen";
import { DaftarLowongan } from "@/components/features/rekrutmen/daftar-lowongan";
import { GridSkeleton } from "@/components/features/rekrutmen/skeleton";

interface HalamanLowonganProps {
  searchParams: Promise<{
    status?: string;
    jenis_kontrak?: string;
    model_kerja?: string;
    q?: string;
    urut?: string;
    tampilan?: string;
    halaman?: string;
  }>;
}

async function getFilters(searchParams: HalamanLowonganProps["searchParams"]) {
  const params = await searchParams;

  return {
    status: params.status,
    jenisKontrak: params.jenis_kontrak,
    modelKerja: params.model_kerja,
    pencarian: params.q,
    urut: params.urut || "terbaru",
    tampilan: params.tampilan === "grid" ? ("grid" as const) : ("tabel" as const),
    halaman: params.halaman ? parseInt(params.halaman, 10) : 1,
  };
}

async function LowonganContent({ searchParams }: HalamanLowonganProps) {
  const profil = await ambilProfilSaya();

  // Cek akses - hanya super_admin dan hcm
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/");
  }

  const filters = await getFilters(searchParams);

  // Ambil data dari server action
  const { lowongan, total, halaman, ukuran, totalHalaman } =
    await getJobPostingList({
      status: filters.status,
      jenisKontrak: filters.jenisKontrak,
      modelKerja: filters.modelKerja,
      pencarian: filters.pencarian,
      urut: filters.urut,
      halaman: filters.halaman,
      ukuran: 20,
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Lowongan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola lowongan kerja
        </p>
      </div>

      <DaftarLowongan
        lowonganAwal={lowongan}
        totalAwal={total}
        halamanAwal={halaman}
        ukuranAwal={ukuran}
        filterAwal={filters}
        tampilanAwal={filters.tampilan}
      />
    </div>
  );
}

export default async function HalamanLowongan({
  searchParams,
}: HalamanLowonganProps) {
  const profil = await ambilProfilSaya();

  return (
    <AuthenticatedLayout profil={profil}>
      <Suspense
        fallback={
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Lowongan</h1>
              <p className="text-sm text-muted-foreground">
                Kelola lowongan kerja
              </p>
            </div>
            <GridSkeleton />
          </div>
        }
      >
        <LowonganContent searchParams={searchParams} />
      </Suspense>
    </AuthenticatedLayout>
  );
}
