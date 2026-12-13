/**
 * Tipe TypeScript, konstanta domain, dan skema validasi Zod untuk Modul Penilaian 360°.
 */

import { z } from "zod";

// ----------------------------------------------------------------------------
// KONSTANTA & ENUM DOMAIN
// ----------------------------------------------------------------------------

export const KELOMPOK_PENILAI = [
  "advisor",
  "bawahan",
  "peer",
  "hcm",
  "sekum",
  "diri",
] as const;

export type KelompokPenilai = (typeof KELOMPOK_PENILAI)[number];

export const KELOMPOK_ORANG_LAIN = [
  "advisor",
  "bawahan",
  "peer",
  "hcm",
  "sekum",
] as const;

export type KelompokOrangLain = (typeof KELOMPOK_ORANG_LAIN)[number];

export const KELOMPOK_PENILAI_TETAP = ["hcm", "sekum", "advisor"] as const;
export type KelompokPenilaiTetap = (typeof KELOMPOK_PENILAI_TETAP)[number];

export const STATUS_SIKLUS_360 = [
  "rancangan",
  "berjalan",
  "terkunci",
  "selesai",
] as const;
export type StatusSiklus360 = (typeof STATUS_SIKLUS_360)[number];

export const STATUS_PENUGASAN_360 = ["belum", "draf", "terkirim"] as const;
export type StatusPenugasan360 = (typeof STATUS_PENUGASAN_360)[number];

export const MODE_JAWABAN_360 = ["wajib_dengan_ragu", "izinkan_no"] as const;
export type ModeJawaban360 = (typeof MODE_JAWABAN_360)[number];

export const AKSI_AUDIT_360 = [
  "deploy",
  "tarik_deploy",
  "buka_kunci",
  "ubah_penugasan",
  "buka_hasil",
  "kunci_hasil",
  "cetak_rinci_penilai",
  "kirim_reminder",
] as const;
export type AksiAudit360 = (typeof AKSI_AUDIT_360)[number];

export const LABEL_KELOMPOK: Record<KelompokPenilai, string> = {
  advisor: "Advisor / Atasan",
  bawahan: "Tim Kerja / Bawahan",
  peer: "Peer / Rekan Setara",
  hcm: "HCM",
  sekum: "Sekretaris Umum",
  diri: "Diri Sendiri",
};

export const LABEL_KELOMPOK_SINGKAT: Record<KelompokPenilai, string> = {
  advisor: "Advisor",
  bawahan: "Bawahan",
  peer: "Peer",
  hcm: "HCM",
  sekum: "Sekum",
  diri: "Diri",
};

export const LABEL_STATUS_SIKLUS: Record<StatusSiklus360, string> = {
  rancangan: "Rancangan",
  berjalan: "Berjalan",
  terkunci: "Terkunci",
  selesai: "Selesai",
};

export const LABEL_STATUS_PENUGASAN: Record<StatusPenugasan360, string> = {
  belum: "Belum mulai",
  draf: "Draf",
  terkirim: "Terkirim",
};

// ----------------------------------------------------------------------------
// STRUKTUR JSONB (JANGKAR, BOBOT, KEBIJAKAN, SNAPSHOT, JAWABAN)
// ----------------------------------------------------------------------------

export interface JangkarSkala {
  nilai: number;
  label: string;
  deskripsi: string;
}

export interface KonfigurasiKelompok {
  label: string;
  bobot: number;
  opsional: boolean;
  lebur_peserta: boolean;
}

export type BobotKelompokMap = Record<KelompokPenilai, KonfigurasiKelompok>;

export interface Kebijakan360 {
  mode_jawaban: ModeJawaban360;
  min_anonimitas: number;
  ambang_standar: number;
  ambang_kuat: number;
  ambang_gap: number;
}

export interface SnapshotButir {
  id: string;
  kode: string;
  teks: string;
  kelompok_sasaran: KelompokPenilai[];
  urutan: number;
}

export interface SnapshotDimensi {
  id: string;
  kode: string;
  nama: string;
  prolog: string | null;
  urutan: number;
  butir: SnapshotButir[];
}

