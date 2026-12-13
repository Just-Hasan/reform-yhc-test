"use client";

/**
 * Navigasi tab untuk halaman Pelamar:
 * - Tab 1: Daftar Pelamar (filter, bulk ubah status + email, bulk ZIP CV, bulk delete)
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
  lamaran: BarisLamaran[];
  daftarLowongan: { id: number; judul: string }[];
  metrik: DataMetrikRekrutmen;
}

export function TabsPelamar({
  tabAwal = "daftar",
  lamaran,
  daftarLowongan,
  metrik,
}: TabsPelamarProps) {
  const [tab, setTab] = useState<"daftar" | "metrik">(tabAwal);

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
            {lamaran.length}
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
              Saring, urutkan, ubah status massal, unduh CV (.zip), atau hapus
              kandidat terpilih
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DaftarPelamarKlien
              lamaran={lamaran}
              daftarLowongan={daftarLowongan}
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
