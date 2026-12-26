"use server";

/**
 * Server Actions untuk fitur To-Do List & Schedule ala Notion.
 * - CRUD inline cepat tanpa halaman dokumen berat
 * - Otomatis sinkron ke Kalender Kegiatan (`public.kegiatan` via `follow_up_id`)
 * - Perhitungan `remind_at` zona WITA (+08:00) untuk pengingat Web Push ke PIC
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClientAdmin } from "@/lib/supabase/admin";
import { ambilUserIdTerverifikasi, createClient } from "@/lib/supabase/server";
import {
  hitungJamSelesai,
  hitungRemindAtWita,
  OPSI_REMINDER_TODO,
  type OpsiReminderTodo,
} from "@/lib/follow-up/reminder";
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
    return row.pic_ids.filter(
      (x): x is string => typeof x === "string" && x.length > 0
    );
  }
  if (typeof row.pic_id === "string" && row.pic_id.length > 0) {
    return [row.pic_id];
  }
  return [];
}

function parseOpsiReminder(v: unknown): OpsiReminderTodo {
  if (
    typeof v === "string" &&
    (OPSI_REMINDER_TODO as readonly string[]).includes(v)
  ) {
    return v as OpsiReminderTodo;
  }
  return "none";
}

function mapRowKeRingkas(item: Record<string, unknown>): TodoItemRingkas {
  return {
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
    tanggal_mulai: (item.tanggal_mulai as string | null) ?? null,
    tanggal_akhir: (item.tanggal_akhir as string | null) ?? null,
    sertakan_waktu: Boolean(item.sertakan_waktu),
    waktu_mulai: (item.waktu_mulai as string | null) ?? null,
    opsi_reminder: parseOpsiReminder(item.opsi_reminder),
    remind_at: (item.remind_at as string | null) ?? null,
    reminder_terkirim_pada:
      (item.reminder_terkirim_pada as string | null) ?? null,
    diperbarui_di: String(item.diperbarui_di),
    profil: parseProfil(item.profil),
  };
}

/**
 * Sinkronkan 1:1 item To-Do bertanggal ke tabel `public.kegiatan` (Kalender Kegiatan).
 * Memakai service_role agar semua staf (bukan hanya HCM/Super Admin) bisa masuk kalender,
 * dan jika tanggal dihapus maka baris kalender otomatis ikut dibersihkan.
 */
async function sinkronTodoKeKalender(todo: {
  id: string;
  judul: string | null;
  ringkasan?: string | null;
  pemilik_id: string;
  status: string;
  prioritas: string;
  pic_nama: string | null;
  tanggal_mulai: string | null;
  tanggal_akhir: string | null;
  tenggat: string | null;
  sertakan_waktu: boolean;
  waktu_mulai: string | null;
}): Promise<void> {
  try {
    const admin = createClientAdmin();
    const tanggalKalender = todo.tanggal_mulai || todo.tenggat || null;

    if (!tanggalKalender) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin as any)
        .from("kegiatan")
        .delete()
        .eq("follow_up_id", todo.id);
      return;
    }

    const { jamMulai, jamSelesai } = hitungJamSelesai(
      todo.sertakan_waktu ? todo.waktu_mulai : "09:00"
    );

    const bagianDeskripsi: string[] = [];
    if (todo.pic_nama) bagianDeskripsi.push(`PIC: ${todo.pic_nama}`);
    if (todo.tenggat && todo.tenggat !== tanggalKalender) {
      bagianDeskripsi.push(`Tenggat: ${todo.tenggat}`);
    }
    if (todo.tanggal_akhir && todo.tanggal_akhir > tanggalKalender) {
      bagianDeskripsi.push(`Sampai: ${todo.tanggal_akhir}`);
    }
    if (todo.ringkasan?.trim()) {
      bagianDeskripsi.push(todo.ringkasan.trim());
    }

    const namaKegiatan = `[To-Do] ${(todo.judul?.trim() || "Tugas Tanpa Judul").slice(0, 180)}`;

    // Cek apakah sudah ada baris kegiatan untuk follow_up_id ini
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existing, error: cekErr } = await (admin as any)
      .from("kegiatan")
      .select("id")
      .eq("follow_up_id", todo.id)
      .maybeSingle();

    if (cekErr?.code === "42703") {
      // Kolom follow_up_id belum dimigrasi — skip diam-diam
      return;
    }

    const payload = {
      nama: namaKegiatan,
      deskripsi: bagianDeskripsi.join(" • ").slice(0, 950) || null,
      tanggal: tanggalKalender,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      jenis: "online" as const,
      lokasi: null,
      link_online: null,
      berulang: false,
      dibuat_oleh: todo.pemilik_id,
      follow_up_id: todo.id,
    };

    if (existing?.id) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin as any)
        .from("kegiatan")
        .update(payload)
        .eq("id", existing.id);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin as any).from("kegiatan").insert(payload);
    }
  } catch (err) {
    console.warn("Sinkron To-Do ke Kalender Kegiatan gagal:", err);
  }
}

