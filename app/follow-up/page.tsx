import { Suspense } from "react";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { ambilDaftarCatatan } from "@/lib/actions/follow-up";
import { DaftarFollowUp } from "@/components/features/follow-up/daftar";
import { GridSkeleton } from "@/components/features/follow-up/skeleton";

interface HalamanFollowUpProps {
  searchParams: Promise<{
    filter?: string;
    tampilan?: string;
    q?: string;
    page?: string;
  }>;
}

async function getFilters(searchParams: HalamanFollowUpProps["searchParams"]) {
  const params = await searchParams;

  // Parse filter
  let filter: "punya_saya" | "publik" | "semua" = "punya_saya";
  if (params.filter === "publik" || params.filter === "semua") {
    filter = params.filter;
  }

  // Parse tampilan
  let tampilan: "grid" | "tabel" = "grid";
  if (params.tampilan === "tabel") {
    tampilan = "tabel";
  }

  return {
    filter,
    tampilan,
    pencarian: params.q,
    halaman: params.page ? parseInt(params.page, 10) : 1,
  };
}

async function FollowUpContent({ searchParams }: HalamanFollowUpProps) {
  const profil = await ambilProfilSaya();
  const filters = await getFilters(searchParams);

  // Ambil data dari server action
  const { catatan, total, halaman, ukuran, totalHalaman } = await ambilDaftarCatatan({
    filter: filters.filter,
    pencarian: filters.pencarian,
    halaman: filters.halaman,
    ukuran: 24,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Follow Up</h1>
        <p className="text-sm text-muted-foreground">
          Brain dump dan catatan untuk pekerjaan
        </p>
      </div>

      <DaftarFollowUp
        catatanAwal={catatan}
        totalAwal={total}
        halamanAwal={halaman}
        ukuranAwal={ukuran}
        filterAwal={filters.filter}
        tampilanAwal={filters.tampilan}
        pencarianAwal={filters.pencarian}
        profilId={profil?.id ?? ""}
      />
    </div>
  );
}

export default async function HalamanFollowUp({ searchParams }: HalamanFollowUpProps) {
  const profil = await ambilProfilSaya();

  return (
    <AuthenticatedLayout profil={profil}>
      <Suspense fallback={
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold">Follow Up</h1>
            <p className="text-sm text-muted-foreground">
              Brain dump dan catatan untuk pekerjaan
            </p>
          </div>
          <GridSkeleton />
        </div>
      }>
        <FollowUpContent searchParams={searchParams} />
      </Suspense>
    </AuthenticatedLayout>
  );
}
