"use client";

/**
 * Navigasi tab untuk halaman Pelamar:
 * - Tab 1: Daftar Pelamar (pencarian & paginasi server-side, prioritas kandidat, Quick View CV, bulk actions)
 * - Tab 2: Time to Hire & Time to Fill (analitik KPI + ekspor Excel .xlsx)
 */

import { useState } from "react";
import { BarChart3, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DaftarPelamarKlien } from "./daftar-pelamar-klien";
import { PanelMetrikRekrutmen } from "./panel-metrik-rekrutmen";
import type {
  BarisLamaran,
  DataMetrikRekrutmen,
} from "@/lib/supabase/queries/lamaran";

interface TabsPelamarProps {
  tabAwal?: "daftar" | "metrik";
  lamaranAwal: BarisLamaran[];
  totalAwal: number;
  totalHalamanAwal: number;
  ukuranHalaman: number;
  daftarLowongan: { id: number; judul: string }[];
  metrik: DataMetrikRekrutmen;
}

export function TabsPelamar({
  tabAwal = "daftar",
  lamaranAwal,
  totalAwal,
  totalHalamanAwal,
  ukuranHalaman,
  daftarLowongan,
  metrik,
}: TabsPelamarProps) {
  const [tab, setTab] = useState<"daftar" | "metrik">(tabAwal);
  const [totalBadge, setTotalBadge] = useState<number>(totalAwal);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v === "metrik" ? "metrik" : "daftar")}
      className="space-y-4"
    >
      <TabsList variant="line" className="w-fit">
        <TabsTrigger value="daftar" className="gap-2">
          <Users className="size-4" />
          Daftar Pelamar
          <Badge variant="secondary" className="ml-0.5 text-[11px]">
            {totalBadge}
          </Badge>
        </TabsTrigger>
        <TabsTrigger value="metrik" className="gap-2">
          <BarChart3 className="size-4" />
          Time to Hire & Time to Fill
        </TabsTrigger>
      </TabsList>

      <TabsContent value="daftar" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daftar Pelamar</CardTitle>
            <CardDescription>
              Cari dan saring langsung dari database, atur prioritas kandidat,
              pratinjau CV cepat, atau lakukan aksi massal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DaftarPelamarKlien
              lamaranAwal={lamaranAwal}
              totalAwal={totalAwal}
              totalHalamanAwal={totalHalamanAwal}
              ukuranHalaman={ukuranHalaman}
              daftarLowongan={daftarLowongan}
              onTotalBerubah={setTotalBadge}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="metrik">
        <PanelMetrikRekrutmen metrik={metrik} />
      </TabsContent>
    </Tabs>
  );
}
