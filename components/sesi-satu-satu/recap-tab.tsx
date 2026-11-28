"use client";

/**
 * Tab rekap anonim.
 *
 * Rekap dimuat saat tab dibuka karena agregatnya dihitung di database
 * (ambang anonimitas ditegakkan di sisi SQL).
 */

import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { ambilRekap } from "@/lib/actions/sesi-satu-satu";
import type { RecapResult } from "@/lib/sesi-satu-satu";

import { RecapPanel } from "./recap-panel";

export function RecapTab() {
  const [recap, setRecap] = useState<RecapResult | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;

    async function muat() {
      const hasil = await ambilRekap({});
      if (batal) return;

      if (hasil.berhasil && hasil.data) {
        setRecap(hasil.data);
      } else {
        setGalat(hasil.berhasil ? "Rekap tidak dapat dimuat." : hasil.galat);
      }

      setMemuat(false);
    }

    muat();
    return () => {
      batal = true;
    };
  }, []);

  if (memuat) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (galat || !recap) {
    return (
      <p className="text-sm text-muted-foreground">
        {galat ?? "Rekap tidak dapat dimuat."}
      </p>
    );
  }

  return <RecapPanel recap={recap} />;
}