export interface SnapshotTerbuka {
  id: string;
  kode: string;
  judul: string;
  placeholder: string;
  wajib: boolean;
  urutan: number;
}

export interface SnapshotInstrumen360 {
  instrumen_id: string;
  nama: string;
  skala_min: number;
  skala_max: number;
  jangkar: JangkarSkala[];
  dimensi: SnapshotDimensi[];
  terbuka: SnapshotTerbuka[];
  dibuat_pada?: string;
}

export interface JawabanButir {
  nilai: number | "NO";
  ragu?: boolean;
}

export type JawabanMap = Record<string, JawabanButir>;
export type TerbukaMap = Record<string, string>;

// ----------------------------------------------------------------------------
// NILAI DEFAULT
// ----------------------------------------------------------------------------

export const DEFAULT_JANGKAR_6: JangkarSkala[] = [
  {
    nilai: 1,
    label: "Jauh di bawah harapan",
    deskripsi:
      "Perilaku ini hampir tidak pernah terlihat atau justru sering menghambat kinerja tim.",
  },
  {
    nilai: 2,
    label: "Di bawah harapan",
    deskripsi:
      "Perilaku ini jarang muncul dan masih memerlukan perbaikan mendasar secara konsisten.",
  },
  {
    nilai: 3,
    label: "Sebagian memenuhi",
    deskripsi:
      "Perilaku ini muncul pada situasi tertentu, tetapi belum konsisten di kondisi menantang.",
  },
  {
    nilai: 4,
    label: "Memenuhi harapan",
    deskripsi:
      "Perilaku ini ditunjukkan secara konsisten sesuai standar peran dan tanggung jawabnya.",
  },
  {
    nilai: 5,
    label: "Melampaui harapan",
    deskripsi:
      "Perilaku ini sangat kuat, proaktif, dan memberi dampak positif yang terasa bagi tim.",
  },
  {
    nilai: 6,
    label: "Jauh melampaui harapan",
    deskripsi:
      "Menjadi teladan utama lintas unit dan secara nyata mengangkat standar organisasi.",
  },
];

export const DEFAULT_BOBOT_KELOMPOK: BobotKelompokMap = {
  advisor: {
    label: "Advisor / Atasan",
    bobot: 20,
    opsional: false,
    lebur_peserta: true,
  },
  bawahan: {
    label: "Tim Kerja / Bawahan",
    bobot: 20,
    opsional: false,
    lebur_peserta: false,
  },
  peer: {
    label: "Peer / Rekan Setara",
    bobot: 20,
    opsional: false,
    lebur_peserta: false,
  },
  hcm: {
    label: "HCM",
    bobot: 20,
    opsional: false,
    lebur_peserta: true,
  },
  sekum: {
    label: "Sekretaris Umum",
    bobot: 20,
    opsional: true,
    lebur_peserta: true,
  },
  diri: {
    label: "Diri Sendiri",
    bobot: 0,
    opsional: false,
    lebur_peserta: false,
  },
};

export const DEFAULT_KEBIJAKAN_360: Kebijakan360 = {
  mode_jawaban: "wajib_dengan_ragu",
  min_anonimitas: 3,
  ambang_standar: 3.0,
  ambang_kuat: 4.5,
  ambang_gap: 0.5,
};

// ----------------------------------------------------------------------------
// RECORD DATABASE (ROW TYPES)
// ----------------------------------------------------------------------------

export interface Instrumen360Row {
  id: string;
  nama: string;
  deskripsi: string | null;
  skala_min: number;
  skala_max: number;
  jangkar_json: JangkarSkala[];
  aktif: boolean;
  created_at: string;
  updated_at: string;
}

export interface Dimensi360Row {
  id: string;
  instrumen_id: string;
  kode: string;
  nama: string;
  prolog: string | null;
  urutan: number;
  aktif: boolean;
}

export interface Butir360Row {
  id: string;
  instrumen_id: string;
  dimensi_id: string;
  kode: string;
  teks: string;
  kelompok_sasaran: KelompokPenilai[];
  urutan: number;
  aktif: boolean;
}

