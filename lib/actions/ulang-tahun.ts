"use server";

/**
 * Server Actions untuk operasi CRUD ulang tahun karyawan
 */

import { buatKlienServer } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  skemaUlangTahunInput,
  type HasilOperasi,
} from "@/lib/schemas/ulang-tahun";

/**
 * Tambah data ulang tahun baru.
 */
export async function tambahUlangTahun(input: unknown): Promise<HasilOperasi<{ id: number }>> {
  const supabase = await buatKlienServer();

  const validasi = skemaUlangTahunInput.safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  // Cek apakah user punya peran yang diizinkan
  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", userData.user.id)
    .single();

  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk menambah data" };
  }

  const { data, error } = await supabase
    .from("ulang_tahun")
    .insert({
      nama_karyawan: validasi.data.nama_karyawan,
      jabatan: validasi.data.jabatan ?? null,
      unit: validasi.data.unit ?? null,
      tanggal_lahir: validasi.data.tanggal_lahir,
      dibuat_oleh: userData.user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { berhasil: false, galat: `Gagal menyimpan data: ${error.message}` };
  }

  revalidatePath("/ulang-tahun");

  return { berhasil: true, data: { id: data.id }, pesan: "Data ulang tahun berhasil ditambahkan" };
}

/**
 * Update data ulang tahun.
 */
export async function updateUlangTahun(
  id: number,
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Cek izin terlebih dahulu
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
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk mengubah data" };
  }

  const validasi = skemaUlangTahunInput.partial().safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const updateData: Record<string, unknown> = {};
  if (validasi.data.nama_karyawan !== undefined)
    updateData.nama_karyawan = validasi.data.nama_karyawan;
  if (validasi.data.jabatan !== undefined)
    updateData.jabatan = validasi.data.jabatan;
  if (validasi.data.unit !== undefined)
    updateData.unit = validasi.data.unit;
  if (validasi.data.tanggal_lahir !== undefined)
    updateData.tanggal_lahir = validasi.data.tanggal_lahir;

  if (Object.keys(updateData).length === 0) {
    return { berhasil: false, galat: "Tidak ada data yang diubah" };
  }

  const { error } = await supabase.from("ulang_tahun").update(updateData).eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal memperbarui data: ${error.message}` };
  }

  revalidatePath("/ulang-tahun");

  return { berhasil: true, pesan: "Data ulang tahun berhasil diperbarui" };
}

/**
 * Hapus data ulang tahun.
 */
export async function hapusUlangTahun(id: number): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Cek izin terlebih dahulu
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
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk menghapus data" };
  }

  const { error } = await supabase.from("ulang_tahun").delete().eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus data: ${error.message}` };
  }

  revalidatePath("/ulang-tahun");

  return { berhasil: true, pesan: "Data ulang tahun berhasil dihapus" };
}
