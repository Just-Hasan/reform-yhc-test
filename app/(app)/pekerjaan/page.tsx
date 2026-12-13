/**
 * Halaman Daftar Pekerjaan Re:Track
 *
 * Fitur:
 * - Streaming konten via Suspense
 * - Tab jenis persisten, pencarian, filter hasil/persetujuan/pengulangan, dan pengurutan
 * - Bulk delete + Slide-Over Sheet untuk Buat, Edit, dan Lihat pekerjaan
 */

import { Suspense } from "react";
import { ambilDaftarPekerjaan } from "@/lib/supabase/queries/pekerjaan";
import { ambilDaftarKategori } from "@/lib/supabase/queries/kategori";
import {
  ambilOpsiKolaborator,
  ambilProfilSaya,
} from "@/lib/supabase/queries/pengguna";
import { SkeletonPekerjaan } from "@/components/features/pekerjaan/suspense-pekerjaan";
import { DaftarPekerjaan } from "@/components/features/pekerjaan/daftar-pekerjaan";
import type {
  FilterPekerjaan as FilterType,
  HasilPekerjaan,
  JenisPekerjaan,
  StatusPersetujuan,
  UrutPekerjaan,
} from "@/lib/schemas/pekerjaan";

interface HalamanPekerjaanProps {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    page?: string;
    jenis?: string;
    hasil?: string;
    status?: string;
    berulang?: string;
  }>;
}

const VALID_JENIS = new Set(["harian", "proyek", "kolaborasi"]);
const VALID_HASIL = new Set(["belum_mulai", "selesai", "tertunda", "dibatalkan"]);
const VALID_STATUS = new Set(["menunggu_persetujuan", "disetujui", "ditolak"]);
const VALID_URUT = new Set(["terbaru", "terlama", "nama_asc", "nama_desc", "berulang"]);

async function parseFilters(
  searchParams: HalamanPekerjaanProps["searchParams"]
) {
  const params = await searchParams;
  const halamanAngka = params.page ? parseInt(params.page, 10) : 1;

  return {
    pencarian: params.q?.trim() || undefined,
    urut: (VALID_URUT.has(params.sort ?? "")
      ? params.sort
      : "terbaru") as UrutPekerjaan,
    halaman: Number.isFinite(halamanAngka) && halamanAngka > 0 ? halamanAngka : 1,
    jenis: VALID_JENIS.has(params.jenis ?? "")
      ? (params.jenis as JenisPekerjaan)
      : undefined,
    hasil: VALID_HASIL.has(params.hasil ?? "")
      ? (params.hasil as HasilPekerjaan)
      : undefined,
    status: VALID_STATUS.has(params.status ?? "")
      ? (params.status as StatusPersetujuan)
      : undefined,
    berulang: params.berulang === "true" ? true : undefined,
  };
}

async function DaftarPekerjaanContent({
  searchParams,
}: {
  searchParams: HalamanPekerjaanProps["searchParams"];
}) {
  const filters = await parseFilters(searchParams);

  const filterPekerjaan: FilterType = {
    pencarian: filters.pencarian,
    urut: filters.urut,
    halaman: filters.halaman,
    ukuranHalaman: 10,
    jenis: filters.jenis,
    hasil: filters.hasil,
    status: filters.status,
    berulang: filters.berulang,
  };

  const [daftar, profil, kategori, pengguna] = await Promise.all([
    ambilDaftarPekerjaan(filterPekerjaan),
    ambilProfilSaya(),
    ambilDaftarKategori(),
    ambilOpsiKolaborator(),
  ]);

  return (
    <DaftarPekerjaan
      pekerjaanAwal={daftar}
      profilId={profil?.id ?? ""}
      kategori={kategori}
      pengguna={pengguna}
      filterAwal={filters}
    />
  );
}

export default function HalamanPekerjaan({
  searchParams,
}: HalamanPekerjaanProps) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<SkeletonPekerjaan />}>
        <DaftarPekerjaanContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
