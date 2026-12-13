import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DetailSiklus360 } from "@/components/features/kinerja-360/siklus/detail-siklus";
import {
  ambilDetailSiklus360,
  pastikanAksesAdmin360,
} from "@/lib/360/queries";

export const metadata = {
  title: "Detail Siklus 360° – Re:Form",
};

export default async function HalamanDetailSiklus360({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const akses = await pastikanAksesAdmin360();
  if (!akses) redirect("/beranda");

  const { id } = await params;
  const detail = await ambilDetailSiklus360(id);
  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {detail.siklus.nama}
          </h1>
          <p className="text-sm text-muted-foreground">
            Periode {detail.siklus.periode_mulai} s.d.{" "}
            {detail.siklus.periode_akhir}
          </p>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/kinerja/360/siklus" />}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Daftar Siklus
        </Button>
      </div>

      <DetailSiklus360 detail={detail} />
    </div>
  );
}
