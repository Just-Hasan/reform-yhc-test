"use server";

/**
 * Server Actions untuk fitur Follow Up
 * Brain dump / catatan dengan editor rich text
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ambilUserIdTerverifikasi, createClient } from "@/lib/supabase/server";
import {
  uuidSchema,
  skemaSimpanFollowUp,
  skemaUbahVisibilitas,
  skemaFilterFollowUp,
} from "@/lib/schemas/follow-up";
import { redirect } from "next/navigation";

/**
 * Tipe hasil operasi
 */
export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Pesan galat generik untuk keamanan
 * Tidak membedakan "tidak ada" dengan "tidak punya akses"
 */
const GALAT_GENERIK = "Terjadi kesalahan. Silakan coba lagi.";

/**
 * Max size JSON (~200KB)
 */
const MAX_JSON_SIZE = 200 * 1024;

/**
 * Buat catatan baru (pribadi default)
 */
export async function buatCatatan(): Promise<HasilOperasi<{ id: string }>> {
  const supabase = await createClient();

  // Verifikasi sesi
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Insert catatan baru
  const { data, error } = await supabase
    .from("follow_up")
    .insert({
      pemilik_id: user.id,
      judul: null,
      isi_json: { type: "doc", content: [] },
      isi_teks: "",
      ringkasan: "",
      visibilitas: "pribadi",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Redirect ke halaman edit
  redirect(`/follow-up/${data.id}`);
}

/**
 * Ambil satu catatan
 */
export async function ambilCatatan(
  id: string
): Promise<HasilOperasi<{
  id: string;
  judul: string | null;
  isi_json: unknown;
  visibilitas: string;
  pemilik_id: string;
  dibuat_di: string;
  diperbarui_di: string;
  profil?: { nama: string };
}>> {
  // Validasi UUID
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi sesi (ter-cache per request)
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Query catatan dengan join profil
  const { data, error } = await supabase
    .from("follow_up")
    .select(`
      id,
      judul,
      isi_json,
      visibilitas,
      pemilik_id,
      dibuat_di,
      diperbarui_di,
      profil:pemilik_id(nama)
    `)
    .eq("id", id)
    .single();

  // RLS akan menangani keamanan - jika tidak ada data, berarti tidak punya akses
  if (error || !data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Handle profil (mungkin array dari Supabase)
  const profilData = Array.isArray(data.profil) ? data.profil[0] : data.profil;

  return {
    berhasil: true,
    data: {
      id: data.id,
      judul: data.judul,
      isi_json: data.isi_json,
      visibilitas: data.visibilitas,
      pemilik_id: data.pemilik_id,
      dibuat_di: data.dibuat_di,
      diperbarui_di: data.diperbarui_di,
      profil: profilData,
    },
  };
}

/**
 * Ambil daftar catatan (paginated, filtered)
 */
export async function ambilDaftarCatatan(params?: {
  filter?: "punya_saya" | "publik" | "semua";
  pencarian?: string;
  halaman?: number;
  ukuran?: number;
}): Promise<{
  catatan: Array<{
    id: string;
    judul: string | null;
    ringkasan: string;
    visibilitas: string;
    pemilik_id: string;
    diperbarui_di: string;
    profil?: { nama: string };
  }>;
  total: number;
  halaman: number;
  ukuran: number;
  totalHalaman: number;
}> {
  const hasilValidasi = skemaFilterFollowUp.safeParse(params ?? {});
  if (!hasilValidasi.success) {
    return {
      catatan: [],
      total: 0,
      halaman: 1,
      ukuran: 24,
      totalHalaman: 0,
    };
  }

  const { filter, pencarian, halaman, ukuran } = hasilValidasi.data;

  const supabase = await createClient();

  // Verifikasi sesi (ter-cache per request)
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return {
      catatan: [],
      total: 0,
      halaman: 1,
      ukuran: 24,
      totalHalaman: 0,
    };
  }

  // Build query
  let query = supabase
    .from("follow_up")
    .select(
      `
      id,
      judul,
      ringkasan,
      visibilitas,
      pemilik_id,
      diperbarui_di,
      profil:pemilik_id(nama)
    `,
      { count: "exact" }
    );

  // Filter berdasarkan parameter
  switch (filter) {
    case "punya_saya":
      query = query.eq("pemilik_id", userId);
      break;
    case "publik":
      query = query.eq("visibilitas", "publik").neq("pemilik_id", userId);
      break;
    case "semua":
    default:
      // Semua yang bisa dilihat: punya sendiri + publik
      query = query.or(`pemilik_id.eq.${userId},visibilitas.eq.publik`);
      break;
  }

  // Pencarian
  if (pencarian) {
    query = query.or(
      `judul.ilike.%${pencarian}%,isi_teks.ilike.%${pencarian}%`
    );
  }

  // Urut terbaru
  query = query.order("diperbarui_di", { ascending: false });

  // Pagination
  const dari = (halaman - 1) * ukuran;
  query = query.range(dari, dari + ukuran - 1);

  const { data, error, count } = await query;

  if (error || !data) {
    return {
      catatan: [],
      total: 0,
      halaman,
      ukuran,
      totalHalaman: 0,
    };
  }

  // Transform data dengan handle profil (mungkin array dari Supabase)
  const catatanData = data.map((item: Record<string, unknown>) => {
    const profilData = Array.isArray(item.profil) ? item.profil[0] : item.profil;
    return {
      id: item.id as string,
      judul: item.judul as string | null,
      ringkasan: item.ringkasan as string,
      visibilitas: item.visibilitas as string,
      pemilik_id: item.pemilik_id as string,
      diperbarui_di: item.diperbarui_di as string,
      profil: profilData as { nama: string } | undefined,
    };
  });

  return {
    catatan: catatanData,
    total: count ?? 0,
    halaman,
    ukuran,
    totalHalaman: Math.ceil((count ?? 0) / ukuran),
  };
}

/**
 * Simpan/update catatan
 */
export async function simpanCatatan(
  id: string,
  input: unknown
): Promise<HasilOperasi> {
  // Validasi UUID
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Validasi input
  const hasilValidasi = skemaSimpanFollowUp.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = hasilValidasi.data;

  // Validasi ukuran JSON
  const jsonString = JSON.stringify(data.isiJson);
  if (jsonString.length > MAX_JSON_SIZE) {
    return { berhasil: false, galat: "Ukuran konten terlalu besar (maksimal 200KB)" };
  }

  // Validasi ukuran judul
  if (data.judul && data.judul.length > 255) {
    return { berhasil: false, galat: "Judul terlalu panjang (maksimal 255 karakter)" };
  }

  const supabase = await createClient();

  // Verifikasi sesi
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Update dengan filter pemilik_id (keamanan eksplisit)
  const { error } = await supabase
    .from("follow_up")
    .update({
      judul: data.judul,
      isi_json: data.isiJson,
      isi_teks: data.isiTeks,
      ringkasan: data.ringkasan,
      visibilitas: data.visibilitas,
    })
    .eq("id", id)
    .eq("pemilik_id", user.id); // Filter pemilik - keamanan eksplisit

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Simpan judul saja (dipakai autosave judul)
 * Tidak menyentuh isi_json, isi_teks, ringkasan, maupun visibilitas
 */
export async function simpanJudul(
  id: string,
  judul: string | null
): Promise<HasilOperasi> {
  // Validasi UUID
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Validasi judul
  const hasilJudul = z
    .string()
    .trim()
    .max(255, "Judul terlalu panjang (maksimal 255 karakter)")
    .nullable()
    .safeParse(judul);

  if (!hasilJudul.success) {
    return {
      berhasil: false,
      galat: hasilJudul.error.issues[0]?.message ?? GALAT_GENERIK,
    };
  }

  const judulBersih = hasilJudul.data || null; // string kosong jadi null

  const supabase = await createClient();

  // Verifikasi sesi
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Update hanya kolom judul dengan filter pemilik_id (keamanan eksplisit)
  const { data, error } = await supabase
    .from("follow_up")
    .update({ judul: judulBersih })
    .eq("id", id)
    .eq("pemilik_id", user.id)
    .select("id");

  // Tidak ada baris yang berubah: catatan tidak ada atau bukan milik user
  if (error || !data || data.length === 0) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Ubah visibilitas catatan
 */
export async function ubahVisibilitas(
  id: string,
  visibilitas: "pribadi" | "publik"
): Promise<HasilOperasi> {
  // Validasi UUID
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Validasi visibilitas
  const hasilValidasi = skemaUbahVisibilitas.safeParse({ visibilitas });
  if (!hasilValidasi.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi sesi
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Update dengan filter pemilik_id (keamanan eksplisit)
  const { error } = await supabase
    .from("follow_up")
    .update({ visibilitas })
    .eq("id", id)
    .eq("pemilik_id", user.id);

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);

  return { berhasil: true, pesan: "Visibilitas berhasil diubah" };
}

/**
 * Hapus catatan
 */
export async function hapusCatatan(id: string): Promise<HasilOperasi> {
  // Validasi UUID
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi sesi
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Delete dengan filter pemilik_id (keamanan eksplisit)
  // Pertama cek apakah record ada dan milik user
  const { count: checkCount } = await supabase
    .from("follow_up")
    .select("*", { count: "exact", head: true })
    .eq("id", id)
    .eq("pemilik_id", user.id);

  if (!checkCount || checkCount === 0) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Delete
  const { error } = await supabase
    .from("follow_up")
    .delete()
    .eq("id", id)
    .eq("pemilik_id", user.id);

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");

  return { berhasil: true, pesan: "Catatan berhasil dihapus" };
}

/**
 * Cek apakah user adalah pemilik catatan
 */
export async function cekPemilikCatatan(
  id: string
): Promise<{ adalahPemilik: boolean }> {
  const hasilUuid = uuidSchema.safeParse(id);
  if (!hasilUuid.success) {
    return { adalahPemilik: false };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { adalahPemilik: false };
  }

  const { count } = await supabase
    .from("follow_up")
    .select("*", { count: "exact", head: true })
    .eq("id", id)
    .eq("pemilik_id", user.id);

  return { adalahPemilik: (count ?? 0) > 0 };
}
