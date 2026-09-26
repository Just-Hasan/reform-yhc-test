/**
 * Query functions untuk kategori Re:Track
 * Menggunakan React.cache untuk memoization
 */

import { cache } from "react";
import { buatKlienServer } from "../server";

/**
 * Ambil daftar semua kategori.
 * Di-cache per-request untuk menghindari duplicate calls.
 */
export const ambilDaftarKategori = cache(async () => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("kategori")
    .select("*")
    .order("nama", { ascending: true });

  if (error) {
    throw new Error(`Gagal mengambil daftar kategori: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil satu kategori berdasarkan ID.
 */
export const ambilKategori = cache(async (id: number) => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("kategori")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(`Gagal mengambil kategori: ${error.message}`);
  }

  return data;
});
