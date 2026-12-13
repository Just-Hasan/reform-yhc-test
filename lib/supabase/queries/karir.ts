/**
 * Query lowongan untuk halaman publik karir.
 * Hanya mengambil kolom publik, filter status terbit.
 */

import { cache } from "react";
import { createClientPublik } from "@/lib/supabase/publik";

export type LowonganPublik = {
  id: number;
  slug: string;
  judul: string;
  unit: string | null;
  jenis_kontrak: string | null;
  model_kerja: string | null;
  tingkat_pengalaman: string | null;
  lokasi: string | null;
  gaji_min: number | null;
  gaji_maks: number | null;
  tampilkan_gaji: boolean;
  deskripsi_json: string | null;
  persyaratan_json: string | null;
  tanggal_terbit: string | null;
  berakhir_pada: string | null;
};

function getHariIniWita(): string {
  // Format: YYYY-MM-DD di timezone WITA (Asia/Makassar)
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Ambil daftar lowongan terbit (paginated).
 * Hanya kolom publik, filter: status='terbit', tidak dihapus, belum kedaluwarsa.
 */
export const ambilLowonganTerbit = cache(
  async function (
    params?: {
      pencarian?: string;
      jenisKontrak?: string;
      modelKerja?: string;
      halaman?: number;
    }
  ) {
    const supabase = await createClientPublik();
    const { pencarian, jenisKontrak, modelKerja, halaman = 1 } = params ?? {};
    const ukuran = 12;
    const hariIni = getHariIniWita();

    let query = supabase
      .from("lowongan")
      .select(
        "id, slug, judul, unit, jenis_kontrak, model_kerja, tingkat_pengalaman, lokasi, gaji_min, gaji_maks, tampilkan_gaji, tanggal_terbit, berakhir_pada",
        { count: "exact" }
      )
      .eq("status", "terbit")
      .is("dihapus_di", null)
      .or(`berakhir_pada.is.null,berakhir_pada.gte.${hariIni}`)
      .order("tanggal_terbit", { ascending: false })
      .range((halaman - 1) * ukuran, halaman * ukuran - 1);

    if (jenisKontrak) {
      query = query.eq("jenis_kontrak", jenisKontrak);
    }
    if (modelKerja) {
      query = query.eq("model_kerja", modelKerja);
    }
    if (pencarian) {
      query = query.ilike("judul", `%${pencarian}%`);
    }

    const { data, count, error } = await query;

    if (error) {
      console.error("Error fetching lowongan:", error.message);
      return {
        lowongan: [] as LowonganPublik[],
        total: 0,
        totalHalaman: 0,
        halaman,
      };
    }

    return {
      lowongan: (data ?? []) as LowonganPublik[],
      total: count ?? 0,
      totalHalaman: Math.ceil((count ?? 0) / ukuran),
      halaman,
    };
  }
);

/**
 * Ambil satu lowongan berdasarkan slug (untuk halaman detail).
 */
export async function ambilLowonganPublik(
  slug: string
): Promise<LowonganPublik | null> {
  const supabase = await createClientPublik();
  const hariIni = getHariIniWita();

  const { data, error } = await supabase
    .from("lowongan")
    .select(
      "id, slug, judul, unit, jenis_kontrak, model_kerja, tingkat_pengalaman, lokasi, gaji_min, gaji_maks, tampilkan_gaji, deskripsi_json, persyaratan_json, tanggal_terbit, berakhir_pada"
    )
    .eq("slug", slug)
    .eq("status", "terbit")
    .is("dihapus_di", null)
    .or(`berakhir_pada.is.null,berakhir_pada.gte.${hariIni}`)
    .single();

  if (error || !data) {
    return null;
  }

  return data as LowonganPublik;
}

/**
 * Ambil semua jenis kontrak unik dari lowongan terbit.
 */
export async function ambilJenisKontrak(): Promise<string[]> {
  const supabase = await createClientPublik();

  const { data } = await supabase
    .from("lowongan")
    .select("jenis_kontrak")
    .eq("status", "terbit")
    .not("jenis_kontrak", "is", null)
    .not("jenis_kontrak", "eq", "");

  const unik = [...new Set((data ?? []).map((d) => d.jenis_kontrak))];
  return unik.sort();
}

/**
 * Ambil semua model kerja unik dari lowongan terbit.
 */
export async function ambilModelKerja(): Promise<string[]> {
  const supabase = await createClientPublik();

  const { data } = await supabase
    .from("lowongan")
    .select("model_kerja")
    .eq("status", "terbit")
    .not("model_kerja", "is", null)
    .not("model_kerja", "eq", "");

  const unik = [...new Set((data ?? []).map((d) => d.model_kerja))];
  return unik.sort();
}
