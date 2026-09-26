import { cookies } from "next/headers";
import { buatKlienServer } from "./server";

/**
 * Ambil profil pengguna yang sedang login dari database.
 * Menggabungkan data dari auth.users dan tabel profil.
 */
export async function ambilProfil() {
  const supabase = await buatKlienServer();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Ambil profil dari tabel profil
  const { data: profil, error: profilError } = await supabase
    .from("profil")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profilError) {
    console.error("Gagal mengambil profil:", profilError);
    return null;
  }

  return profil;
}

/**
 * Ambil peran pengguna yang sedang login.
 * Mengembalikan salah satu: 'super_admin', 'hcm', 'karyawan', atau null.
 */
export async function ambilPeran(): Promise<
  "super_admin" | "hcm" | "karyawan" | null
> {
  const profil = await ambilProfil();
  return profil?.peran ?? null;
}

/**
 * Cek apakah pengguna adalah Super Admin.
 */
export async function adalahSuperAdmin(): Promise<boolean> {
  const peran = await ambilPeran();
  return peran === "super_admin";
}

/**
 * Cek apakah pengguna adalah HCM.
 */
export async function adalahHcm(): Promise<boolean> {
  const peran = await ambilPeran();
  return peran === "hcm";
}

/**
 * Cek apakah pengguna adalah Super Admin atau HCM.
 */
export async function adalahSuperAdminAtauHcm(): Promise<boolean> {
  const peran = await ambilPeran();
  return peran === "super_admin" || peran === "hcm";
}

/**
 * Ambil daftar semua pengguna (untuk admin).
 */
export async function ambilDaftarPengguna() {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("profil")
    .select(`
      id,
      nama,
      peran,
      dibuat_di
    `)
    .order("dibuat_di", { ascending: false });

  if (error) {
    throw new Error(`Gagal mengambil daftar pengguna: ${error.message}`);
  }

  return data;
}
