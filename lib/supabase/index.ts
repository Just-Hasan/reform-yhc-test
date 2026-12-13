/**
 * Modul Supabase untuk Re:Form
 *
 * Struktur:
 * - peramban.ts  : Klien untuk komponen klien (use client)
 * - server.ts    : Klien untuk Server Components dan Server Actions
 * - autentikasi.ts: Fungsi login, register, logout
 * - profil.ts    : Helper untuk ambil profil dan peran
 * - types.ts     : TypeScript types hasil generate
 */

// Klien
export { createClient } from "./client";
export { createClient as createServerClient, ambilSesi, ambilPengguna } from "./server";

// Autentikasi
export { login, register, logout, redirectKeLogin, redirectKeHome } from "./autentikasi";
export type { HasilAutentikasi } from "./autentikasi";

// Profil & Peran
export {
  ambilProfil,
  ambilPeran,
  adalahSuperAdmin,
  adalahHcm,
  adalahSuperAdminAtauHcm,
  ambilDaftarPengguna,
} from "./profil";

// Types
export type { Database } from "./types";
