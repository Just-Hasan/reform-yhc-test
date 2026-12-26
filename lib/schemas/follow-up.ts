/**
 * Schema Zod & konstanta domain untuk fitur To-Do List & Schedule ala Notion.
 */

import { z } from "zod";
import {
  OPSI_REMINDER_TODO,
  type OpsiReminderTodo,
} from "@/lib/follow-up/reminder";

export const uuidSchema = z.string().uuid();

export const STATUS_TODO = [
  "belum_mulai",
  "sedang_berjalan",
  "selesai",
] as const;
export type StatusTodo = (typeof STATUS_TODO)[number];

export const PRIORITAS_TODO = [
  "high",
  "medium",
  "low",
  "perlu_follow_up",
] as const;
export type PrioritasTodo = (typeof PRIORITAS_TODO)[number];

export const LABEL_STATUS_TODO: Record<StatusTodo, string> = {
  belum_mulai: "Belum Mulai",
  sedang_berjalan: "Sedang Berjalan",
  selesai: "Selesai",
};

export const LABEL_PRIORITAS_TODO: Record<PrioritasTodo, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  perlu_follow_up: "Perlu Follow Up",
};

const tanggalIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

const waktuHhMmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Format waktu harus HH:MM");

export const kontenTiptapSchema = z.object({
  type: z.literal("doc"),
  content: z.array(z.any()).default([]),
});

export const skemaMetadataTodo = z.object({
  judul: z.string().trim().max(255).nullable().optional(),
  ringkasan: z.string().max(1000).optional(),
  visibilitas: z.enum(["pribadi", "publik"]).optional(),
  status: z.enum(STATUS_TODO).optional(),
  prioritas: z.enum(PRIORITAS_TODO).optional(),
  picId: z.string().uuid().nullable().optional(),
  picIds: z.array(z.string().uuid()).max(20).optional(),
  picNama: z.string().trim().max(500).nullable().optional(),
  tenggat: tanggalIsoSchema.nullable().optional(),
  tanggalMulai: tanggalIsoSchema.nullable().optional(),
  tanggalAkhir: tanggalIsoSchema.nullable().optional(),
  sertakanWaktu: z.boolean().optional(),
  waktuMulai: waktuHhMmSchema.nullable().optional(),
  opsiReminder: z.enum(OPSI_REMINDER_TODO).optional(),
});

export const skemaSimpanFollowUp = z.object({
  judul: z.string().max(255).nullable().optional(),
  isiJson: kontenTiptapSchema,
  isiTeks: z.string(),
  ringkasan: z.string().max(200),
  visibilitas: z.enum(["pribadi", "publik"]),
  status: z.enum(STATUS_TODO).optional(),
  prioritas: z.enum(PRIORITAS_TODO).optional(),
  picId: z.string().uuid().nullable().optional(),
  picIds: z.array(z.string().uuid()).max(20).optional(),
  picNama: z.string().trim().max(500).nullable().optional(),
  tenggat: tanggalIsoSchema.nullable().optional(),
  tanggalMulai: tanggalIsoSchema.nullable().optional(),
  tanggalAkhir: tanggalIsoSchema.nullable().optional(),
  sertakanWaktu: z.boolean().optional(),
  waktuMulai: waktuHhMmSchema.nullable().optional(),
  opsiReminder: z.enum(OPSI_REMINDER_TODO).optional(),
});

export const skemaUbahVisibilitas = z.object({
  visibilitas: z.enum(["pribadi", "publik"]),
});

export type SimpanFollowUpInput = z.infer<typeof skemaSimpanFollowUp>;
export type UbahVisibilitasInput = z.infer<typeof skemaUbahVisibilitas>;
export type MetadataTodoInput = z.infer<typeof skemaMetadataTodo>;

export const enumFilterFollowUp = z.enum(["punya_saya", "publik", "semua"]);
export type FilterFollowUp = z.infer<typeof enumFilterFollowUp>;

export const skemaFilterFollowUp = z.object({
  filter: enumFilterFollowUp.optional().default("punya_saya"),
  pencarian: z.string().optional(),
  halaman: z.number().int().positive().optional().default(1),
  ukuran: z.number().int().positive().max(200).optional().default(24),
});

export type FilterDaftarFollowUp = z.infer<typeof skemaFilterFollowUp>;

export const enumTampilanFollowUp = z.enum(["grid", "tabel"]);
export type TampilanFollowUp = z.infer<typeof enumTampilanFollowUp>;

export interface TodoItemRingkas {
  id: string;
  judul: string | null;
  ringkasan: string;
  visibilitas: "pribadi" | "publik";
  pemilik_id: string;
  diperbarui_di: string;
  status: StatusTodo;
  prioritas: PrioritasTodo;
  pic_id: string | null;
  pic_ids: string[];
  pic_nama: string | null;
  tenggat: string | null;
  tanggal_mulai: string | null;
  tanggal_akhir: string | null;
  sertakan_waktu: boolean;
  waktu_mulai: string | null;
  opsi_reminder: OpsiReminderTodo;
  remind_at: string | null;
  reminder_terkirim_pada: string | null;
  profil?: { nama: string };
}

export interface TodoItemDetail extends TodoItemRingkas {
  isi_json: unknown;
  isi_teks?: string;
  dibuat_di: string;
}

/**
 * Cek apakah To-Do sudah terlewat (tenggat < hari ini WITA dan belum selesai).
 */
export function apakahTodoTerlewat(
  tenggat: string | null | undefined,
  status: string,
  hariIniWita: string
): boolean {
  if (!tenggat || status === "selesai") return false;
  return tenggat < hariIniWita;
}

/**
 * Memecah string `pic_nama` (dipisahkan koma) menjadi daftar nama PIC unik yang rapi.
 */
export function pecahNamaPic(picNama: string | null | undefined): string[] {
  if (!picNama) return [];
  const hasil: string[] = [];
  const dilihat = new Set<string>();
  for (const bagian of picNama.split(",")) {
    const bersih = bagian.trim();
    if (!bersih) continue;
    const kunci = bersih.toLowerCase();
    if (dilihat.has(kunci)) continue;
    dilihat.add(kunci);
    hasil.push(bersih);
  }
  return hasil;
}
