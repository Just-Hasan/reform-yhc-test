"use server";

/**
 * Server Actions untuk fitur To-Do List (sebelumnya Follow Up).
 * Menggunakan `ambilUserIdTerverifikasi()` (JWKS lokal) agar responsif tanpa round-trip Auth.
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ambilUserIdTerverifikasi, createClient } from "@/lib/supabase/server";
import {
  uuidSchema,
  skemaMetadataTodo,
  skemaSimpanFollowUp,
  skemaUbahVisibilitas,
  type PrioritasTodo,
  type StatusTodo,
  type TodoItemDetail,
  type TodoItemRingkas,
} from "@/lib/schemas/follow-up";

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

const GALAT_GENERIK = "Terjadi kesalahan. Silakan coba lagi.";
const MAX_JSON_SIZE = 200 * 1024;

function parseProfil(raw: unknown): { nama: string } | undefined {
  if (!raw) return undefined;
  const obj = Array.isArray(raw) ? raw[0] : raw;
  if (obj && typeof obj === "object" && "nama" in obj) {
    return { nama: String((obj as { nama: unknown }).nama ?? "") };
  }
  return undefined;
}

function parsePicIds(row: Record<string, unknown>): string[] {
  if (Array.isArray(row.pic_ids)) {
    return row.pic_ids.filter((x): x is string => typeof x === "string" && x.length > 0);
  }
  if (typeof row.pic_id === "string" && row.pic_id.length > 0) {
    return [row.pic_id];
  }
  return [];
}

/**
 * Buat To-Do baru secara cepat (mengembalikan ID tanpa server redirect agar transisi klien instan).
 */
export async function buatCatatan(opsi?: {
  judul?: string;
  status?: StatusTodo;
  prioritas?: PrioritasTodo;
  picId?: string | null;
  picNama?: string | null;
  tenggat?: string | null;
}): Promise<HasilOperasi<{ id: string }>> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  const payloadLengkap: Record<string, unknown> = {
    pemilik_id: userId,
    judul: opsi?.judul?.trim() || null,
    isi_json: { type: "doc", content: [] },
    isi_teks: "",
    ringkasan: "",
    visibilitas: "pribadi",
    status: opsi?.status ?? "belum_mulai",
    prioritas: opsi?.prioritas ?? "perlu_follow_up",
    pic_id: opsi?.picId ?? null,
    pic_nama: opsi?.picNama?.trim() || null,
    tenggat: opsi?.tenggat || null,
  };

  let { data, error } = await (supabase.from("follow_up") as unknown as {
    insert: (v: Record<string, unknown>) => {
      select: (c: string) => {
        single: () => Promise<{
          data: { id: string } | null;
          error: { code?: string; message?: string } | null;
        }>;
      };
    };
  })
    .insert(payloadLengkap)
    .select("id")
    .single();

  // Fallback jika migrasi kolom baru belum di-push
  if (error?.code === "42703") {
    const fallback = await supabase
      .from("follow_up")
      .insert({
        pemilik_id: userId,
        judul: opsi?.judul?.trim() || null,
        isi_json: { type: "doc", content: [] },
        isi_teks: "",
        ringkasan: "",
        visibilitas: "pribadi",
      })
      .select("id")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  return { berhasil: true, data: { id: data.id } };
}

/**
 * Ambil satu To-Do lengkap untuk halaman editor.
 */
export async function ambilCatatan(
  id: string
): Promise<HasilOperasi<TodoItemDetail>> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  const resLengkap = await supabase
    .from("follow_up")
    .select(
      `
      id, judul, isi_json, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      dibuat_di, diperbarui_di,
      profil:pemilik_id(nama)
    `
    )
    .eq("id", id)
    .single();

  let row: Record<string, unknown> | null = resLengkap.data as Record<
    string,
    unknown
  > | null;
  let err = resLengkap.error;

  if (err?.code === "42703") {
    const fallbackMid = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, isi_json, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_nama, tenggat,
        dibuat_di, diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .eq("id", id)
      .single();
    row = fallbackMid.data as Record<string, unknown> | null;
    err = fallbackMid.error;
  }

  if (err?.code === "42703") {
    const fallback = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, isi_json, ringkasan, visibilitas, pemilik_id,
        dibuat_di, diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .eq("id", id)
      .single();
    row = fallback.data as Record<string, unknown> | null;
    err = fallback.error;
  }

  if (err || !row) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return {
    berhasil: true,
    data: {
      id: String(row.id),
      judul: (row.judul as string | null) ?? null,
      isi_json: row.isi_json,
      ringkasan: String(row.ringkasan ?? ""),
      visibilitas: row.visibilitas === "publik" ? "publik" : "pribadi",
      pemilik_id: String(row.pemilik_id),
      status: (row.status as StatusTodo) ?? "belum_mulai",
      prioritas: (row.prioritas as PrioritasTodo) ?? "perlu_follow_up",
      pic_id: (row.pic_id as string | null) ?? null,
      pic_ids: parsePicIds(row),
      pic_nama: (row.pic_nama as string | null) ?? null,
      tenggat: (row.tenggat as string | null) ?? null,
      dibuat_di: String(row.dibuat_di),
      diperbarui_di: String(row.diperbarui_di),
      profil: parseProfil(row.profil),
    },
  };
}

