import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormLacakLamaran } from "@/components/features/karir/form-lacak-lamaran";

export const metadata: Metadata = {
  title: "Lacak Status Lamaran — Karir Yayasan Hasnur Center",
  description:
    "Pantau perkembangan proses rekrutmen lamaran kerja Anda secara real-time tanpa perlu login.",
};

interface HalamanLacakProps {
  searchParams: Promise<{ kode?: string }>;
}

export default async function HalamanLacakLamaran({
  searchParams,
}: HalamanLacakProps) {
  const params = await searchParams;
  const kodeAwal = params.kode?.trim().toUpperCase() ?? "";

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <Link
          href="/karir"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Kembali ke daftar lowongan
        </Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
          Lacak Status Lamaran
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cek tahap proses rekrutmen Anda secara mandiri menggunakan kode
          pelacakan dan email.
        </p>
      </div>

      <FormLacakLamaran kodeAwal={kodeAwal} />
    </div>
  );
}
