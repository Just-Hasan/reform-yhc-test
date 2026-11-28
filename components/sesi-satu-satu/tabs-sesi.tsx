"use client";

/**
 * Tab utama modul Sesi Satu-Satu.
 *
 * Tiga bagian digabung dalam satu halaman: daftar sesi, tindak lanjut isu,
 * dan rekap anonim.
 */

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import {
  FollowUpList,
  type IsuTindakLanjut,
} from "./follow-up-list";
import { RecapTab } from "./recap-tab";
import { SessionList } from "./session-list";
import type { SesiDaftarItem } from "@/lib/sesi-satu-satu";

interface TabsSesiProps {
  sesiAwal: SesiDaftarItem[];
  totalSesi: number;
  filterAwal: { status?: string; pencarian?: string };
  isuAwal: IsuTindakLanjut[];
  totalIsu: number;
  profilAwal: { id: string; nama: string }[];
}

export function TabsSesi({
  sesiAwal,
  totalSesi,
  filterAwal,
  isuAwal,
  totalIsu,
  profilAwal,
}: TabsSesiProps) {
  return (
    <Tabs defaultValue="sesi" className="w-full">
      <TabsList variant="line" className="mb-6 w-full">
        <TabsTrigger value="sesi">Sesi</TabsTrigger>
        <TabsTrigger value="tindak-lanjut">Tindak Lanjut</TabsTrigger>
        <TabsTrigger value="rekap">Rekap</TabsTrigger>
      </TabsList>

      <TabsContent value="sesi">
        <SessionList
          sesiAwal={sesiAwal}
          total={totalSesi}
          filterAwal={filterAwal}
        />
      </TabsContent>

      <TabsContent value="tindak-lanjut">
        <FollowUpList
          isuAwal={isuAwal}
          profilAwal={profilAwal}
          total={totalIsu}
        />
      </TabsContent>

      <TabsContent value="rekap">
        <RecapTab />
      </TabsContent>
    </Tabs>
  );
}
