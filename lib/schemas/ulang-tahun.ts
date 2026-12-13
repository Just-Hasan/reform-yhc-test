/**
 * Schema untuk ulang tahun karyawan (Zod validation)
 */

import { z } from "zod";

export const skemaUlangTahunInput = z.object({
  nama_karyawan: z
    .string()
    .min(1, "Nama karyawan tidak boleh kosong")
    .max(200, "Nama maksimal 200 karakter"),
  jabatan: z.string().max(100).nullable().optional(),
  unit: z.string().max(100).nullable().optional(),
  tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
});

export type UlangTahunInput = z.infer<typeof skemaUlangTahunInput>;

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Interface untuk data UlangTahun dari database
 */
export interface UlangTahun {
  id: number;
  dibuat_di: string;
  nama_karyawan: string;
  jabatan: string | null;
  unit: string | null;
  tanggal_lahir: string;
  dibuat_oleh: string | null;
}

/**
 * Interface untuk display ulang tahun (dengan bulan dan hari)
 */
export interface UlangTahunDisplay extends UlangTahun {
  bulan: number;
  hari: number;
  tahun: number;
  akanDirayakan: boolean;
}