/**
 * Ambil seluruh To-Do yang dapat diakses pengguna (punya sendiri + publik) dalam 1 query cepat
 * agar perpindahan tab Punya Saya / Publik / Semua dan seluruh filter berlangsung 0ms di klien.
 */
export async function ambilSemuaCatatanAkses(): Promise<TodoItemRingkas[]> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) return [];

  const supabase = await createClient();

  const resLengkap = await supabase
    .from("follow_up")
    .select(
      `
      id, judul, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      diperbarui_di,
      profil:pemilik_id(nama)
    `
    )
    .order("diperbarui_di", { ascending: false })
    .limit(200);

  let rows: Array<Record<string, unknown>> | null = resLengkap.data as Array<
    Record<string, unknown>
  > | null;
  let err = resLengkap.error;

  if (err?.code === "42703") {
    const fallbackMid = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_nama, tenggat,
        diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .order("diperbarui_di", { ascending: false })
      .limit(200);
    rows = fallbackMid.data as Array<Record<string, unknown>> | null;
    err = fallbackMid.error;
  }

  if (err?.code === "42703") {
    const fallback = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .order("diperbarui_di", { ascending: false })
      .limit(200);
    rows = fallback.data as Array<Record<string, unknown>> | null;
    err = fallback.error;
  }

  if (err || !rows) return [];

  return rows.map((item) => ({
    id: String(item.id),
    judul: (item.judul as string | null) ?? null,
    ringkasan: String(item.ringkasan ?? ""),
    visibilitas: item.visibilitas === "publik" ? "publik" : "pribadi",
    pemilik_id: String(item.pemilik_id),
    status: (item.status as StatusTodo) ?? "belum_mulai",
    prioritas: (item.prioritas as PrioritasTodo) ?? "perlu_follow_up",
    pic_id: (item.pic_id as string | null) ?? null,
    pic_ids: parsePicIds(item),
    pic_nama: (item.pic_nama as string | null) ?? null,
    tenggat: (item.tenggat as string | null) ?? null,
    diperbarui_di: String(item.diperbarui_di),
    profil: parseProfil(item.profil),
  }));
}

/**
 * Simpan/update isi dokumen To-Do (autosave editor).
 */
export async function simpanCatatan(
  id: string,
  input: unknown
): Promise<HasilOperasi> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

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

  if (JSON.stringify(data.isiJson).length > MAX_JSON_SIZE) {
    return {
      berhasil: false,
      galat: "Ukuran konten terlalu besar (maksimal 200KB)",
    };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const payloadUpdate: Record<string, unknown> = {
    judul: data.judul,
    isi_json: data.isiJson,
    isi_teks: data.isiTeks,
    ringkasan: data.ringkasan,
    visibilitas: data.visibilitas,
  };
  if (data.status !== undefined) payloadUpdate.status = data.status;
  if (data.prioritas !== undefined) payloadUpdate.prioritas = data.prioritas;
  if (data.picIds !== undefined) {
    payloadUpdate.pic_ids = data.picIds;
    payloadUpdate.pic_id = data.picIds[0] ?? null;
  } else if (data.picId !== undefined) {
    payloadUpdate.pic_id = data.picId;
  }
  if (data.picNama !== undefined) payloadUpdate.pic_nama = data.picNama;
  if (data.tenggat !== undefined) payloadUpdate.tenggat = data.tenggat;

  const updateTable = supabase.from("follow_up") as unknown as {
    update: (v: Record<string, unknown>) => {
      eq: (c: string, val: string) => {
        eq: (c2: string, val2: string) => Promise<{ error: { code?: string } | null }>;
      };
    };
  };

  let { error } = await updateTable
    .update(payloadUpdate)
    .eq("id", id)
    .eq("pemilik_id", userId);

  if (error?.code === "42703" && "pic_ids" in payloadUpdate) {
    const tanpaPicIds = { ...payloadUpdate };
    delete tanpaPicIds.pic_ids;
    const retry = await updateTable
      .update(tanpaPicIds)
      .eq("id", id)
      .eq("pemilik_id", userId);
    error = retry.error;
  }

  if (error?.code === "42703") {
    const fallback = await supabase
      .from("follow_up")
      .update({
        judul: data.judul,
        isi_json: data.isiJson,
        isi_teks: data.isiTeks,
        ringkasan: data.ringkasan,
        visibilitas: data.visibilitas,
      })
      .eq("id", id)
      .eq("pemilik_id", userId);
    error = fallback.error;
  }

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);

  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Perbarui metadata To-Do (status, prioritas, PIC, tenggat) dengan cepat.
 */
