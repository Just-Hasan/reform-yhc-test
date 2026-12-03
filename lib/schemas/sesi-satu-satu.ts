/**
 * Schema Zod untuk modul Sesi Satu-Satu.
 *
 * Setiap langkah punya skema sendiri dan bersifat ketat (strict) supaya
 * aksi penyimpanan hanya menerima kolom milik langkah tersebut.
 */

import { z } from "zod";
import {
  BATAS_PANJANG,
  KODE_BUTIR,
  KODE_KLASTER,
  KODE_SUB_ISU,
  OPSI_KANAL,
  OPSI_MASA_KERJA,
  OPSI_STATUS_KERJA,
  SUB_ISU_PERLU_URGENT,
} from "@/lib/sesi-satu-satu";

/* =====================================================
 * Helpers
 * ===================================================== */

const teksPendek = (maks: number, pesan: string) =>
  z
    .string()
    .max(maks, pesan)
    .nullable()
    .optional()
    .transform((v) => {
      const t = v?.trim();
      return t ? t : null;
    });

const idSesi = z.coerce.number().int().positive("ID sesi tidak valid");

/* =====================================================
 * Langkah 1 - Persiapan
 * ===================================================== */

export const skemaLangkah1 = z
  .strictObject({
    tanggal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
    unit_id: z.number({ error: "Unit kerja wajib diisi" }).int().positive(),
    masa_kerja: z.enum(OPSI_MASA_KERJA, { error: "Masa kerja wajib diisi" }),
    status_kerja: z.enum(OPSI_STATUS_KERJA, { error: "Status kerja wajib diisi" }),
    kanal: z.enum(OPSI_KANAL, { error: "Kanal wajib diisi" }),
    identitas: z.enum(["anonim", "pakai_nama"]),
    nama: z
      .string()
      .max(BATAS_PANJANG.nama, `Nama maksimal ${BATAS_PANJANG.nama} karakter`)
      .nullable()
      .optional(),
    skrip_dibacakan: z.boolean().refine((v) => v === true, {
      message: "Skrip pembuka kerahasiaan harus sudah dibacakan",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.identitas === "pakai_nama" && !data.nama?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["nama"],
        message: "Nama penutur wajib diisi",
      });
    }
  });

export type InputLangkah1 = z.infer<typeof skemaLangkah1>;

/* =====================================================
 * Langkah 2 - Skor
 * ===================================================== */

const butirSkorSchema = z.object({
  nilai: z.number().int().min(0).max(10).nullable(),
  alasan: z
    .string()
    .max(BATAS_PANJANG.alasanSkor, `Alasan maksimal ${BATAS_PANJANG.alasanSkor} karakter`)
    .nullable()
    .optional(),
});

type ButirSkorInput = z.infer<typeof butirSkorSchema>;

/** Objek 15 butir; tiap butir wajib ada (dijawab atau dilewati eksplisit). */
function skemaSemuaButir() {
  const shape: Record<string, typeof butirSkorSchema> = {};
  for (const kode of KODE_BUTIR) {
    shape[kode] = butirSkorSchema;
  }
  return z.object(shape);
}

export const skemaLangkah2 = skemaSemuaButir().superRefine((data, ctx) => {
  for (const kode of ["S1", "S2", "S3", "S4"]) {
    const butir = data[kode as keyof typeof data] as ButirSkorInput | undefined;
    if (!butir) continue;
    if (butir.nilai !== null && !butir.alasan?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: [kode, "alasan"],
        message: "Alasan wajib diisi untuk butir ini",
      });
    }
  }
});

export type InputLangkah2 = z.infer<typeof skemaLangkah2>;

/* =====================================================
 * Langkah 3 - Nilai YHC
 * ===================================================== */

const nilaiYhcSchema = z.enum(
  ["Peduli", "Jujur", "Disiplin", "Tanggung Jawab", "Adil", "Berpikir Terbuka", "Unggul"],
  { error: "Nilai tidak valid" }
);

export const skemaLangkah3 = z.strictObject({
  nilai_n1: nilaiYhcSchema.nullable().optional(),
  nilai_n2: nilaiYhcSchema.nullable().optional(),
  nilai_n3: nilaiYhcSchema.nullable().optional(),
  nilai_n4: nilaiYhcSchema.nullable().optional(),
  alasan_n3: z
    .string()
    .max(BATAS_PANJANG.alasanNilai, `Alasan maksimal ${BATAS_PANJANG.alasanNilai} karakter`)
    .nullable()
    .optional(),
  alasan_n4: z
    .string()
    .max(BATAS_PANJANG.alasanNilai, `Alasan maksimal ${BATAS_PANJANG.alasanNilai} karakter`)
    .nullable()
    .optional(),
});

export type InputLangkah3 = z.infer<typeof skemaLangkah3>;

/* =====================================================
 * Langkah 4 - Percakapan dan masukan
 * ===================================================== */

