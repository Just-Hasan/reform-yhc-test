/**
 * Tipe dan skema Zod untuk pengulangan pekerjaan
 */

import { z } from "zod";

/**
 * Frekuensi pengulangan yang didukung
 */
export const FREKUENSI_OPTIONS = ["harian", "mingguan", "bulanan", "tahunan"] as const;
export type Frekuensi = (typeof FREKUENSI_OPTIONS)[number];

/**
 * Kode hari dalam seminggu (format rrule)
 */
export const HARI_MINGGU = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const;
export type HariMinggu = (typeof HARI_MINGGU)[number];

/**
 * Schema Zod untuk validasi aturan seri
 */
export const aturanSeriSchema = z
  .object({
    frekuensi: z.enum(FREKUENSI_OPTIONS, {
      error: "Frekuensi harus harian, mingguan, bulanan, atau tahunan",
    }),
    interval_ulang: z
      .number()
      .int()
      .min(1, "Interval minimal 1"),
    hari_minggu: z
      .array(z.enum(HARI_MINGGU))
      .optional(),
    berakhir_pada: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
      .optional(),
    jumlah_kejadian: z
      .number()
      .int()
      .positive("Jumlah kejadian harus positif")
      .optional(),
  })
  .refine(
    (data) => {
      // Jika frekuensi mingguan, hari_minggu WAJIB ada
      if (data.frekuensi === "mingguan") {
        return !!data.hari_minggu && data.hari_minggu.length > 0;
      }
      return true;
    },
    {
      message: "Frekuensi mingguan wajib memiliki hari_minggu",
      path: ["hari_minggu"],
    }
  )
  .refine(
    (data) => {
      // berakhir_pada dan jumlah_kejadian tidak boleh terisi bersamaan
      return !(data.berakhir_pada && data.jumlah_kejadian);
    },
    {
      message: "berakhir_pada dan jumlah_kejadian tidak boleh terisi bersamaan",
      path: ["berakhir_pada"],
    }
  );

export type AturanSeri = z.infer<typeof aturanSeriSchema>;

/**
 * Template tahap untuk disimpan di database
 */
export interface TemplateTahap {
  nama: string;
  urutan: number;
  selisih_mulai: number | null; // hari dari tanggal kejadian
  selisih_tanggal: number | null; // hari dari tanggal kejadian
}

/**
 * Template seri untuk disimpan di database
 */
export interface TemplateSeri {
  jenis: string;
  nama: string;
  keterangan: string | null;
  privat: boolean;
  pembuat_id: string;
  penanggung_jawab_id: string;
  pihak_kolaborator: string | null;
  lingkup: string | null;
  selisih_hari_selesai: number | null;
}

/**
 * Data seri lengkap
 */
export interface SeriData extends TemplateSeri {
  id: number;
  frekuensi: Frekuensi;
  interval_ulang: number;
  hari_minggu: HariMinggu[] | null;
  berakhir_pada: string | null;
  jumlah_kejadian: number | null;
  tanggal_mulai_seri: string;
  tanggal_berikutnya: string | null;
  aktif: boolean;
  template_tahap: TemplateTahap[];
}

/**
 * Hasil hitung kejadian
 */
export interface HasilHitung {
  tanggal: string;
  isValid: boolean;
  reachedEnd: boolean;
}

/**
 * Mapping nama hari Indonesia
 */
export const HARI_NAMA: Record<HariMinggu, string> = {
  mo: "Senin",
  tu: "Selasa",
  we: "Rabu",
  th: "Kamis",
  fr: "Jumat",
  sa: "Sabtu",
  su: "Minggu",
};

/**
 * Mapping nama hari untuk rrule
 */
export const HARI_RRULE: Record<HariMinggu, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};