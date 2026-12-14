/**
 * Skema validasi Zod untuk pekerjaan Re:Track
 * Menggunakan union terdiskriminasi berdasarkan jenis pekerjaan
 */

import { z } from "zod";

// ========================
// ENUM VALUES
// ========================

export const enumJenisPekerjaan = z.enum([
  "harian",
  "proyek",
  "kolaborasi",
]);
export type JenisPekerjaan = z.infer<typeof enumJenisPekerjaan>;

export const enumStatusTahap = z.enum([
  "belum_mulai",
  "sedang_jalan",
  "tertunda",
  "selesai",
  "dibatalkan",
]);
export type StatusTahap = z.infer<typeof enumStatusTahap>;

export const enumHasilPekerjaan = z.enum([
  "belum_mulai",
  "selesai",
  "tertunda",
  "dibatalkan",
]);
export type HasilPekerjaan = z.infer<typeof enumHasilPekerjaan>;

export const enumStatusPersetujuan = z.enum([
  "ditulis",
  "menunggu_persetujuan",
  "disetujui",
  "dikembalikan",
]);
export type StatusPersetujuan = z.infer<typeof enumStatusPersetujuan>;

export const enumLingkupKolaborasi = z.enum(["internal", "eksternal"]);
export type LingkupKolaborasi = z.infer<typeof enumLingkupKolaborasi>;

export const enumPeran = z.enum(["super_admin", "hcm", "karyawan"]);
export type Peran = z.infer<typeof enumPeran>;

// Enum untuk pengulangan (didefinisikan di sini agar bisa dipakai di base schema)
export const enumFrekuensiBerulang = z.enum(["harian", "mingguan", "bulanan", "tahunan"]);
export const enumHariMinggu = z.enum(["mo", "tu", "we", "th", "fr", "sa", "su"]);
export type HariMinggu = z.infer<typeof enumHariMinggu>;

// ========================
// SHARED SCHEMAS
// ========================

/**
 * Skema dasar pekerjaan yang dipakai semua jenis
 */