export interface Terbuka360Row {
  id: string;
  instrumen_id: string;
  kode: string;
  judul: string;
  placeholder: string;
  wajib: boolean;
  urutan: number;
  aktif: boolean;
}

export interface PenilaiTetap360Row {
  id: string;
  nama: string;
  email: string;
  jabatan: string | null;
  kelompok_default: KelompokPenilaiTetap;
  aktif: boolean;
  urutan: number;
  created_at: string;
  updated_at: string;
}

export interface InstrumenLengkap extends Instrumen360Row {
  dimensi: Array<Dimensi360Row & { butir: Butir360Row[] }>;
  terbuka: Terbuka360Row[];
}

export interface Siklus360Row {
  id: string;
  nama: string;
  instrumen_id: string | null;
  periode_mulai: string;
  periode_akhir: string;
  tautan_mulai: string;
  tautan_akhir: string;
  token_publik: string;
  status: StatusSiklus360;
  hasil_dibuka: boolean;
  bobot_kelompok_json: BobotKelompokMap;
  kebijakan_json: Kebijakan360;
  snapshot_instrumen_json: SnapshotInstrumen360 | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Peserta360Row {
  id: string;
  siklus_id: string;
  profil_id: string | null;
  nama: string;
  email: string | null;
  jabatan: string | null;
  unit_id: number | null;
  unit_nama: string | null;
  created_at: string;
}

export interface Penilai360Row {
  id: string;
  siklus_id: string;
  email: string;
  nama: string;
  profil_id: string | null;
  unit_nama: string | null;
  terakhir_masuk_pada: string | null;
  terakhir_diingatkan_pada: string | null;
  created_at: string;
}

export interface Penugasan360Row {
  id: string;
  siklus_id: string;
  peserta_id: string;
  penilai_id: string;
  kelompok: KelompokPenilai;
  status: StatusPenugasan360;
  jawaban_json: JawabanMap;
  terbuka_json: TerbukaMap;
  butir_terisi: number;
  butir_wajib: number;
  dikirim_pada: string | null;
  updated_at: string;
}

export interface Audit360Row {
  id: string;
  siklus_id: string;
  penugasan_id: string | null;
  aktor_id: string | null;
  aktor_nama?: string | null;
  aksi: AksiAudit360;
  alasan: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

// ----------------------------------------------------------------------------
// SKEMA VALIDASI ZOD
// ----------------------------------------------------------------------------

export const schemaKelompokPenilai = z.enum(KELOMPOK_PENILAI);

export const schemaJangkarSkala = z.object({
  nilai: z.number().int().min(1).max(10),
  label: z.string().trim().min(1, "Label jangkar wajib diisi").max(80),
  deskripsi: z.string().trim().max(300).default(""),
});

export const schemaKonfigurasiKelompok = z.object({
  label: z.string().trim().min(1).max(60),
  bobot: z.number().min(0).max(100),
  opsional: z.boolean(),
  lebur_peserta: z.boolean(),
});

export const schemaBobotKelompok = z
  .object({
    advisor: schemaKonfigurasiKelompok,
    bawahan: schemaKonfigurasiKelompok,
    peer: schemaKonfigurasiKelompok,
    hcm: schemaKonfigurasiKelompok,
    sekum: schemaKonfigurasiKelompok,
    diri: schemaKonfigurasiKelompok,
  })
  .refine((val) => val.diri.bobot === 0, {
    message: "Bobot kelompok Diri Sendiri harus selalu 0%.",
  })
  .refine(
    (val) => {
      const total =
        val.advisor.bobot +
        val.bawahan.bobot +
        val.peer.bobot +
        val.hcm.bobot +
        val.sekum.bobot;
      return Math.abs(total - 100) < 0.001;
    },
    { message: "Total bobot 5 kelompok penilai harus tepat 100%." }
  );

export const schemaKebijakan360 = z.object({
  mode_jawaban: z.enum(MODE_JAWABAN_360),
  min_anonimitas: z.number().int().min(1).max(10),
  ambang_standar: z.number().min(1).max(10),
  ambang_kuat: z.number().min(1).max(10),
  ambang_gap: z.number().min(0.1).max(5),
});

export const schemaInstrumenBuat = z.object({
  nama: z.string().trim().min(3, "Nama instrumen minimal 3 karakter").max(150),
  deskripsi: z.string().trim().max(600).nullable().optional(),
  skala_min: z.number().int().min(1).max(9).default(1),
  skala_max: z.number().int().min(2).max(10).default(6),
  jangkar_json: z.array(schemaJangkarSkala).min(2),
});

export const schemaDimensi = z.object({
  kode: z.string().trim().min(1, "Kode dimensi wajib diisi").max(20),
  nama: z.string().trim().min(2, "Nama dimensi minimal 2 karakter").max(150),
  prolog: z.string().trim().max(500).nullable().optional(),
  aktif: z.boolean().optional(),
});

export const schemaButir = z.object({
  kode: z.string().trim().min(1, "Kode butir wajib diisi").max(30),
  teks: z.string().trim().min(5, "Redaksi butir minimal 5 karakter").max(500),
  kelompok_sasaran: z
    .array(schemaKelompokPenilai)
    .min(1, "Pilih minimal satu kelompok penilai"),
  aktif: z.boolean().optional(),
});

export const schemaTerbuka = z.object({
  kode: z.string().trim().min(1, "Kode esai wajib diisi").max(20),
  judul: z.string().trim().min(2, "Judul pertanyaan minimal 2 karakter").max(150),
  placeholder: z.string().trim().max(400).default(""),
  wajib: z.boolean().default(false),
  aktif: z.boolean().optional(),
});

export const schemaPenilaiTetap = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  jabatan: z.string().trim().max(120).nullable().optional(),
  kelompok_default: z.enum(KELOMPOK_PENILAI_TETAP),
  aktif: z.boolean().optional(),
});

