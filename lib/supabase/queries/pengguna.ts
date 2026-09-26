/**
 * Query functions untuk pengguna/profil Re:Track
 * Menggunakan React.cache untuk memoization
 */

import { cache } from "react";
import { buatKlienServer } from "../server";

/**
 * Ambil daftar semua pengguna (untuk dropdown kolaborator).
 * Di-cache per-request untuk menghindari duplicate calls.
 */
export const ambilOpsiKolaborator = cache(async () => {
  const supabase = await buatKlienServer();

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
 * Ambil profil pengguna saat ini.
 */
export const ambilProfilSaya = cache(async () => {
  const supabase = await buatKlienServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profil, error } = await supabase
    .from("profil")
    .select("id, nama, peran")
    .eq("id", user.id)
    .single();

  if (error) {
    throw new Error(`Gagal mengambil profil: ${error.message}`);
  }

  return profil;
});

/**
 * Ambil profil pengguna berdasarkan ID.
 */
export const ambilProfil = cache(async (userId: string) => {
  const supabase = await buatKlienServer();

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
