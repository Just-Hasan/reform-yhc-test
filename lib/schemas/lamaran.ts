/**
 * Schema Zod untuk form lamaran publik.
 */

import { z } from "zod";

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
  cv: z
    .instanceof(File, { message: "CV wajib diunggah" })
    .refine((f) => f.type === "application/pdf", {
      message: "Hanya file PDF yang diizinkan",
    })
    .refine((f) => f.size <= 4 * 1024 * 1024, {
      message: "Ukuran file maksimal 4MB",
    }),
});

export type LamaranInput = z.infer<typeof skemaLamaranInput>;
