/**
 * Halaman Pelamar — Tab Daftar Pelamar & Tab Khusus Time to Hire / Time to Fill.
 * Khusus HCM dan Super Admin.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { TabsPelamar } from "@/components/features/rekrutmen/tabs-pelamar";
import { Skeleton } from "@/components/ui/skeleton";

import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  ambilDaftarLamaran,
  ambilHitunganPerTahap,
  ambilMetrikRekrutmen,
} from "@/lib/supabase/queries/lamaran";
import { ambilOpsiLowongan } from "@/lib/actions/rekrutmen";

interface HalamanPelamarProps {
  searchParams: Promise<{ tab?: string }>;
}

async function KontenPelamar({
  searchParams,
}: {
  searchParams: HalamanPelamarProps["searchParams"];
}) {
  const [profil, params] = await Promise.all([ambilProfilSaya(), searchParams]);

  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    redirect("/beranda");
  }

  const UKURAN_HALAMAN = 12;

  const [daftar, hitunganTahap, metrik, opsiLowongan] = await Promise.all([
    ambilDaftarLamaran({ halaman: 1, ukuranHalaman: UKURAN_HALAMAN }),
    ambilHitunganPerTahap(),
    ambilMetrikRekrutmen(),
    ambilOpsiLowongan(),
  ]);

  const petaLowongan = new Map<number, string>();
  for (const l of opsiLowongan) {
    petaLowongan.set(l.id, l.judul);
  }
  for (const item of daftar.lamaran) {
    if (!petaLowongan.has(item.lowongan_id)) {
      petaLowongan.set(item.lowongan_id, item.judulLowongan);
    }
  }
  const daftarLowongan = Array.from(petaLowongan.entries()).map(
    ([id, judul]) => ({ id, judul })
  );

  const tabAwal = params.tab === "metrik" ? "metrik" : "daftar";

  return (
    <TabsPelamar
      tabAwal={tabAwal}
      lamaranAwal={daftar.lamaran}
      totalAwal={daftar.total}
      totalHalamanAwal={daftar.totalHalaman}
      hitunganTahapAwal={hitunganTahap}
      ukuranHalaman={UKURAN_HALAMAN}
      daftarLowongan={daftarLowongan}
      metrik={metrik}
    />
  );
}

export default function HalamanPelamar({ searchParams }: HalamanPelamarProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Pelamar</h1>
        <p className="text-sm text-muted-foreground">
          Kelola pelamar masuk serta pantau metrik Time to Hire & Time to Fill
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-10 w-80" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        }
      >
        <KontenPelamar searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