export async function simpanMetadataTodo(
  id: string,
  input: unknown
): Promise<HasilOperasi> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const parsed = skemaMetadataTodo.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? GALAT_GENERIK,
    };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) payload.status = parsed.data.status;
  if (parsed.data.prioritas !== undefined)
    payload.prioritas = parsed.data.prioritas;
  if (parsed.data.picIds !== undefined) {
    payload.pic_ids = parsed.data.picIds;
    payload.pic_id = parsed.data.picIds[0] ?? null;
  } else if (parsed.data.picId !== undefined) {
    payload.pic_id = parsed.data.picId;
  }
  if (parsed.data.picNama !== undefined)
    payload.pic_nama = parsed.data.picNama || null;
  if (parsed.data.tenggat !== undefined)
    payload.tenggat = parsed.data.tenggat || null;

  if (Object.keys(payload).length === 0) {
    return { berhasil: true };
  }

  const supabase = await createClient();
  const updateTable = supabase.from("follow_up") as unknown as {
    update: (v: Record<string, unknown>) => {
      eq: (c: string, val: string) => {
        eq: (c2: string, val2: string) => Promise<{ error: { code?: string } | null }>;
      };
    };
  };

  let { error } = await updateTable
    .update(payload)
    .eq("id", id)
    .eq("pemilik_id", userId);

  // Fallback jika kolom pic_ids belum di-push (tetap simpan pic_id & pic_nama!)
  if (error?.code === "42703" && "pic_ids" in payload) {
    const tanpaPicIds = { ...payload };
    delete tanpaPicIds.pic_ids;
    const retry = await updateTable
      .update(tanpaPicIds)
      .eq("id", id)
      .eq("pemilik_id", userId);
    error = retry.error;
  }

  if (error) {
    if (error.code === "42703") {
      return {
        berhasil: false,
        galat:
          "Kolom status/prioritas/PIC/tenggat belum tersedia. Jalankan `supabase db push` terlebih dahulu.",
      };
    }
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);
  return { berhasil: true, pesan: "Perubahan To-Do disimpan." };
}

/**
 * Simpan judul saja (autosave judul).
 */
export async function simpanJudul(
  id: string,
  judul: string | null
): Promise<HasilOperasi> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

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

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("follow_up")
    .update({ judul: hasilJudul.data || null })
    .eq("id", id)
    .eq("pemilik_id", userId)
    .select("id");

  if (error || !data || data.length === 0) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);

  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Ubah visibilitas To-Do (pribadi / publik).
 */
export async function ubahVisibilitas(
  id: string,
  visibilitas: "pribadi" | "publik"
): Promise<HasilOperasi> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  if (!skemaUbahVisibilitas.safeParse({ visibilitas }).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("follow_up")
    .update({ visibilitas })
    .eq("id", id)
    .eq("pemilik_id", userId);

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);
  return { berhasil: true, pesan: "Visibilitas berhasil diubah" };
}

/**
 * Hapus To-Do.
 */
export async function hapusCatatan(id: string): Promise<HasilOperasi> {
  if (!uuidSchema.safeParse(id).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("follow_up")
    .delete()
    .eq("id", id)
    .eq("pemilik_id", userId);

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/follow-up");
  return { berhasil: true, pesan: "To-Do berhasil dihapus" };
}
