/**
 * Halaman detail lowongan kerja dan form lamaran.
 */

import { Metadata } from "next";
import { notFound } from "next/navigation";
import { ambilLowonganPublik } from "@/lib/supabase/queries/karir";
import { FormLamaran } from "@/components/karir/form-lamaran";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  Clock,
  Building2,
  TrendingUp,
  Calendar,
  DollarSign,
} from "lucide-react";
import Link from "next/link";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const lowongan = await ambilLowonganPublik(slug);

  if (!lowongan) {
    return { title: "Lowongan Tidak Ditemukan" };
  }

  return {
    title: `${lowongan.judul} - Karir Re:Form`,
    description: `Lamar posisi ${lowongan.judul}${
      lowongan.lokasi ? ` di ${lowongan.lokasi}` : ""
    }. ${lowongan.unit ? `Unit: ${lowongan.unit}` : ""}`,
  };
}

const LABEL_JENIS_KONTRAK: Record<string, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  kontrak: "Kontrak",
  magang: "Magang",
};

const LABEL_MODEL_KERJA: Record<string, string> = {
  wfo: "WFO (Office)",
  wfh: "WFH (Remote)",
  hybrid: "Hybrid",
};

const LABEL_TINGKAT: Record<string, string> = {
  entry: "Entry Level",
  associate: "Associate",
  mid_senior: "Mid-Senior",
  direktur: "Director",
};

function formatGaji(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatTanggal(dateStr: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function KarirDetailPage({ params }: Props) {
  const { slug } = await params;
  const lowongan = await ambilLowonganPublik(slug);

  if (!lowongan) {
    notFound();
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Back link */}
      <Link
        href="/karir"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke daftar lowongan
      </Link>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">{lowongan.judul}</h1>

        <div className="flex flex-wrap gap-2">
          {lowongan.unit && (
            <Badge variant="secondary">
              <Building2 className="w-3 h-3 mr-1" />
              {lowongan.unit}
            </Badge>
          )}
          {lowongan.jenis_kontrak && (
            <Badge variant="outline">
              <Briefcase className="w-3 h-3 mr-1" />
              {LABEL_JENIS_KONTRAK[lowongan.jenis_kontrak] ??
                lowongan.jenis_kontrak}
            </Badge>
          )}
          {lowongan.model_kerja && (
            <Badge variant="outline">
              <MapPin className="w-3 h-3 mr-1" />
              {LABEL_MODEL_KERJA[lowongan.model_kerja] ??
                lowongan.model_kerja}
            </Badge>
          )}
          {lowongan.tingkat_pengalaman && (
            <Badge variant="outline">
              <TrendingUp className="w-3 h-3 mr-1" />
              {LABEL_TINGKAT[lowongan.tingkat_pengalaman] ??
                lowongan.tingkat_pengalaman}
            </Badge>
          )}
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {lowongan.lokasi && (
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <MapPin className="w-4 h-4" />
              <span className="text-sm">Lokasi</span>
            </div>
            <p className="font-medium">{lowongan.lokasi}</p>
          </div>
        )}

        {lowongan.tampilkan_gaji &&
          lowongan.gaji_min &&
          lowongan.gaji_maks && (
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <DollarSign className="w-4 h-4" />
                <span className="text-sm">Gaji</span>
              </div>
              <p className="font-medium">
                {formatGaji(lowongan.gaji_min)} -{" "}
                {formatGaji(lowongan.gaji_maks)}
              </p>
            </div>
          )}

        <div className="p-4 border rounded-lg">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Calendar className="w-4 h-4" />
            <span className="text-sm">Batas Pendaftaran</span>
          </div>
          <p className="font-medium">
            {lowongan.berakhir_pada
              ? formatTanggal(lowongan.berakhir_pada)
              : "Tidak ada batas"}
          </p>
        </div>
      </div>

      {/* Deskripsi */}
      {lowongan.deskripsi_json && (
        <section className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Deskripsi</h2>
          <div className="prose prose-sm max-w-none">
            <p className="whitespace-pre-line">
              {lowongan.deskripsi_json}
            </p>
          </div>
        </section>
      )}

      {/* Persyaratan */}
      {lowongan.persyaratan_json && (
        <section className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Persyaratan</h2>
          <div className="prose prose-sm max-w-none">
            <p className="whitespace-pre-line">
              {lowongan.persyaratan_json}
            </p>
          </div>
        </section>
      )}

      {/* Form Lamaran */}
      <section className="border-t pt-8">
        <h2 className="text-2xl font-semibold mb-6">Lamar Posisi Ini</h2>
        <FormLamaran lowonganId={lowongan.id} />
      </section>
    </div>
  );
}
