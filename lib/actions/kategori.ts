"use server";

/**
 * Server Actions untuk operasi CRUD kategori
 * Hanya export async functions
 */

import { buatKlienServer } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { skemaKategoriInput, type HasilOperasi } from "@/lib/schemas/kategori";

/**
 * Tambah kategori baru.
 */
export async function tambahKategori(input: unknown): Promise<HasilOperasi<{ id: number }>> {
  const supabase = await buatKlienServer();

  const hasilValidasi = skemaKategoriInput.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  const { data, error } = await supabase
    .from("kategori")
    .insert({
      nama: hasilValidasi.data.nama,
      deskripsi: hasilValidasi.data.deskripsi ?? null,
      color: hasilValidasi.data.color,
      dibuat_oleh: userData.user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { berhasil: false, galat: `Gagal membuat kategori: ${error.message}` };
  }

  revalidatePath("/kategori");

  return { berhasil: true, data: { id: data.id }, pesan: "Kategori berhasil dibuat" };
}

/**
 * Update kategori.
 */
export async function updateKategori(id: number, input: unknown): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const hasilValidasi = skemaKategoriInput.partial().safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const updateData: Record<string, unknown> = {};
  if (hasilValidasi.data.nama !== undefined) updateData.nama = hasilValidasi.data.nama;
  if (hasilValidasi.data.deskripsi !== undefined) updateData.deskripsi = hasilValidasi.data.deskripsi;
  if (hasilValidasi.data.color !== undefined) updateData.color = hasilValidasi.data.color;

  const { error } = await supabase.from("kategori").update(updateData).eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal mengupdate kategori: ${error.message}` };
  }

  revalidatePath("/kategori");

  return { berhasil: true, pesan: "Kategori berhasil diperbarui" };
}

/**
 * Hapus kategori.
 */
export async function hapusKategori(id: number): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const { error } = await supabase.from("kategori").delete().eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus kategori: ${error.message}` };
  }

  revalidatePath("/kategori");

  return { berhasil: true, pesan: "Kategori berhasil dihapus" };
}
