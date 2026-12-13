/**
 * Schema untuk kegiatan/event HC (Zod validation)
 */

import { z } from "zod";

// Enum types
export const FREKUENSI_OPTIONS = ["harian", "mingguan", "bulanan", "tahunan"] as const;
export type FrekuensiUlang = (typeof FREKUENSI_OPTIONS)[number];

export const JENIS_OPTIONS = ["offline", "online"] as const;
export type JenisKegiatan = (typeof JENIS_OPTIONS)[number];

// Scope untuk edit/delete kegiatan berulang
export const SCOPE_OPTIONS = ["hanya_ini", "ini_dan_seterusnya", "semua"] as const;
export type ScopeEdit = (typeof SCOPE_OPTIONS)[number];

// Preset pengulangan
export const PRESET_OPTIONS = [
  { label: "Setiap 1 hari", frekuensi: "harian" as const, interval: 1 },
  { label: "Setiap 1 minggu", frekuensi: "mingguan" as const, interval: 1 },
  { label: "Setiap 1 bulan", frekuensi: "bulanan" as const, interval: 1 },
  { label: "Setiap 1 tahun", frekuensi: "tahunan" as const, interval: 1 },
  { label: "Setiap 5 hari", frekuensi: "harian" as const, interval: 5 },
  { label: "Kustom...", frekuensi: null as null, interval: null },
] as const;

export const HARI_MINGGU = [
  { value: "mo", label: "Senin" },
  { value: "tu", label: "Selasa" },
  { value: "we", label: "Rabu" },
  { value: "th", label: "Kamis" },
  { value: "fr", label: "Jumat" },
  { value: "sa", label: "Sabtu" },
  { value: "su", label: "Minggu" },
] as const;

// Schema untuk input form
const baseSchema = z.object({
  nama: z
    .string()
    .min(1, "Nama kegiatan tidak boleh kosong")
    .max(200, "Nama maksimal 200 karakter"),
  deskripsi: z.string().max(1000).nullable().optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  jam_mulai: z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM"),
  jam_selesai: z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM"),
  jenis: z.enum(JENIS_OPTIONS),
  lokasi: z.string().max(200).nullable().optional(),
  link_online: z.string().url("Format link tidak valid").nullable().optional().or(z.literal("")),
});

export const skemaKegiatanInput = baseSchema
  .extend({
    berulang: z.boolean().default(false),
    frekuensi: z.enum(FREKUENSI_OPTIONS).nullable().optional(),
    interval_ulang: z.number().int().min(1).nullable().optional(),
    hari_minggu: z.array(z.string()).nullable().optional(),
    berakhir_pada: z.string().nullable().optional(),
    jumlah_kejadian: z.number().int().min(1).nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.jenis === "offline" && !data.lokasi?.trim()) {
        return false;
      }
      return true;
    },
    {
      message: "Lokasi harus diisi untuk kegiatan offline",
      path: ["lokasi"],
    }
  )
  .refine(
    (data) => {
      if (data.jam_mulai && data.jam_selesai) {
        return data.jam_mulai < data.jam_selesai;
      }
      return true;
    },
    {
      message: "Jam selesai harus setelah jam mulai",
      path: ["jam_selesai"],
    }
  )
  .refine(
    (data) => {
      if (data.berulang) {
        if (!data.frekuensi || !data.interval_ulang) {
          return false;
        }
      }
      return true;
    },
    {
      message: "Frekuensi dan interval harus diisi untuk kegiatan berulang",
      path: ["frekuensi"],
    }
  );

export type KegiatanInput = z.infer<typeof skemaKegiatanInput>;

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Interface untuk data Kegiatan dari database
 */
export interface Kegiatan {
  id: number;
  dibuat_di: string;
  diperbarui_di: string;
  nama: string;
  deskripsi: string | null;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  jenis: JenisKegiatan;
  lokasi: string | null;
  link_online: string | null;
  dibuat_oleh: string | null;
  // Kolom berulang
  berulang: boolean;
  frekuensi: FrekuensiUlang | null;
  interval_ulang: number | null;
  hari_minggu: string[] | null;
  berakhir_pada: string | null;
  jumlah_kejadian: number | null;
  pengecualian: string[];
  induk_id: number | null;
  tanggal_asli: string | null;
}

/**
 * Interface untuk kejadian tunggal (hasil perluasan berulang)
 */
export interface KejadianKegiatan {
  id: number;
  idInduk: number | null;
  judul: string;
  deskripsi: string | null;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  jenis: JenisKegiatan;
  lokasi: string | null;
  linkOnline: string | null;
  isOverride: boolean;
}

/**
 * Interface untuk filter query
 */
export interface FilterKegiatan {
  tanggalMulai: string;
  tanggalAkhir: string;
}

/**
 * Mapping frekuensi ke format RRULE
 */
export const FREKUENSI_RRULE: Record<FrekuensiUlang, string> = {
  harian: "DAILY",
  mingguan: "WEEKLY",
  bulanan: "MONTHLY",
  tahunan: "YEARLY",
};

/**
 * Mapping hari Indonesia ke RRULE
 */
export const HARI_KE_RRULE: Record<string, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

/**
 * Mapping RRULE ke hari Indonesia
 */
export const RRULE_KE_HARI: Record<number, string> = {
  0: "su",
  1: "mo",
  2: "tu",
  3: "we",
  4: "th",
  5: "fr",
  6: "sa",
};
