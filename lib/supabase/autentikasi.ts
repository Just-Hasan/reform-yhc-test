"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Tipe hasil operasi autentikasi
 */
export type HasilAutentikasi =
  | { berhasil: true; pesan?: string }
  | { berhasil: false; pesan: string };

/**
 * Login dengan email dan password.
 * Jika berhasil, langsung redirect ke /pekerjaan.
 */
export async function login(
  email: string,
  password: string
): Promise<HasilAutentikasi> {
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      berhasil: false,
      pesan: "Email atau password salah",
    };
  }

  // redirect() bekerja dengan melempar error khusus,
  // jadi harus berada di luar try/catch
  redirect("/pekerjaan");
}

/**
 * Register akun baru.
 * Setelah register, profil akan dibuat otomatis via trigger.
 */
export async function register(
  email: string,
  password: string,
  nama: string
): Promise<HasilAutentikasi> {
  const supabase = await createClient();

  // 1. Daftar akun di auth.users
  const { error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        nama,
      },
    },
  });

  if (signUpError) {
    // Handle email sudah terdaftar
    if (signUpError.message.includes("already")) {
      return {
        berhasil: false,
        pesan: "Email sudah terdaftar. Silakan login.",
      };
    }
    return {
      berhasil: false,
      pesan: signUpError.message,
    };
  }

  // 2. Buat profil (via RPC atau langsung insert)
  // Note: Karena trigger untuk buat profil belum ada,
  // kita buat profil manual di sini
  const { data: userData } = await supabase.auth.getUser();
  if (userData.user) {
    const { error: profilError } = await supabase.from("profil").insert({
      id: userData.user.id,
      nama,
      peran: "karyawan", // Default role
    });

    if (profilError) {
      console.error("Gagal membuat profil:", profilError);
      // Tidak return error karena akun sudah terbuat
      // Nanti bisa dibuat manual atau via trigger
    }
  }

  return {
    berhasil: true,
    pesan: "Akun berhasil dibuat. Silakan login.",
  };
}

/**
 * Logout - hapus sesi.
 */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}

/**
 * Redirect ke halaman login.
 */
export async function redirectKeLogin(): Promise<never> {
  redirect("/login");
}

/**
 * Redirect ke halaman utama setelah login.
 */
export async function redirectKeHome(): Promise<never> {
  redirect("/pekerjaan");
}