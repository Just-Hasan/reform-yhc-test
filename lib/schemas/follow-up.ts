/**
 * Schema Zod untuk fitur Follow Up
 */

import { z } from "zod";

/**
 * Schema UUID
 */
export const uuidSchema = z.string().uuid();

/**
 * Schema konten Tiptap JSON
 */
export const kontenTiptapSchema = z.object({
  type: z.literal("doc"),
  content: z.array(z.any()).default([]),
});

/**
 * Schema input simpan catatan
 */
export const skemaSimpanFollowUp = z.object({
  judul: z.string().max(255).nullable().optional(),
  isiJson: kontenTiptapSchema,
  isiTeks: z.string(),
  ringkasan: z.string().max(200),
  visibilitas: z.enum(["pribadi", "publik"]),
});

/**
 * Schema ubah visibilitas
 */
export const skemaUbahVisibilitas = z.object({
  visibilitas: z.enum(["pribadi", "publik"]),
});

/**
 * Tipe untuk simpan follow up
 */
export type SimpanFollowUpInput = z.infer<typeof skemaSimpanFollowUp>;

/**
 * Tipe untuk ubah visibilitas
 */
export type UbahVisibilitasInput = z.infer<typeof skemaUbahVisibilitas>;

/**
 * Tipe filter daftar catatan
 */
export const enumFilterFollowUp = z.enum(["punya_saya", "publik", "semua"]);
export type FilterFollowUp = z.infer<typeof enumFilterFollowUp>;

/**
 * Schema filter daftar
 */
export const skemaFilterFollowUp = z.object({
  filter: enumFilterFollowUp.optional().default("punya_saya"),
  pencarian: z.string().optional(),
  halaman: z.number().int().positive().optional().default(1),
  ukuran: z.number().int().positive().max(100).optional().default(24),
});

/**
 * Tipe filter daftar
 */
export type FilterDaftarFollowUp = z.infer<typeof skemaFilterFollowUp>;

/**
 * Tampilan mode
 */
export const enumTampilanFollowUp = z.enum(["grid", "tabel"]);
export type TampilanFollowUp = z.infer<typeof enumTampilanFollowUp>;
