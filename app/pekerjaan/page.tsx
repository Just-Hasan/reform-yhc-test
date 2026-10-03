import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ambilDaftarPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { LoadingPekerjaan } from "@/components/loading";
import { DaftarPekerjaan } from "@/components/daftar-pekerjaan";
import AuthenticatedLayout from "@/components/templates/authenticated-layout";
import type { FilterPekerjaan, UrutPekerjaan, JenisPekerjaan } from "@/lib/schemas/pekerjaan";

interface HalamanPekerjaanProps {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    page?: string;
    jenis?: string;
  }>;
}

async function getFilters(searchParams: HalamanPekerjaanProps["searchParams"]) {
  const params = await searchParams;
  const jenis = params.jenis as JenisPekerjaan | undefined;
  return {
    pencarian: params.q,
    urut: (params.sort as UrutPekerjaan) ?? "terbaru",
    halaman: params.page ? parseInt(params.page, 10) : 1,
    jenis: jenis && ["harian", "proyek", "kolaborasi"].includes(jenis) ? jenis : undefined,
  };
}

export default async function HalamanPekerjaan({ searchParams }: HalamanPekerjaanProps) {
  const profil = await ambilProfilSaya();
  const filters = await getFilters(searchParams);

  const filterPekerjaan: FilterPekerjaan = {
    pencarian: filters.pencarian,
    urut: filters.urut,
    halaman: filters.halaman,
    ukuranHalaman: 10,
    jenis: filters.jenis,
  };

  const { pekerjaan, total, halaman, ukuranHalaman, totalHalaman } = await ambilDaftarPekerjaan(filterPekerjaan);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Re:Track</h1>
            <p className="text-sm text-muted-foreground">
              Kelola pekerjaan Human Capital Anda
            </p>
          </div>
          <Link href="/pekerjaan/baru">
            <Button>
              <span className="mr-2">+</span>
              Pekerjaan Baru
            </Button>
          </Link>
        </div>

        <Suspense fallback={<LoadingPekerjaan />}>
          <DaftarPekerjaan
            pekerjaanAwal={{
              pekerjaan,
              total,
              halaman,
              ukuranHalaman,
              totalHalaman,
            }}
            profilId={profil?.id ?? ""}
            filterAwal={{
              pencarian: filters.pencarian,
              urut: filters.urut,
              halaman: filters.halaman,
              jenis: filters.jenis,
            }}
          />
        </Suspense>
      </div>
    </AuthenticatedLayout>
  );
}
