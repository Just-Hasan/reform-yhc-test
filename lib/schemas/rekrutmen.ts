/**
 * Schema Zod untuk fitur Rekrutmen / Lowongan
 */

import { z } from "zod";

// =====================================================
// Enums
// =====================================================

export const enumJenisKontrak = z.enum(["full_time", "part_time", "kontrak", "magang"]);
export type JenisKontrak = z.infer<typeof enumJenisKontrak>;

export const enumModelKerja = z.enum(["wfo", "wfh", "hybrid"]);
export type ModelKerja = z.infer<typeof enumModelKerja>;

export const enumTingkatPengalaman = z.enum(["entry", "associate", "mid_senior", "direktur"]);
export type TingkatPengalaman = z.infer<typeof enumTingkatPengalaman>;

export const enumStatusLowongan = z.enum(["draft", "terbit", "ditutup"]);
export type StatusLowongan = z.infer<typeof enumStatusLowongan>;

// =====================================================
// Tipe untuk deskripsi dan persyaratan (plain text)
// =====================================================

export const deskripsiSchema = z.string().max(50000).nullable();
export type Deskripsi = z.infer<typeof deskripsiSchema>;

// =====================================================
// Input Schema untuk buat/update
// =====================================================

/**
 * Object dasar: tanpa default dan tanpa refine, supaya bisa di-`.partial()`.
 * Jangan dipakai langsung untuk validasi; pakai jobPostingInputSchema
 * (buat) atau jobPostingUpdateSchema (ubah).
 */
export const jobPostingBaseSchema = z.object({
  judul: z.string().min(1, "Judul wajib diisi").max(255, "Judul maksimal 255 karakter"),
  unit: z.string().max(100, "Unit maksimal 100 karakter").nullable().optional(),
  jenisKontrak: enumJenisKontrak.nullable().optional(),
  modelKerja: enumModelKerja.nullable().optional(),
  tingkatPengalaman: enumTingkatPengalaman.nullable().optional(),
  lokasi: z.string().max(255, "Lokasi maksimal 255 karakter").nullable().optional(),
  gajiMin: z.number().int().min(0, "Gaji tidak boleh negatif").nullable().optional(),
  gajiMaks: z.number().int().min(0, "Gaji tidak boleh negatif").nullable().optional(),
  tampilkanGaji: z.boolean().optional(),
  deskripsiJson: deskripsiSchema.optional(),
  persyaratanJson: deskripsiSchema.optional(),
  tanggalRequisisiDisetujui: z.string().nullable().optional(), // date format: YYYY-MM-DD
  jumlahPosisi: z.number().int().min(1, "Jumlah posisi minimal 1").optional(),
  berakhirPada: z.string().nullable().optional(), // date format: YYYY-MM-DD
  tahapanAktif: z.array(z.string()).optional(),
});

type DataGaji = { gajiMin?: number | null; gajiMaks?: number | null };

/** Aturan lintas-field untuk gaji, dipakai oleh schema buat dan ubah */
const cekGaji = (data: DataGaji, ctx: z.RefinementCtx) => {
  // Jika gajiMaks terisi, gajiMin juga harus terisi
  if (data.gajiMaks != null && data.gajiMin === null) {
    ctx.addIssue({
      code: "custom",
      path: ["gajiMin"],
      message: "Gaji minimum wajib diisi jika gaji maksimum terisi",
    });
  }

  // gajiMaks harus >= gajiMin
  if (data.gajiMin != null && data.gajiMaks != null && data.gajiMaks < data.gajiMin) {
    ctx.addIssue({
      code: "custom",
      path: ["gajiMaks"],
      message: "Gaji maksimum harus lebih besar atau sama dengan gaji minimum",
    });
  }
};

/** Schema untuk membuat lowongan (default dipasang di sini) */
export const jobPostingInputSchema = jobPostingBaseSchema
  .extend({
    tampilkanGaji: z.boolean().default(false),
    jumlahPosisi: z.number().int().min(1, "Jumlah posisi minimal 1").default(1),
  })
  .superRefine(cekGaji);

export type JobPostingInput = z.infer<typeof jobPostingInputSchema>;

/** Schema untuk mengubah lowongan (semua field opsional, tanpa default) */
export const jobPostingUpdateSchema = jobPostingBaseSchema
  .partial()
  .superRefine(cekGaji);

export type JobPostingUpdateInput = z.infer<typeof jobPostingUpdateSchema>;

// =====================================================
// Schema untuk terbit (validasi lengkap)
// =====================================================

export const jobPostingPublishSchema = z.object({
  judul: z.string().min(1, "Judul wajib diisi").max(255),
  unit: z.string().max(100).nullable().optional(),
  jenisKontrak: enumJenisKontrak,
  modelKerja: enumModelKerja,
  tingkatPengalaman: enumTingkatPengalaman,
  lokasi: z.string().min(1, "Lokasi wajib diisi").max(255),
  gajiMin: z.number().int().min(0).nullable().optional(),
  gajiMaks: z.number().int().min(0).nullable().optional(),
  tampilkanGaji: z.boolean().default(false),
  deskripsiJson: deskripsiSchema,
  persyaratanJson: deskripsiSchema,
  tanggalRequisisiDisetujui: z.string().min(1, "Tanggal requisisi wajib diisi"),
  jumlahPosisi: z.number().int().min(1).default(1),
  berakhirPada: z.string().nullable().optional(),
  tahapanAktif: z.array(z.string()).optional(),
});

export type JobPostingPublish = z.infer<typeof jobPostingPublishSchema>;

// =====================================================
// Filter Schema untuk daftar
// =====================================================

export const jobPostingFilterSchema = z.object({
  status: enumStatusLowongan.optional(),
  jenisKontrak: enumJenisKontrak.optional(),
  modelKerja: enumModelKerja.optional(),
  pencarian: z.string().optional(),
  halaman: z.number().int().positive().default(1),
  ukuran: z.number().int().positive().max(100).default(20),
  urut: z.enum(["terbaru", "terlama", "judul_asc", "judul_desc"]).default("terbaru"),
});

export type JobPostingFilter = z.infer<typeof jobPostingFilterSchema>;

// =====================================================
// ID Schema
// =====================================================

export const idLowonganSchema = z.number().int().positive("ID lowongan tidak valid");

// =====================================================
// Unit Suggestions
// =====================================================

export const unitSuggestionSchema = z.object({
  unit: z.string(),
});

export type UnitSuggestion = z.infer<typeof unitSuggestionSchema>;