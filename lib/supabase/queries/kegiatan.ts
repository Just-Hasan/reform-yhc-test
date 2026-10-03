/**
 * Query functions untuk kegiatan/event HC
 */

import { cache } from "react";
import { buatKlienServer } from "../server";
import type { Kegiatan, FilterKegiatan } from "@/lib/schemas/kegiatan";

/**
 * Ambil daftar semua kegiatan untuk rentang tanggal tertentu.
 * Mengambil kegiatan tunggal dan aturan berulang (bukan kejadian perluasan).
 */
export const ambilDaftarKegiatanRentang = cache(
  async (filter: FilterKegiatan): Promise<Kegiatan[]> => {
    const supabase = await buatKlienServer();

    const { data, error } = await supabase
      .from("kegiatan")
      .select("*")
      .eq("induk_id", null) // Hanya aturan utama, bukan override
      .or(
        // Kegiatan tidak berulang dalam rentang
        `and(berulang.eq.false,tanggal.gte.${filter.tanggalMulai},tanggal.lte.${filter.tanggalAkhir})`
      )
      .order("tanggal", { ascending: true })
      .order("jam_mulai", { ascending: true });

    if (error) {
      throw new Error(`Gagal mengambil daftar kegiatan: ${error.message}`);
    }

    return data ?? [];
  }
);

/**
 * Ambil daftar semua kegiatan (tanpa filter).
 * Termasuk override tetapi tidak termasuk induk berulang (karena override punya induk_id).
 */
export const ambilDaftarKegiatan = cache(async (): Promise<Kegiatan[]> => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("kegiatan")
    .select("*")
    .order("tanggal", { ascending: false })
    .order("jam_mulai", { ascending: false });

  if (error) {
    throw new Error(`Gagal mengambil daftar kegiatan: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil daftar kegiatan mendatang (dari tanggal hari ini).
 * Untuk ditampilkan di dashboard atau widget.
 */
export const ambilKegiatanMendatang = cache(async (): Promise<Kegiatan[]> => {
  const supabase = await buatKlienServer();
  const hariIni = new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("induk_id", null) // Hanya aturan utama
    .or(
      `and(berulang.eq.false,tanggal.gte.${hariIni}),and(berulang.eq.true)`
    )
    .order("tanggal", { ascending: true })
    .order("jam_mulai", { ascending: true })
    .limit(10);

  if (error) {
    throw new Error(`Gagal mengambil kegiatan mendatang: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil satu kegiatan berdasarkan ID (termasuk override).
 */
export const ambilKegiatan = cache(async (id: number): Promise<Kegiatan | null> => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return null;
  }

  return data;
});

/**
 * Ambil kegiatan berdasarkan IDInduk (override).
 */
export const ambilOverride = cache(async (indukId: number): Promise<Kegiatan[]> => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("induk_id", indukId)
    .order("tanggal", { ascending: true });

  if (error) {
    throw new Error(`Gagal mengambil override: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Hitung durasi dalam format HH:MM
 */
export function hitungDurasi(jamMulai: string, jamSelesai: string): string {
  const [startH, startM] = jamMulai.split(":").map(Number);
  const [endH, endM] = jamSelesai.split(":").map(Number);

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const duration = endMinutes - startMinutes;

  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}