export const skemaLangkah4 = z.strictObject({
  percakapan_1: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  percakapan_2: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  percakapan_3: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  percakapan_4: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  percakapan_5: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  percakapan_6: teksPendek(
    BATAS_PANJANG.percakapan,
    `Jawaban maksimal ${BATAS_PANJANG.percakapan} karakter`
  ),
  masukan_yhc_baik: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
  masukan_yhc_perbaiki: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
  masukan_unit_baik: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
  masukan_unit_perbaiki: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
  masukan_atasan_baik: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
  masukan_atasan_perbaiki: teksPendek(
    BATAS_PANJANG.masukan,
    `Masukan maksimal ${BATAS_PANJANG.masukan} karakter`
  ),
});

export type InputLangkah4 = z.infer<typeof skemaLangkah4>;

/* =====================================================
 * Langkah 5 - Isu
 * ===================================================== */

export const skemaItemIsu = z
  .object({
    klaster: z.enum(KODE_KLASTER, { error: "Klaster wajib diisi" }),
    sub_isu: z.enum(KODE_SUB_ISU, { error: "Sub-isu wajib diisi" }),
    urgensi: z.enum(["U1", "U2", "U3"], { error: "Urgensi wajib diisi" }),
    jalur: z.enum(["Sistemik", "Individual", "Mendesak"], {
      error: "Jalur wajib diisi",
    }),
    izin_eskalasi: z.enum(["Tidak relevan", "Ya", "Tidak"], {
      error: "Izin eskalasi wajib diisi",
    }),
    ringkasan: z
      .string()
      .min(1, "Inti keluhan wajib diisi")
      .max(
        BATAS_PANJANG.intiKeluhan,
        `Inti keluhan maksimal ${BATAS_PANJANG.intiKeluhan} karakter`
      ),
    konfirmasi_k8_2: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.sub_isu.split(".")[0] !== data.klaster) {
      ctx.addIssue({
        code: "custom",
        path: ["sub_isu"],
        message: "Sub-isu tidak sesuai dengan klaster",
      });
    }
    if (data.sub_isu === SUB_ISU_PERLU_URGENT) {
      if (data.urgensi !== "U1" || data.jalur !== "Mendesak") {
        ctx.addIssue({
          code: "custom",
          path: ["sub_isu"],
          message: "Sub-isu ini wajib berurgensi U1 dan berjalur Mendesak",
        });
      }
      if (data.konfirmasi_k8_2 !== true) {
        ctx.addIssue({
          code: "custom",
          path: ["konfirmasi_k8_2"],
          message: "Konfirmasi batas kerahasiaan Tingkat 3 wajib dicentang",
        });
      }
    }
  });

export type InputItemIsu = z.infer<typeof skemaItemIsu>;

export const skemaLangkah5 = z
  .strictObject({
    ada_isu: z.boolean(),
    isu: z.array(skemaItemIsu),
    isu_menyangkut_atasan: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.ada_isu && data.isu.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["isu"],
        message: "Minimal satu isu perlu diisi lengkap",
      });
    }
    if (!data.ada_isu && data.isu.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["isu"],
        message: "Isu tidak boleh diisi bila memilih tidak ada isu",
      });
    }
  });

export type InputLangkah5 = z.infer<typeof skemaLangkah5>;

/* =====================================================
 * Tindak lanjut
 * ===================================================== */

export const skemaTindakLanjut = z.strictObject({
  status_tindak_lanjut: z.enum(["baru", "diproses", "selesai"], {
    error: "Status tindak lanjut wajib diisi",
  }),
  penanggung_jawab: z
    .string()
    .uuid("Penanggung jawab tidak valid")
    .nullable()
    .optional(),
  tenggat: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tenggat tidak valid")
    .nullable()
    .optional(),
  catatan_tindak_lanjut: z
    .string()
    .max(
      BATAS_PANJANG.catatanTindakLanjut,
      `Catatan maksimal ${BATAS_PANJANG.catatanTindakLanjut} karakter`
    )
    .nullable()
    .optional(),
});

export type InputTindakLanjut = z.infer<typeof skemaTindakLanjut>;

/* =====================================================
 * Filter daftar sesi
 * ===================================================== */

export const skemaFilterSesi = z.object({
  status: z.enum(["draf", "selesai"]).optional(),
  pencarian: z.string().optional(),
  halaman: z.number().int().positive().default(1),
  ukuran: z.number().int().positive().max(100).default(20),
});

export type FilterSesi = z.infer<typeof skemaFilterSesi>;

/* =====================================================
 * Filter rekap
 * ===================================================== */

export const skemaFilterRekap = z.object({
  dari: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal awal tidak valid")
    .nullable()
    .optional(),
  sampai: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal akhir tidak valid")
    .nullable()
    .optional(),
  kelompok: z.string().nullable().optional(),
  unit_id: z.coerce.number().int().positive().nullable().optional(),
});

export type FilterRekap = z.infer<typeof skemaFilterRekap>;

export const skemaHapusBanyakSesi = z
  .array(idSesi)
  .min(1, "Pilih minimal satu sesi untuk dihapus")
  .max(100, "Maksimal 100 sesi dapat dihapus sekaligus");

export { idSesi };
