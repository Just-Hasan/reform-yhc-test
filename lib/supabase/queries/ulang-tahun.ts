/**
 * Query functions untuk ulang tahun karyawan
 */

import { cache } from "react";
import { buatKlienServer } from "../server";
import type { UlangTahun, UlangTahunDisplay } from "@/lib/schemas/ulang-tahun";

/**
 * Ambil daftar semua ulang tahun, diurutkan berdasarkan tanggal terdekat
 */
export const ambilDaftarUlangTahun = cache(async (): Promise<UlangTahun[]> => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("ulang_tahun")
    .select("*")
    .order("tanggal_lahir", { ascending: true });

  if (error) {
    throw new Error(`Gagal mengambil daftar ulang tahun: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil daftar ulang tahun yang akan dirayakan dalam N hari ke depan
 */
export const ambilUlangTahunMendatang = cache(
  async (hariKeDepan: number = 7): Promise<UlangTahun[]> => {
    const supabase = await buatKlienServer();
    const sekarang = new Date();

    // Hitung rentang tanggal untuk pencarian
    const tanggalMulai = new Date(sekarang);
    tanggalMulai.setDate(sekarang.getDate());

    const tanggalAkhir = new Date(sekarang);
    tanggalAkhir.setDate(sekarang.getDate() + hariKeDepan);

    // Konversi ke format SQL
    const formatTanggal = (d: Date) =>
      d.toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("ulang_tahun")
      .select("*")
      .gte("tanggal_lahir", formatTanggal(tanggalMulai))
      .lte("tanggal_lahir", formatTanggal(tanggalAkhir))
      .order("tanggal_lahir", { ascending: true });

    if (error) {
      throw new Error(`Gagal mengambil ulang tahun mendatang: ${error.message}`);
    }

    return data ?? [];
  }
);

/**
 * Ambil satu data ulang tahun berdasarkan ID
 */
export const ambilUlangTahun = cache(async (id: number): Promise<UlangTahun | null> => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("ulang_tahun")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return null;
  }

  return data;
});

/**
 * Proses data ulang tahun menjadi format display dengan informasi tambahan
 */
export function prosesDataUlangTahun(data: UlangTahun[]): UlangTahunDisplay[] {
  const sekarang = new Date();
  const tahunIni = sekarang.getFullYear();

  return data.map((item) => {
    const [tahun, bulan, hari] = item.tanggal_lahir.split("-").map(Number);

    // Hitung tanggal perayaan tahun ini
    const tanggalPerayaan = new Date(tahunIni, bulan - 1, hari);
    const akanDirayakan =
      tanggalPerayaan >= sekarang ||
      (tanggalPerayaan.getMonth() === sekarang.getMonth() &&
        tanggalPerayaan.getDate() >= sekarang.getDate());

    return {
      ...item,
      bulan,
      hari,
      tahun,
      akanDirayakan,
    };
  });
}
