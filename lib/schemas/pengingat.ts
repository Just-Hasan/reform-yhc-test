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

// =====================================================
// Schema untuk Pengingat Pekerjaan Harian
// =====================================================

/**
 * Opsi menit sebelum pulang
 */
export const MENIT_SEBELUM_PULANG_OPTIONS = [15, 30, 60, 120] as const;
export type MenitSebelumPulang = (typeof MENIT_SEBELUM_PULANG_OPTIONS)[number];

/**
 * Schema validasi input pengaturan pekerjaan harian
 */
export const skemaPengaturanPekerjaanHarianInput = z.object({
  aktif: z.boolean(),
  menit_sebelum_pulang: z
    .array(z.number().int().min(15).max(240))
    .min(1, "Pilih minimal 1 opsi waktu sebelum pulang"),
});

export type PengaturanPekerjaanHarianInput = z.infer<
  typeof skemaPengaturanPekerjaanHarianInput
>;

/**
 * Interface untuk pengaturan pekerjaan harian dari database
 */
export interface PengaturanPekerjaanHarian {
  id: number;
  aktif: boolean;
  menit_sebelum_pulang: number[];
  diubah_di: string;
  diubah_oleh: string | null;
}

/**
 * Interface hasil klaim dari fungsi SQL
 */
export interface KlaimPekerjaanHarian {
  user_id: string;
  menit_sebelum_pulang: number;
  tanggal: string;
  jumlah_pekerjaan: number;
}