/**
 * Ambil daftar user ID yang sudah mengaktifkan Web Push (`push_subscriptions`)
 * agar UI To-Do bisa menandai apakah PIC akan menerima notifikasi Web Push.
 */
export async function ambilUserIdsWebPushAktif(): Promise<string[]> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) return [];

  try {
    const admin = createClientAdmin();
    const { data, error } = await admin
      .from("push_subscriptions")
      .select("user_id");
    if (error || !data) return [];
    return Array.from(
      new Set(
        data
          .map((r) => r.user_id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      )
    );
  } catch {
    return [];
  }
}

/**
 * Buat To-Do / Schedule baru secara instan langsung dari tabel Notion
 * dan otomatis sinkronkan ke Kalender Kegiatan bila memiliki tanggal.
 */
export async function buatTodoCepat(opsi?: {
  judul?: string;
  ringkasan?: string;
  visibilitas?: "pribadi" | "publik";
  status?: StatusTodo;
  prioritas?: PrioritasTodo;
  picIds?: string[];
  picNama?: string | null;
  tenggat?: string | null;
  tanggalMulai?: string | null;
  tanggalAkhir?: string | null;
  sertakanWaktu?: boolean;
  waktuMulai?: string | null;
  opsiReminder?: OpsiReminderTodo;
}): Promise<HasilOperasi<TodoItemRingkas>> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const picIdsBersih = Array.isArray(opsi?.picIds)
    ? Array.from(new Set(opsi.picIds.filter(Boolean)))
    : [];
  const opsiReminder = opsi?.opsiReminder ?? "none";
  const remindAt = hitungRemindAtWita({
    tanggalMulai: opsi?.tanggalMulai ?? null,
    tenggat: opsi?.tenggat ?? null,
    sertakanWaktu: opsi?.sertakanWaktu ?? false,
    waktuMulai: opsi?.waktuMulai ?? null,
    opsiReminder,
  });

  const teksCatatan = opsi?.ringkasan?.trim() ?? "";

  const payloadLengkap: Record<string, unknown> = {
    pemilik_id: userId,
    judul: opsi?.judul?.trim() || null,
    isi_json: { type: "doc", content: [] },
    isi_teks: teksCatatan,
    ringkasan: teksCatatan.slice(0, 200),
    visibilitas: opsi?.visibilitas === "publik" ? "publik" : "pribadi",
    status: opsi?.status ?? "belum_mulai",
    prioritas: opsi?.prioritas ?? "perlu_follow_up",
    pic_id: picIdsBersih[0] ?? null,
    pic_ids: picIdsBersih,
    pic_nama: opsi?.picNama?.trim() || null,
    tenggat: opsi?.tenggat || null,
    tanggal_mulai: opsi?.tanggalMulai || null,
    tanggal_akhir: opsi?.tanggalAkhir || null,
    sertakan_waktu: Boolean(opsi?.sertakanWaktu),
    waktu_mulai: opsi?.sertakanWaktu ? opsi?.waktuMulai || "09:00" : null,
    opsi_reminder: opsiReminder,
    remind_at: remindAt,
    reminder_terkirim_pada: null,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from("follow_up") as any;
  let res = await table
    .insert(payloadLengkap)
    .select(
      `
      id, judul, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      tanggal_mulai, tanggal_akhir, sertakan_waktu, waktu_mulai,
      opsi_reminder, remind_at, reminder_terkirim_pada,
      diperbarui_di, profil:pemilik_id(nama)
    `
    )
    .single();

  // Fallback jika migrasi Notion belum di-push
  if (res.error?.code === "42703") {
    const payloadLama = {
      pemilik_id: userId,
      judul: opsi?.judul?.trim() || null,
      isi_json: { type: "doc", content: [] },
      isi_teks: teksCatatan,
      ringkasan: teksCatatan.slice(0, 200),
      visibilitas: opsi?.visibilitas === "publik" ? "publik" : "pribadi",
      status: opsi?.status ?? "belum_mulai",
      prioritas: opsi?.prioritas ?? "perlu_follow_up",
      pic_id: picIdsBersih[0] ?? null,
      pic_nama: opsi?.picNama?.trim() || null,
      tenggat: opsi?.tenggat || opsi?.tanggalMulai || null,
    };
    res = await table
      .insert(payloadLama)
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_nama, tenggat,
        diperbarui_di, profil:pemilik_id(nama)
      `
      )
      .single();
  }

  if (res.error || !res.data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const item = mapRowKeRingkas(res.data as Record<string, unknown>);
  await sinkronTodoKeKalender(item);

  revalidatePath("/follow-up");
  revalidatePath("/kegiatan");
  return { berhasil: true, data: item };
}

/**
 * Alias kompatibilitas untuk buatCatatan.
 */
export async function buatCatatan(opsi?: {
  judul?: string;
  status?: StatusTodo;
  prioritas?: PrioritasTodo;
  picId?: string | null;
  picNama?: string | null;
  tenggat?: string | null;
}): Promise<HasilOperasi<{ id: string }>> {
  const hasil = await buatTodoCepat({
    judul: opsi?.judul,
    status: opsi?.status,
    prioritas: opsi?.prioritas,
    picIds: opsi?.picId ? [opsi.picId] : [],
    picNama: opsi?.picNama,
    tenggat: opsi?.tenggat,
  });
  if (!hasil.berhasil || !hasil.data) {
    return {
      berhasil: false,
      galat: hasil.berhasil ? GALAT_GENERIK : hasil.galat,
    };
  }
  return { berhasil: true, data: { id: hasil.data.id } };
}

/**
 * Ambil satu To-Do lengkap untuk halaman detail/catatan.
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from("follow_up") as any;

  let res = await table
    .select(
      `
      id, judul, isi_json, isi_teks, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      tanggal_mulai, tanggal_akhir, sertakan_waktu, waktu_mulai,
      opsi_reminder, remind_at, reminder_terkirim_pada,
      dibuat_di, diperbarui_di,
      profil:pemilik_id(nama)
    `
    )
    .eq("id", id)
    .single();

  if (res.error?.code === "42703") {
    res = await table
      .select(
        `
        id, judul, isi_json, isi_teks, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
        dibuat_di, diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .eq("id", id)
      .single();
  }

  if (res.error?.code === "42703") {
    res = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, isi_json, isi_teks, ringkasan, visibilitas, pemilik_id,
        dibuat_di, diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .eq("id", id)
      .single();
  }

  if (res.error || !res.data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const row = res.data as Record<string, unknown>;
  const ringkas = mapRowKeRingkas(row);

  return {
    berhasil: true,
    data: {
      ...ringkas,
      isi_json: row.isi_json,
      isi_teks: typeof row.isi_teks === "string" ? row.isi_teks : ringkas.ringkasan,
      dibuat_di: String(row.dibuat_di),
    },
  };
}

/**
 * Ambil seluruh To-Do yang dapat diakses pengguna (punya sendiri + publik) dalam 1 query cepat.
 */
export async function ambilSemuaCatatanAkses(): Promise<TodoItemRingkas[]> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) return [];

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from("follow_up") as any;

  let res = await table
    .select(
      `
      id, judul, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      tanggal_mulai, tanggal_akhir, sertakan_waktu, waktu_mulai,
      opsi_reminder, remind_at, reminder_terkirim_pada,
      diperbarui_di,
      profil:pemilik_id(nama)
    `
    )
    .order("diperbarui_di", { ascending: false })
    .limit(250);

  if (res.error?.code === "42703") {
    res = await table
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
        diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .order("diperbarui_di", { ascending: false })
      .limit(250);
  }

  if (res.error?.code === "42703") {
    res = await supabase
      .from("follow_up")
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        diperbarui_di,
        profil:pemilik_id(nama)
      `
      )
      .order("diperbarui_di", { ascending: false })
      .limit(250);
  }

  if (res.error || !Array.isArray(res.data)) return [];
  return (res.data as Array<Record<string, unknown>>).map(mapRowKeRingkas);
}

/**
 * Perbarui metadata, jadwal, reminder, atau catatan To-Do secara inline
 * lalu sinkronkan otomatis ke Kalender Kegiatan.
 */
export async function simpanMetadataTodo(
  id: string,
  input: unknown
): Promise<HasilOperasi<TodoItemRingkas>> {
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

  const d = parsed.data;
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from("follow_up") as any;

  // Ambil state eksisting untuk menghitung `remind_at` & sinkronisasi kalender yang akurat
  let lamaRes = await table
    .select(
      `
      id, judul, ringkasan, visibilitas, pemilik_id,
      status, prioritas, pic_id, pic_ids, pic_nama, tenggat,
      tanggal_mulai, tanggal_akhir, sertakan_waktu, waktu_mulai,
      opsi_reminder, remind_at, reminder_terkirim_pada, diperbarui_di
    `
    )
    .eq("id", id)
    .eq("pemilik_id", userId)
    .maybeSingle();

  if (lamaRes.error?.code === "42703") {
    lamaRes = await table
      .select(
        `
        id, judul, ringkasan, visibilitas, pemilik_id,
        status, prioritas, pic_id, pic_nama, tenggat, diperbarui_di
      `
      )
      .eq("id", id)
      .eq("pemilik_id", userId)
      .maybeSingle();
  }

  if (lamaRes.error || !lamaRes.data) {
    return { berhasil: false, galat: "To-Do tidak ditemukan atau bukan milik Anda." };
  }

  const lama = mapRowKeRingkas(lamaRes.data as Record<string, unknown>);

  const tanggalMulaiBaru =
    d.tanggalMulai !== undefined ? d.tanggalMulai : lama.tanggal_mulai;
  const tanggalAkhirBaru =
    d.tanggalAkhir !== undefined ? d.tanggalAkhir : lama.tanggal_akhir;
  const tenggatBaru = d.tenggat !== undefined ? d.tenggat : lama.tenggat;
  const sertakanWaktuBaru =
    d.sertakanWaktu !== undefined ? d.sertakanWaktu : lama.sertakan_waktu;
  const waktuMulaiBaru =
    d.waktuMulai !== undefined ? d.waktuMulai : lama.waktu_mulai;
  const opsiReminderBaru =
    d.opsiReminder !== undefined ? d.opsiReminder : lama.opsi_reminder;

  const jadwalBerubah =
    d.tanggalMulai !== undefined ||
    d.tanggalAkhir !== undefined ||
    d.tenggat !== undefined ||
    d.sertakanWaktu !== undefined ||
    d.waktuMulai !== undefined ||
    d.opsiReminder !== undefined;

  const remindAtBaru = jadwalBerubah
    ? hitungRemindAtWita({
        tanggalMulai: tanggalMulaiBaru,
        tenggat: tenggatBaru,
        sertakanWaktu: sertakanWaktuBaru,
        waktuMulai: waktuMulaiBaru,
        opsiReminder: opsiReminderBaru,
      })
    : lama.remind_at;

  const payload: Record<string, unknown> = {};
  if (d.judul !== undefined) payload.judul = d.judul || null;
  if (d.ringkasan !== undefined) {
    payload.isi_teks = d.ringkasan;
    payload.ringkasan = d.ringkasan.slice(0, 200);
  }
  if (d.visibilitas !== undefined) payload.visibilitas = d.visibilitas;
  if (d.status !== undefined) payload.status = d.status;
  if (d.prioritas !== undefined) payload.prioritas = d.prioritas;
  if (d.picIds !== undefined) {
    payload.pic_ids = d.picIds;
    payload.pic_id = d.picIds[0] ?? null;
  } else if (d.picId !== undefined) {
    payload.pic_id = d.picId;
  }
  if (d.picNama !== undefined) payload.pic_nama = d.picNama || null;
  if (d.tenggat !== undefined) payload.tenggat = d.tenggat || null;
  if (d.tanggalMulai !== undefined)
    payload.tanggal_mulai = d.tanggalMulai || null;
  if (d.tanggalAkhir !== undefined)
    payload.tanggal_akhir = d.tanggalAkhir || null;
  if (d.sertakanWaktu !== undefined) payload.sertakan_waktu = d.sertakanWaktu;
  if (d.waktuMulai !== undefined) payload.waktu_mulai = d.waktuMulai || null;
  if (d.opsiReminder !== undefined) payload.opsi_reminder = d.opsiReminder;
  if (jadwalBerubah) {
    payload.remind_at = remindAtBaru;
    payload.reminder_terkirim_pada = null;
  }

  if (Object.keys(payload).length === 0) {
    return { berhasil: true, data: lama };
  }

  let { error } = await table
    .update(payload)
    .eq("id", id)
    .eq("pemilik_id", userId);

  // Fallback jika kolom baru belum di-push
  if (error?.code === "42703") {
    const payloadAman = { ...payload };
    delete payloadAman.tanggal_mulai;
    delete payloadAman.tanggal_akhir;
    delete payloadAman.sertakan_waktu;
    delete payloadAman.waktu_mulai;
    delete payloadAman.opsi_reminder;
    delete payloadAman.remind_at;
    delete payloadAman.reminder_terkirim_pada;

    const retry = await table
      .update(payloadAman)
      .eq("id", id)
      .eq("pemilik_id", userId);
    error = retry.error;

    if (error?.code === "42703" && "pic_ids" in payloadAman) {
      delete payloadAman.pic_ids;
      const retry2 = await table
        .update(payloadAman)
        .eq("id", id)
        .eq("pemilik_id", userId);
      error = retry2.error;
    }
  }

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const terbaru: TodoItemRingkas = {
    ...lama,
    judul: d.judul !== undefined ? d.judul || null : lama.judul,
    ringkasan:
      d.ringkasan !== undefined ? d.ringkasan.slice(0, 200) : lama.ringkasan,
    visibilitas: d.visibilitas ?? lama.visibilitas,
    status: d.status ?? lama.status,
    prioritas: d.prioritas ?? lama.prioritas,
    pic_ids: d.picIds ?? lama.pic_ids,
    pic_id:
      d.picIds !== undefined
        ? (d.picIds[0] ?? null)
        : d.picId !== undefined
          ? d.picId
          : lama.pic_id,
    pic_nama: d.picNama !== undefined ? d.picNama || null : lama.pic_nama,
    tenggat: tenggatBaru,
    tanggal_mulai: tanggalMulaiBaru,
    tanggal_akhir: tanggalAkhirBaru,
    sertakan_waktu: sertakanWaktuBaru,
    waktu_mulai: waktuMulaiBaru,
    opsi_reminder: opsiReminderBaru,
    remind_at: remindAtBaru,
    reminder_terkirim_pada: jadwalBerubah
      ? null
      : lama.reminder_terkirim_pada,
    diperbarui_di: new Date().toISOString(),
  };

  await sinkronTodoKeKalender(terbaru);

  revalidatePath("/follow-up");
  revalidatePath(`/follow-up/${id}`);
  revalidatePath("/kegiatan");

  return { berhasil: true, data: terbaru, pesan: "Perubahan To-Do disimpan." };
}

/**
 * Simpan catatan detail (kompatibel dengan halaman detail `/follow-up/[id]`).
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

  const res = await simpanMetadataTodo(id, {
    judul: data.judul,
    ringkasan: data.isiTeks || data.ringkasan,
    visibilitas: data.visibilitas,
    status: data.status,
    prioritas: data.prioritas,
    picId: data.picId,
    picIds: data.picIds,
    picNama: data.picNama,
    tenggat: data.tenggat,
    tanggalMulai: data.tanggalMulai,
    tanggalAkhir: data.tanggalAkhir,
    sertakanWaktu: data.sertakanWaktu,
    waktuMulai: data.waktuMulai,
    opsiReminder: data.opsiReminder,
  });

  if (!res.berhasil) return res;
  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Simpan judul saja.
 */
export async function simpanJudul(
  id: string,
  judul: string | null
): Promise<HasilOperasi> {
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

  const res = await simpanMetadataTodo(id, { judul: hasilJudul.data });
  if (!res.berhasil) return res;
  return { berhasil: true, pesan: "Tersimpan" };
}

/**
 * Ubah visibilitas To-Do (pribadi / publik).
 */
export async function ubahVisibilitas(
  id: string,
  visibilitas: "pribadi" | "publik"
): Promise<HasilOperasi> {
  if (!skemaUbahVisibilitas.safeParse({ visibilitas }).success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }
  const res = await simpanMetadataTodo(id, { visibilitas });
  if (!res.berhasil) return res;
  return { berhasil: true, pesan: "Visibilitas berhasil diubah" };
}

/**
 * Hapus To-Do (otomatis menghapus entri terkait di Kalender Kegiatan).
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

  // Pastikan baris di kegiatan ikut bersih bila FK cascade belum terpasang
  try {
    const admin = createClientAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin as any).from("kegiatan").delete().eq("follow_up_id", id);
  } catch {
    // Abaikan jika kolom belum ada
  }

  revalidatePath("/follow-up");
  revalidatePath("/kegiatan");
  return { berhasil: true, pesan: "To-Do berhasil dihapus" };
}

/**
 * Hapus banyak To-Do milik pengguna sekaligus (otomatis membersihkan entri terkait di Kalender Kegiatan).
 */
export async function hapusBanyakCatatan(
  ids: string[]
): Promise<HasilOperasi<{ jumlah: number }>> {
  const validIds = Array.from(
    new Set(ids.filter((id) => uuidSchema.safeParse(id).success))
  );

  if (validIds.length === 0 || validIds.length > 100) {
    return {
      berhasil: false,
      galat: "Pilih antara 1 hingga 100 tugas untuk dihapus.",
    };
  }

  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();
  const { data: terhapus, error } = await supabase
    .from("follow_up")
    .delete()
    .in("id", validIds)
    .eq("pemilik_id", userId)
    .select("id");

  if (error) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const idsTerhapus = (terhapus ?? []).map((r) => r.id);

  if (idsTerhapus.length > 0) {
    try {
      const admin = createClientAdmin();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin as any)
        .from("kegiatan")
        .delete()
        .in("follow_up_id", idsTerhapus);
    } catch {
      // Abaikan jika kolom belum ada
    }
  }

  revalidatePath("/follow-up");
  revalidatePath("/kegiatan");
  return {
    berhasil: true,
    data: { jumlah: idsTerhapus.length },
    pesan: `${idsTerhapus.length} tugas berhasil dihapus.`,
  };
}
