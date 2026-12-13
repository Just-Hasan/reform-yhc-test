"use client";

/**
 * Tab rekap anonim.
 *
 * Mendukung pengerucutan rekap per kelompok unit dan per unit kerja,
 * sortir tabel per unit lewat dropdown, serta ringkasan eNPS.
 */

import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { ambilRekap } from "@/lib/actions/sesi-satu-satu";
import type { RecapResult, UnitKerjaRow } from "@/lib/sesi-satu-satu";

import { RecapPanel, type SortirUnitRekap } from "./recap-panel";

interface RecapTabProps {
  unitKerjaAwal: UnitKerjaRow[];
}

export function RecapTab({ unitKerjaAwal }: RecapTabProps) {
  const [kelompok, setKelompok] = useState<string>("semua");
  const [unitId, setUnitId] = useState<string>("semua");
  const [sortirUnit, setSortirUnit] = useState<SortirUnitRekap>("kelompok");
  const [hasilMuat, setHasilMuat] = useState<{
    kunci: string;
    recap: RecapResult | null;
    galat: string | null;
  }>({ kunci: "", recap: null, galat: null });

  const kunciAktif = `${kelompok}:${unitId}`;

  useEffect(() => {
    let batal = false;

    async function muat() {
      const hasil = await ambilRekap({
        kelompok: kelompok === "semua" ? null : kelompok,
        unit_id: unitId === "semua" ? null : Number(unitId),
      });
      if (batal) return;

      if (hasil.berhasil && hasil.data) {
        setHasilMuat({
          kunci: kunciAktif,
          recap: hasil.data,
          galat: null,
        });
      } else {
        setHasilMuat((sebelumnya) => ({
          kunci: kunciAktif,
          recap: sebelumnya.recap,
          galat: hasil.berhasil ? "Rekap tidak dapat dimuat." : hasil.galat,
        }));
      }
    }

    muat();
    return () => {
      batal = true;
    };
  }, [kelompok, unitId, kunciAktif]);

  const memuat = hasilMuat.kunci !== kunciAktif;
  const recap = hasilMuat.recap;
  const galat = hasilMuat.galat;

  const unitTerpilih =
    unitId === "semua"
      ? undefined
      : unitKerjaAwal.find((u) => String(u.id) === unitId);

  const cakupanLabel = unitTerpilih
    ? `${unitTerpilih.nama} (${unitTerpilih.kelompok})`
    : kelompok !== "semua"
      ? `Kelompok ${kelompok}`
      : "Semua unit kerja";

  if (memuat && !recap) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (galat && !recap) {
    return (
      <p className="text-sm text-muted-foreground">
        {galat ?? "Rekap tidak dapat dimuat."}
      </p>
    );
  }

  if (!recap) return null;

  return (
    <RecapPanel
      recap={recap}
      cakupanLabel={cakupanLabel}
      unitKerja={unitKerjaAwal}
      kelompok={kelompok}
      unitId={unitId}
      sortirUnit={sortirUnit}
      sedangMemuat={memuat}
      onUbahKelompok={(nilai) => {
        setKelompok(nilai);
        setUnitId("semua");
      }}
      onUbahUnit={(nilai) => setUnitId(nilai)}
      onUbahSortirUnit={setSortirUnit}
    />
  );
}
