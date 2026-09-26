/**
 * Schema untuk kategori (Zod validation)
 * Dipisah dari server actions agar bisa di-import di client components
 */

import { z } from "zod";

export const skemaKategoriInput = z.object({
  nama: z.string().min(1, "Nama kategori tidak boleh kosong").max(100),
  deskripsi: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Format warna harus hex").default("#6366f1"),
});

export type KategoriInput = z.infer<typeof skemaKategoriInput>;

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Interface untuk data Kategori dari database
 */
export interface Kategori {
  id: number;
  nama: string;
  deskripsi: string | null;
  color: string | null;
  dibuat_di: string;
}
