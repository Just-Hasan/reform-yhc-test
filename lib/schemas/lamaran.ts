/**
 * Schema Zod untuk form lamaran publik (CV, Cover Letter ketik/upload, Dokumen Tambahan multi-file).
 */

import { z } from "zod";

export const MAKS_UKURAN_BERKAS_LAMARAN = 4 * 1024 * 1024; // 4 MB
export const MAKS_JUMLAH_DOKUMEN_TAMBAHAN = 5;

export const MIME_DOKUMEN_TAMBAHAN_DIIZINKAN = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const skemaLamaranInput = z.object({
  nama: z
    .string()
    .min(2, "Nama minimal 2 karakter")
    .max(255, "Nama maksimal 255 karakter"),
  email: z
    .string()
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase().trim()),
  telepon: z
    .string()
    .min(8, "Nomor telepon minimal 8 digit")
    .max(20, "Nomor telepon maksimal 20 digit")
    .regex(/^[\d\s\-\+\(\)]+$/, "Format telepon tidak valid"),
  persetujuan: z.literal(true, {
    message: "Anda harus menyetujui pemrosesan data",
  }),
  honeypot: z.string().max(0, "Invalid submission"),
  turnstileToken: z.string().min(1, "Verifikasi gagal"),
  coverLetterTeks: z
    .string()
    .max(4000, "Cover letter maksimal 4.000 karakter")
    .optional()
    .default(""),
  cv: z
    .instanceof(File, { message: "CV wajib diunggah" })
    .refine((f) => f.type === "application/pdf", {
      message: "Hanya file PDF yang diizinkan",
    })
    .refine((f) => f.size <= MAKS_UKURAN_BERKAS_LAMARAN, {
      message: "Ukuran file maksimal 4MB",
    }),
});

export type LamaranInput = z.infer<typeof skemaLamaranInput>;
