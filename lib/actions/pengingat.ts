"use server";

/**
 * Server Actions untuk pengaturan pengingat ulang tahun
 */

import { buatKlienServer } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  skemaPengaturanInput,
  skemaPengaturanPekerjaanHarianInput,
  type HasilOperasi,
} from "@/lib/schemas/pengingat";

/**
 * Ambil pengaturan pengingat
 */
export async function ambilPengaturan(): Promise<{
  aktif: boolean;
  hari_sebelum: number[];
  jam_kirim: string;
  zona_waktu: string;
} | null> {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("pengaturan_pengingat")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("Error ambil pengaturan:", error);
    return null;
  }

  return data;
}

/**
 * Update pengaturan pengingat
 * Hanya super_admin dan hcm yang boleh
 */
export async function updatePengaturan(
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Cek apakah user punya izin
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", userData.user.id)
    .single();

  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk mengubah pengaturan" };
  }

  // Validasi input
  const validasi = skemaPengaturanInput.safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = validasi.data;

  // Update pengaturan
  const { error } = await supabase
    .from("pengaturan_pengingat")
    .update({
      aktif: data.aktif,
      hari_sebelum: data.hari_sebelum,
      jam_kirim: data.jam_kirim,
      zona_waktu: data.zona_waktu,
      diubah_oleh: userData.user.id,
    })
    .eq("id", 1);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menyimpan pengaturan: ${error.message}`,
    };
  }

  revalidatePath("/pengingat");

  return { berhasil: true, pesan: "Pengaturan berhasil disimpan" };
}

// =====================================================
// Fungsi untuk Pengingat Pekerjaan Harian
// =====================================================

/**
 * Ambil pengaturan pengingat pekerjaan harian
 */
export async function ambilPengaturanPekerjaanHarian(): Promise<{
  aktif: boolean;
  menit_sebelum_pulang: number[];
} | null> {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("pengaturan_pengingat_pekerjaan")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("Error ambil pengaturan pekerjaan harian:", error);
    return null;
  }

  return {
    aktif: data.aktif,
    menit_sebelum_pulang: data.menit_sebelum_pulang,
  };
}

/**
 * Update pengaturan pengingat pekerjaan harian
 * Hanya super_admin dan hcm yang boleh
 */
export async function updatePengaturanPekerjaanHarian(
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Cek apakah user punya izin
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", userData.user.id)
    .single();

  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    return {
      berhasil: false,
      galat: "Anda tidak memiliki izin untuk mengubah pengaturan",
    };
  }

  // Validasi input
  const validasi = skemaPengaturanPekerjaanHarianInput.safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = validasi.data;

  // Update pengaturan
  const { error } = await supabase
    .from("pengaturan_pengingat_pekerjaan")
    .update({
      aktif: data.aktif,
      menit_sebelum_pulang: data.menit_sebelum_pulang,
      diubah_oleh: userData.user.id,
    })
    .eq("id", 1);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menyimpan pengaturan: ${error.message}`,
    };
  }

  revalidatePath("/pengingat");

  return { berhasil: true, pesan: "Pengaturan berhasil disimpan" };
}