const skemaPekerjaanBase = z.object({
  nama: z
    .string()
    .min(1, "Nama pekerjaan tidak boleh kosong")
    .max(255, "Nama pekerjaan maksimal 255 karakter"),
  keterangan: z.string().max(1000, "Keterangan maksimal 1000 karakter").nullable(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  privat: z.boolean().default(false),
  kategoriIds: z.array(z.number()).optional(),
  kolaboratorIds: z.array(z.string()).optional(),
  // Field untuk pengulangan (di-extract dari payload di server action)
  aturan: z
    .object({
      frekuensi: enumFrekuensiBerulang,
      interval_ulang: z.number().int().min(1),
      hari_minggu: z.array(enumHariMinggu).optional(),
      berakhir_pada: z.string().optional(),
      jumlah_kejadian: z.number().int().positive().optional(),
    })
    .optional(),
  // Opsional: masukkan langsung ke Kalender Kegiatan HC
  kalenderKegiatan: z
    .object({
      jam_mulai: z.string().regex(/^\d{2}:\d{2}$/, "Format jam mulai HH:MM"),
      jam_selesai: z.string().regex(/^\d{2}:\d{2}$/, "Format jam selesai HH:MM"),
      jenis: z.enum(["offline", "online"]),
      lokasi: z.string().max(200).nullable().optional(),
      link_online: z.string().max(500).nullable().optional(),
    })
    .optional(),
});

/**
 * Skema untuk tahap pekerjaan
 */
export const skemaTahap = z.object({
  nama: z
    .string()
    .min(1, "Nama tahap tidak boleh kosong")
    .max(255, "Nama tahap maksimal 255 karakter"),
  status: enumStatusTahap.default("belum_mulai"),
  tanggal_mulai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .nullable()
    .optional(),
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .nullable()
    .optional(),
  urutan: z.number().int().min(0).default(0),
});

// ========================
// DISCRIMINATED UNION SCHEMAS
// ========================

/**
 * Pekerjaan Harian
 * - Wajib ada hasil (selesai/tertunda/dibatalkan)
 * - Tertunda: wajib alasan + tanggal_harapan
 * - Dibatalkan: wajib alasan
 */
export const skemaPekerjaanHarian = skemaPekerjaanBase.extend({
  jenis: z.literal("harian"),
  hasil: enumHasilPekerjaan,
  alasan: z
    .string()
    .max(500, "Alasan maksimal 500 karakter")
    .nullable()
    .optional(),
  tanggalHarapan: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .nullable()
    .optional(),
});

/**
 * Validasi khusus: hasil tertunda harus punya alasan dan tanggal harapan
 */
export const validasiTertunda = z
  .object({
    hasil: z.literal("tertunda"),
    alasan: z.string().min(1, "Alasan wajib diisi untuk pekerjaan tertunda"),
    tanggalHarapan: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harapan wajib diisi")
      .min(1, "Tanggal harapan wajib diisi"),
  })
  .optional();

/**
 * Pekerjaan Proyek
 * - Tidak ada hasil (persentase dari tahap)
 * - Wajib punya minimal 1 tahap
 */
export const skemaPekerjaanProyek = skemaPekerjaanBase.extend({
  jenis: z.literal("proyek"),
  tanggalSelesai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  tahap: z.array(skemaTahap).min(1, "Proyek wajib punya minimal 1 tahap"),
});

/**
 * Pekerjaan Kolaborasi
 * - Wajib ada pihak kolaborator dan lingkup
 * - Bisa punya tahap seperti proyek
 */
export const skemaPekerjaanKolaborasi = skemaPekerjaanBase.extend({
  jenis: z.literal("kolaborasi"),
  tanggalSelesai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  pihakKolaborator: z
    .string()
    .min(1, "Pihak kolaborator wajib diisi")
    .max(255, "Nama pihak kolaborator maksimal 255 karakter"),
  lingkup: enumLingkupKolaborasi,
  tahap: z.array(skemaTahap).optional(),
});

// ========================
// UNION SCHEMA
// ========================

/**
 * Union terdiskriminasi untuk semua jenis pekerjaan
 */
export const skemaPekerjaan = z.discriminatedUnion("jenis", [
  skemaPekerjaanHarian,
  skemaPekerjaanProyek,
  skemaPekerjaanKolaborasi,
]);

export type PekeriaanInput = z.infer<typeof skemaPekerjaan>;

// ========================
// SCHEMA UPDATE
// ========================

/**
 * Schema untuk update pekerjaan (semua field optional)
 */
export const skemaUpdatePekerjaan = z.object({
  nama: z.string().min(1).max(255).optional(),
  keterangan: z.string().max(1000).nullable().optional(),
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  tanggalSelesai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  privat: z.boolean().optional(),
  hasil: enumHasilPekerjaan.nullable().optional(),
  alasan: z.string().max(500).nullable().optional(),
  tanggalHarapan: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  statusPersetujuan: enumStatusPersetujuan.nullable().optional(),
  catatanPersetujuan: z.string().max(500).nullable().optional(),
  pihakKolaborator: z.string().max(255).nullable().optional(),
  lingkup: enumLingkupKolaborasi.nullable().optional(),
  kategoriIds: z.array(z.number().int().positive()).optional(),
  kolaboratorIds: z.array(z.string().uuid()).optional(),
});

/**
 * Schema untuk update tahap
 */
export const skemaUpdateTahap = z.object({
  nama: z.string().min(1).max(255).optional(),
  status: enumStatusTahap.optional(),
  tanggal_mulai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  urutan: z.number().int().min(0).optional(),
  catatan: z.string().max(1000).nullable().optional(),
  alasan: z.string().max(500).nullable().optional(),
});

// ========================
// FILTER, SORT & PAGINATION SCHEMA
// ========================

export const enumUrutPekerjaan = z.enum([
  "terbaru",
  "terlama",
  "nama_asc",
  "nama_desc",
  "berulang",
]);
export type UrutPekerjaan = z.infer<typeof enumUrutPekerjaan>;

export const skemaFilterPekerjaan = z.object({
  jenis: enumJenisPekerjaan.nullable().optional(),
  kategoriId: z.number().nullable().optional(),
  status: enumStatusPersetujuan.nullable().optional(),
  hasil: enumHasilPekerjaan.nullable().optional(),
  berulang: z.boolean().nullable().optional(),
  privat: z.boolean().nullable().optional(),
  pencarian: z.string().optional(),
  urut: enumUrutPekerjaan.default("terbaru"),
  halaman: z.number().int().min(1).default(1),
  ukuranHalaman: z.number().int().min(1).max(50).default(10),
});

export type FilterPekerjaan = z.infer<typeof skemaFilterPekerjaan>;

// ========================
// SCHEMA ATURAN PENGULANGAN
// ========================

/**
 * Schema untuk input aturan pengulangan di form
 */
export const skemaAturanBerulang = z
  .object({
    berulang: z.boolean(),
    frekuensi: enumFrekuensiBerulang.optional(),
    interval: z.number().int().min(1).optional(),
    hariMinggu: z.array(enumHariMinggu).optional(),
    berakhirPada: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
      .optional(),
    jumlahKejadian: z.number().int().positive().optional(),
  })
  .refine(
    (data) => {
      if (!data.berulang || data.frekuensi !== "mingguan") return true;
      return !!data.hariMinggu && data.hariMinggu.length > 0;
    },
    {
      message: "Minimal satu hari harus dipilih",
      path: ["hariMinggu"],
    }
  )
  .refine(
    (data) => {
      if (!data.berulang) return true;
      return !data.berakhirPada || !data.jumlahKejadian;
    },
    {
      message: "Pilih salah satu: berakhir pada tanggal atau jumlah kejadian",
      path: ["berakhirPada"],
    }
  );

export type AturanBerulangInput = z.infer<typeof skemaAturanBerulang>;

// ========================
// SCHEMA KATEGORI (LEGACY - gunakan kategori.ts)
// ========================

export const skemaKategori = z.object({
  nama: z
    .string()
    .min(1, "Nama kategori tidak boleh kosong")
    .max(100, "Nama kategori maksimal 100 karakter"),
  deskripsi: z.string().max(500, "Deskripsi maksimal 500 karakter").nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Format warna harus hex (#RRGGBB)")
    .default("#6366f1"),
});
