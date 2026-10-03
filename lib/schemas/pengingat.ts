/**
 * Schema untuk pengaturan pengingat ulang tahun (Zod validation)
 */

import { z } from "zod";

export const ZONA_WAKTU_OPTIONS = [
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
] as const;

export type ZonaWaktu = (typeof ZONA_WAKTU_OPTIONS)[number];

export const skemaPengaturanInput = z.object({
  aktif: z.boolean(),
  hari_sebelum: z
    .array(z.number().int().min(0).max(30))
    .min(1, "Pilih minimal 1 hari"),
  jam_kirim: z.string().regex(/^\d{2}:\d{2}$/, "Format jam harus HH:MM"),
  zona_waktu: z.enum(ZONA_WAKTU_OPTIONS),
});

export type PengaturanInput = z.infer<typeof skemaPengaturanInput>;

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Interface untuk pengaturan dari database
 */
export interface PengaturanPengingat {
  id: number;
  aktif: boolean;
  hari_sebelum: number[];
  jam_kirim: string;
  zona_waktu: ZonaWaktu;
  diubah_di: string;
  diubah_oleh: string | null;
}
