import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DetailPesertaRekap } from "@/components/features/kinerja-360/siklus/detail-peserta-rekap";
import {
  ambilDataLaporanPeserta360,
  pastikanAksesAdmin360,
} from "@/lib/360/queries";

export const metadata = {
  title: "Detail Rekap Peserta 360° – Re:Form",
};

export default async function HalamanDetailPeserta360({
  params,
}: {
  params: Promise<{ id: string; pesertaId: string }>;
}) {
  const akses = await pastikanAksesAdmin360();
  if (!akses) redirect("/beranda");

  const { id, pesertaId } = await params;
  const data = await ambilDataLaporanPeserta360(id, pesertaId);
  if (!data) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            {data.siklus.nama}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            {data.peserta.nama}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.peserta.jabatan ?? "Peserta 360°"}
            {data.peserta.unit_nama ? ` • ${data.peserta.unit_nama}` : ""}
          </p>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`/kinerja/360/siklus/${id}`} />}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Kembali ke Siklus
        </Button>
      </div>

      <DetailPesertaRekap
        siklusId={id}
        hc={data.hc}
        bobot={data.bobot}
      />
    </div>
  );
}
