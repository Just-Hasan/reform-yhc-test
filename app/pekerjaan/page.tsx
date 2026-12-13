/**
 * Halaman Daftar Pekerjaan Re:Track
 * OPTIMIZED untuk Next.js 16.3 Instant Navigations
 *
 * Teknik:
 * 1. Parallel data fetching
 * 2. Granular Suspense boundaries
 * 3. Streaming content
 */

import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ambilDaftarPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  SkeletonPekerjaan,
  HeaderPekerjaan,
  FilterPekerjaan
} from "@/components/features/pekerjaan/suspense-pekerjaan";
import { DaftarPekerjaan } from "@/components/features/pekerjaan/daftar-pekerjaan";
import AuthenticatedLayout from "@/components/layouts/authenticated-layout";
import type { FilterPekerjaan as FilterType, UrutPekerjaan, JenisPekerjaan } from "@/lib/schemas/pekerjaan";

interface HalamanPekerjaanProps {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    page?: string;
    jenis?: string;
  }>;
}

/**
 * Parse dan validasi search params
 */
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

/**
 * Parallel data fetching untuk header
 */
async function getHeaderData() {
  return Promise.all([
    ambilProfilSaya(),
  ]);
}

/**
 * Parallel data fetching untuk konten utama
 */
async function getMainContent(filters: Awaited<ReturnType<typeof getFilters>>) {
  const filterPekerjaan: FilterType = {
    pencarian: filters.pencarian,
    urut: filters.urut,
    halaman: filters.halaman,
    ukuranHalaman: 10,
    jenis: filters.jenis,
  };

  return ambilDaftarPekerjaan(filterPekerjaan);
}

export default async function HalamanPekerjaan({ searchParams }: HalamanPekerjaanProps) {
  // OPTIMIZED: Parallel fetch header dan filters
  const [[profil], filters] = await Promise.all([
    getHeaderData(),
    getFilters(searchParams),
  ]);

  return (
    <AuthenticatedLayout profil={profil}>
      <div className="p-6 space-y-6">
        {/* OPTIMIZED: Header dengan Suspense granular */}
        <Suspense fallback={<HeaderPekerjaan.Skeleton />}>
          <HeaderPekerjaan />
        </Suspense>

        {/* OPTIMIZED: Filter dengan Suspense granular */}
        <Suspense fallback={<FilterPekerjaan.Skeleton />}>
          <FilterPekerjaan
            filterAwal={{
              pencarian: filters.pencarian,
              urut: filters.urut,
              halaman: filters.halaman,
              jenis: filters.jenis,
            }}
          />
        </Suspense>

        {/* OPTIMIZED: Daftar pekerjaan dengan Suspense granular */}
        <Suspense fallback={<SkeletonPekerjaan />}>
          <DaftarPekerjaanContent filters={filters} profil={profil} />
        </Suspense>
      </div>
    </AuthenticatedLayout>
  );
}

/**
 * Komponen terpisah untuk daftar pekerjaan
 * Bisa di-streaming secara independen
 */
async function DaftarPekerjaanContent({
  filters,
  profil,
}: {
  filters: Awaited<ReturnType<typeof getFilters>>;
  profil: Awaited<ReturnType<typeof getHeaderData>>[0];
}) {
  const filterPekerjaan: FilterType = {
    pencarian: filters.pencarian,
    urut: filters.urut,
    halaman: filters.halaman,
    ukuranHalaman: 10,
    jenis: filters.jenis,
  };

  const { pekerjaan, total, halaman, ukuranHalaman, totalHalaman } = await getMainContent(filters);

  return (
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
  );
}
