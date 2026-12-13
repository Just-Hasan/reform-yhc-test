/**
 * Query functions untuk pengguna/profil Re:Track
 * Menggunakan React.cache untuk memoization
 */

import { cache } from "react";
import { ambilUserIdTerverifikasi, createClient } from "../server";

/**
 * Ambil daftar semua pengguna (untuk dropdown kolaborator).
 * Di-cache per-request untuk menghindari duplicate calls.
 */
export const ambilOpsiKolaborator = cache(async () => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profil")
    .select("id, nama")
    .order("nama", { ascending: true });

  if (error) {
    throw new Error(`Gagal mengambil daftar pengguna: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil profil pengguna saat ini (per-request cached).
 * Memakai `ambilUserIdTerverifikasi()` agar tidak mengulang network round-trip auth.
 */
export const ambilProfilSaya = cache(async () => {
  const userId = await ambilUserIdTerverifikasi();

  if (!userId) {
    return null;
  }

  const supabase = await createClient();
  const { data: profil, error } = await supabase
    .from("profil")
    .select("id, nama, peran")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("Gagal mengambil profil:", error);
    return null;
  }

  return profil;
});

/**
 * Ambil profil pengguna berdasarkan ID.
 */
export const ambilProfil = cache(async (userId: string) => {
  const supabase = await createClient();

  const { data: profil, error } = await supabase
    .from("profil")
    .select("id, nama, peran")
    .eq("id", userId)
    .single();

  if (error) {
    throw new Error(`Gagal mengambil profil: ${error.message}`);
  }

  return profil;
});
