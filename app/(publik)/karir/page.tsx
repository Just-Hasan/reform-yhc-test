/**
 * Halaman daftar lowongan kerja publik.
 */

import { Metadata } from "next";
import { ambilLowonganTerbit, ambilJenisKontrak, ambilModelKerja } from "@/lib/supabase/queries/karir";
import { KartuLowongan } from "@/components/karir/kartu-lowongan";
import { FormPencarian } from "@/components/karir/form-pencarian";
import { Badge } from "@/components/ui/badge";
import { Briefcase, MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "Lowongan Kerja - Karir di Re:Form",
  description: "Lihat lowongan kerja terbaru di Re:Form dan lamar sekarang.",
};

const LABEL_JENIS_KONTRAK: Record<string, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  kontrak: "Kontrak",
  magang: "Magang",
};

const LABEL_MODEL_KERJA: Record<string, string> = {
  wfo: "WFO",
  wfh: "WFH",
  hybrid: "Hybrid",
};

interface Props {
  searchParams: Promise<{
    q?: string;
    jenis?: string;
    model?: string;
    halaman?: string;
  }>;
}

export default async function KarirPage({ searchParams }: Props) {
  const params = await searchParams;
  const pencarian = params.q ?? "";
  const jenisKontrak = params.jenis ?? "";
  const modelKerja = params.model ?? "";
  const halaman = parseInt(params.halaman ?? "1", 10);

  const [{ lowongan, total, totalHalaman }, jenisList, modelList] =
    await Promise.all([
      ambilLowonganTerbit({ pencarian, jenisKontrak, modelKerja, halaman }),
      ambilJenisKontrak(),
      ambilModelKerja(),
    ]);

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Karir di Re:Form</h1>
        <p className="text-muted-foreground">
          {total} lowongan kerja tersedia
        </p>
      </div>

      {/* Form Pencarian & Filter */}
      <FormPencarian
        jenisList={jenisList}
        modelList={modelList}
        labelJenis={LABEL_JENIS_KONTRAK}
        labelModel={LABEL_MODEL_KERJA}
      />

      {/* Daftar Lowongan */}
      {lowongan.length === 0 ? (
        <div className="text-center py-16">
          <Briefcase className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-lg font-medium mb-2">Belum ada lowongan</h2>
          <p className="text-muted-foreground">
            {pencarian || jenisKontrak || modelKerja
              ? "Tidak ada lowongan yang sesuai filter Anda"
              : "Saat ini belum ada lowongan kerja yang dibuka"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 mt-8">
            {lowongan.map((item) => (
              <KartuLowongan key={item.id} lowongan={item} />
            ))}
          </div>

          {/* Pagination */}
          {totalHalaman > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {Array.from({ length: totalHalaman }, (_, i) => i + 1).map(
                (page) => (
                  <a
                    key={page}
                    href={`/karir?${new URLSearchParams({
                      ...(pencarian && { q: pencarian }),
                      ...(jenisKontrak && { jenis: jenisKontrak }),
                      ...(modelKerja && { model: modelKerja }),
                      halaman: page.toString(),
                    }).toString()}`}
                    className={`px-4 py-2 rounded-md ${
                      page === halaman
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted hover:bg-muted/80"
                    }`}
                  >
                    {page}
                  </a>
                )
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