const regexTanggal = /^\d{4}-\d{2}-\d{2}$/;

export const schemaSiklusInfo = z
  .object({
    nama: z.string().trim().min(3, "Judul siklus minimal 3 karakter").max(180),
    instrumen_id: z.string().uuid("Pilih template instrumen yang valid"),
    periode_mulai: z.string().regex(regexTanggal, "Format tanggal tidak valid"),
    periode_akhir: z.string().regex(regexTanggal, "Format tanggal tidak valid"),
    tautan_mulai: z.string().regex(regexTanggal, "Format tanggal tidak valid"),
    tautan_akhir: z.string().regex(regexTanggal, "Format tanggal tidak valid"),
  })
  .refine((v) => v.periode_akhir >= v.periode_mulai, {
    message: "Tanggal akhir periode harus setelah atau sama dengan tanggal mulai.",
    path: ["periode_akhir"],
  })
  .refine((v) => v.tautan_akhir >= v.tautan_mulai, {
    message: "Tanggal tutup tautan harus setelah atau sama dengan tanggal buka.",
    path: ["tautan_akhir"],
  })
  .refine(
    (v) => v.tautan_mulai >= v.periode_mulai && v.tautan_akhir <= v.periode_akhir,
    {
      message:
        "Jendela pengisian tautan harus berada di dalam rentang periode siklus.",
      path: ["tautan_mulai"],
    }
  );

export const schemaRequestOtp = z.object({
  token: z.string().trim().min(10, "Token tautan tidak valid").max(128),
  email: z.string().trim().toLowerCase().email("Masukkan alamat email yang valid"),
});

export const schemaVerifyOtp = z.object({
  token: z.string().trim().min(10, "Token tautan tidak valid").max(128),
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  kode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Kode verifikasi harus terdiri dari 6 digit angka"),
});

export const schemaSimpanDraf = z.object({
  jawaban_json: z.record(
    z.string(),
    z.object({
      nilai: z.union([z.number().int().min(1).max(10), z.literal("NO")]),
      ragu: z.boolean().optional(),
    })
  ),
  terbuka_json: z.record(z.string(), z.string().max(4000)),
});
