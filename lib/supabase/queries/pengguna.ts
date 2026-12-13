/**
 * Query functions untuk pengguna/profil Re:Form.
 * Menggunakan React.cache untuk memoization per-request.
 */

import { cache } from "react";
import { ambilUserIdTerverifikasi, createClient } from "../server";
import { createClientAdmin } from "../admin";

export type ProfilSaya = {
  id: string;
  nama: string;
  peran: "super_admin" | "hcm" | "karyawan";
  avatar_url: string | null;
  akses_sesi_satu_satu: boolean;
};

/**
 * Ambil daftar semua pengguna (untuk dropdown kolaborator).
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
 * Defensif terhadap kolom migrasi baru (`avatar_url`, `akses_sesi_satu_satu`).
 */
export const ambilProfilSaya = cache(async (): Promise<ProfilSaya | null> => {
  const userId = await ambilUserIdTerverifikasi();

  if (!userId) {
    return null;
  }

  const supabase = await createClient();
  const { data: profil, error } = await (supabase as any)
    .from("profil")
    .select("id, nama, peran, avatar_url, akses_sesi_satu_satu")
    .eq("id", userId)
    .maybeSingle();

  if (error && error.code === "42703") {
    // Fallback bertahap sebelum migrasi baru dijalankan
    const { data: dasar, error: errDasar } = await supabase
      .from("profil")
      .select("id, nama, peran")
      .eq("id", userId)
      .maybeSingle();

    if (errDasar || !dasar) return null;
    return {
      id: dasar.id,
      nama: dasar.nama,
      peran: dasar.peran as ProfilSaya["peran"],
      avatar_url: null,
      akses_sesi_satu_satu: false,
    };
  }

  if (error || !profil) {
    if (error) console.error("Gagal mengambil profil:", error);
    return null;
  }

  return {
    id: profil.id,
    nama: profil.nama,
    peran: profil.peran as ProfilSaya["peran"],
    avatar_url: profil.avatar_url ?? null,
    akses_sesi_satu_satu: Boolean(profil.akses_sesi_satu_satu),
  };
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

export type BarisPengguna = {
  id: string;
  nama: string;
  email: string | null;
  peran: "super_admin" | "hcm" | "karyawan";
  avatar_url: string | null;
  akses_sesi_satu_satu: boolean;
  dibuat_di: string;
};

/**
 * Ambil seluruh daftar pengguna beserta email (khusus Super Admin & HCM).
 */
export const ambilDaftarPenggunaLengkap = cache(
  async (): Promise<BarisPengguna[]> => {
    const saya = await ambilProfilSaya();
    if (!saya || (saya.peran !== "super_admin" && saya.peran !== "hcm")) {
      return [];
    }

    const admin = createClientAdmin();

    // Ambil profil + email dari auth.users secara paralel
    const [profilRes, authUsersRes] = await Promise.all([
      (admin as any)
        .from("profil")
        .select("id, nama, peran, avatar_url, akses_sesi_satu_satu, dibuat_di")
        .order("dibuat_di", { ascending: false }),
      admin.auth.admin.listUsers({ perPage: 200 }),
    ]);

    let barisProfil = profilRes.data as Array<{
      id: string;
      nama: string;
      peran: string;
      avatar_url?: string | null;
      akses_sesi_satu_satu?: boolean;
      dibuat_di: string;
    }> | null;

    if (profilRes.error && profilRes.error.code === "42703") {
      const fallback = await admin
        .from("profil")
        .select("id, nama, peran, dibuat_di")
        .order("dibuat_di", { ascending: false });
      barisProfil = (fallback.data ?? []) as typeof barisProfil;
    }

    const petaEmail = new Map<string, string>();
    for (const u of authUsersRes.data?.users ?? []) {
      if (u.id && u.email) petaEmail.set(u.id, u.email);
    }

    return (barisProfil ?? []).map((p) => ({
      id: p.id,
      nama: p.nama,
      email: petaEmail.get(p.id) ?? null,
      peran: p.peran as BarisPengguna["peran"],
      avatar_url: p.avatar_url ?? null,
      akses_sesi_satu_satu: Boolean(p.akses_sesi_satu_satu),
      dibuat_di: p.dibuat_di,
    }));
  }
);
