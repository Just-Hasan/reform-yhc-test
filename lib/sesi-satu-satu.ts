/**
 * Modul Sesi Satu-Satu (One-on-One) Human Capital.
 *
 * Berisi:
 * - Konstanta instrumen (butir skor, nilai YHC, klaster isu, pertanyaan, opsi)
 * - Batas panjang teks (sumber tunggal untuk zod dan UI)
 * - Tipe baris database (dipakai langsung tanpa mapper)
 * - Pembuat narasi rekap (fungsi murni)
 */

/* =====================================================
 * Ambang & batas
 * ===================================================== */

/** Ambang anonimitas. Ditegakkan di SQL, tidak bisa diturunkan dari klien. */
export const AMBANG_ANONIMITAS = 5;

/** Skor di bawah ambang ini dianggap "rendah" (skor <= 6). */
export const AMBANG_SKOR_RENDAH = 6;

/** Selisih keterlibatan-kepuasan di bawah nilai ini dianggap "relatif setara". */
export const AMBANG_SELISIH_SETA = 0.5;

/** Jumlah butir skor. */
export const JUMLAH_BUTIR_SKOR = 13;

/** Jumlah langkah pada stepper. */
export const TOTAL_LANGKAH = 6;

/** Batas panjang teks. Satu sumber untuk zod, SQL, dan UI. */
export const BATAS_PANJANG = {
  alasanSkor: 1000,
  alasanNilai: 300,
  percakapan: 2000,
  masukan: 1000,
  intiKeluhan: 300,
  catatanTindakLanjut: 1000,
  nama: 150,
} as const;

/**
 * Teks skrip pembuka kerahasiaan.
 *
 * DRAF untuk keperluan pengujian modul. Wajib ditinjau dan disetujui
 * Human Capital sebelum dipakai di produksi. Cakupannya: tiga tingkat
 * kerahasiaan, batas yang tidak dapat dirahasiakan, cara catatan sesi
 * disimpan, dan siapa saja yang dapat membacanya.
 */
export const SKRIP_KERAHASIAAN = `SKRIP PEMBUKA KERAHASIAAN
Sesi Satu-Satu Human Capital — Yayasan Hasnur Center

1. TUJUAN SESI

Sesi ini adalah percakapan pribadi antara saya (Human Capital) dan Anda. Sesi ini
bukan penilaian kinerja dan bukan bagian dari penilaian kinerja, dan tidak
menghasilkan Surat Peringatan, Skor, maupun keputusan administratif apa pun.
Isi sesi menjadi masukan untuk perbaikan lingkungan kerja.

2. TIGA TINGKAT KERAHASIAAN

Tingkat 1 — Rahasia penuh.
Yang Anda ceritakan tidak dibagikan kepada siapa pun, termasuk kepada atasan
langsung Anda. Yang mengetahui identitas dan isi pembicaraan hanya saya
sebagai Human Capital yang mendampingi sesi ini.

Tingkat 2 — Anonim.
Isi sesi tetap tercatat, tetapi nama, unit kerja, dan masa kerja Anda tidak
dikaitkan dengan isi tersebut. Catatan ini hanya muncul pada rekap gabungan,
dan hanya bila sudah ada sedikitnya lima sesi selesai, sehingga catatan
satu orang tidak dapat dikenali.

Tingkat 3 — Harus diteruskan.
Sejenis informasi tertentu tidak dapat disimpan rahasia, karena keselamatan dan
ketertiban orang lain bergantung padanya. Batasnya dijelaskan pada bagian 3.

3. BATAS YANG TIDAK DAPAT DIRAHASIAKAN

Beberapa hal berikut tidak dapat saya simpan sebagai rahasia, dan akan saya
bicarakan bersama Anda terlebih dahulu sebelum diteruskan:

  a. Ancaman keselamatan kerja dan keselamatan fisik, termasuk kondisi
    lingkungan yang dapat menyebabkan cedera.
  b. Pelecehan seksual, perundungan, pemerasan, dan diskriminasi dalam
     bentuk apa pun.
  c. Tindakan yang dapat merugikan orang lain secara materi, termasuk
     penyalahgunaan fasilitas dan keuangan yayasan.
  d. Ancaman terhadap nyawa orang lain.
  e. Situasi yang membuat Anda tidak aman untuk terus bekerja, sehingga perlu
     solusi sementara.

Bila hal-hal di atas muncul, saya akan memberi tahu Anda bahwa informasi itu
perlu diteruskan, dan kita akan menyepakati siapa saja yang boleh mengetahuinya.
Saya tidak akan melapor tanpa memberitahukan Anda lebih dahulu.

4. CARA CATATAN SESI DISIMPAN

Catatan sesi disimpan pada basis data internal Human Capital. Yang tercatat:

  a. Tanggal, unit kerja, masa kerja, status kerja, dan kanal sesi.
  b. Skor penilaian dan nilai YHC.
  c. Ringkasan jawaban percakapan, masukan, dan daftar isu.
  d. Nama Anda HANYA bila Anda memilih memakai nama. Bila Anda memilih
     anonim, nama Anda tidak disimpan sama sekali.

5. SIAPA YANG DAPAT MEMBACA

  a. Pelaku sesi ini dapat membaca seluruh catatan sesinya sendiri.
  b. Sesi milik pemandu lain tidak dapat dibaca oleh pemandu lain. Aturan ini
     ditegakkan di level basis data, bukan hanya di tampilan.
  c. Rekap gabungan dapat dibaca oleh Super Admin dan Human Capital, tanpa
     nama, tanpa kode sesi, dan tanpa unit kerja per sesi.
  d. Atasan langsung, kepala unit, dan manajemen tidak menerima catatan
     sesi ini.

6. HAK ANDA

  a. Anda dapat menghentikan sesi ini kapan saja tanpa perlu alasan.
  b. Anda dapat meminta sesi ini dihapus, dan catatan Anda akan dihapus
     beserta nama Anda bila ada.
  c. Sesi yang selesai dihitung pada rekap anonim sesuai aturan di atas.

7. PENUTUPAN

Apakah penjelasan di atas sudah Anda pahami dan Anda bersedia memulai sesi
ini?`;

/** Teks jangkor skala. Usulan, perlu ditinjau. */
export const TEKS_JANGKAR_SKALA = {
  kepuasan: "1 = sangat tidak puas, 10 = sangat puas",
  keterlibatan: "1 = sangat tidak terlibat, 10 = sangat terlibat",
  aspekKerja: "1 = sangat buruk, 10 = sangat baik",
  rekomendasi: "0 = sama sekali tidak bersedia, 10 = sangat bersedia",
} as const;

/** Catatan tafsir penutup narasi. Ditampilkan apa adanya. */
export const CATATAN_TAFSIR =
  "Catatan tafsir: skor dari karyawan yang masih bekerja cenderung lebih tinggi daripada yang akan keluar, dan yang bercerita adalah yang bersedia bercerita. Baca pergerakan antar periode dan bandingkan dengan pulse survey serta exit interview; tidak ada klaim sebab-akibat.";

/* =====================================================
 * Instrumen skor
 * ===================================================== */

export type KelompokSkor = "kepuasan" | "keterlibatan" | "aspekKerja";

export const LABEL_KELOMPOK_SKOR: Record<KelompokSkor, string> = {
  kepuasan: "Kepuasan",
  keterlibatan: "Keterlibatan",
  aspekKerja: "Aspek kerja",
};

export interface ButirSkor {
  code: string;
  label: string;
  group: KelompokSkor;
  min: number;
  max: number;
  /** S1-S4 wajib disertai alasan. */
  needsReason: boolean;
}

export const BUTIR_SKOR: ButirSkor[] = [
  { code: "S1", label: "Kepuasan terhadap YHC secara keseluruhan", group: "kepuasan", min: 1, max: 10, needsReason: true },
  { code: "S2", label: "Kepuasan terhadap unit kerja", group: "kepuasan", min: 1, max: 10, needsReason: true },
  { code: "S3", label: "Kepuasan terhadap kepala unit", group: "kepuasan", min: 1, max: 10, needsReason: true },
  { code: "S4", label: "Kepuasan terhadap atasan langsung", group: "kepuasan", min: 1, max: 10, needsReason: true },
  { code: "E1", label: "Keterlibatan terhadap YHC secara keseluruhan", group: "keterlibatan", min: 1, max: 10, needsReason: false },
  { code: "E2", label: "Keterlibatan terhadap unit kerja", group: "keterlibatan", min: 1, max: 10, needsReason: false },
  { code: "E5", label: "Kesediaan merekomendasikan YHC sebagai tempat bekerja", group: "keterlibatan", min: 0, max: 10, needsReason: false },
  { code: "A1", label: "Kejelasan pengembangan & jenjang karier", group: "aspekKerja", min: 1, max: 10, needsReason: false },
  { code: "A2", label: "Pelatihan & kesempatan belajar", group: "aspekKerja", min: 1, max: 10, needsReason: false },
  { code: "A3", label: "Penilaian kinerja", group: "aspekKerja", min: 1, max: 10, needsReason: false },
  { code: "A4", label: "Lingkungan kerja", group: "aspekKerja", min: 1, max: 10, needsReason: false },
  { code: "A5", label: "Kerja sama tim", group: "aspekKerja", min: 1, max: 10, needsReason: false },
  { code: "A6", label: "Motivasi kerja", group: "aspekKerja", min: 1, max: 10, needsReason: false },
];

export const KODE_BUTIR = BUTIR_SKOR.map((b) => b.code);

/**
 * Butir yang masuk rata-rata keterlibatan (E5 tidak ikut).
 * E3 dan E4 sudah dihapus dari instrumen; kode E5 dipertahankan agar data
 * eNPS lama tetap terbaca.
 */
export const BUTIR_KETERLIBATAN = ["E1", "E2"] as const;

/** Butir yang masuk rata-rata kepuasan. */
export const BUTIR_KEPUASAN = ["S1", "S2", "S3", "S4"] as const;

/** Butir yang masuk rata-rata aspek kerja. */
export const BUTIR_ASPEK_KERJA = ["A1", "A2", "A3", "A4", "A5", "A6"] as const;

/* =====================================================
 * Nilai YHC
 * ===================================================== */

export const NILAI_YHC = [
  "Peduli",
  "Jujur",
  "Disiplin",
  "Tanggung Jawab",
  "Adil",
  "Berpikir Terbuka",
  "Unggul",
] as const;

export type NilaiYhc = (typeof NILAI_YHC)[number];

/* =====================================================
 * Percakapan & masukan
 * ===================================================== */

/**
 * Pertanyaan percakapan yang aktif.
 *
 * Pertanyaan lama no. 1, 4, dan 5 sudah dihapus. Setiap pertanyaan tetap
 * dipetakan ke kolom aslinya (`percakapan_2`, `_3`, `_6`) agar jawaban sesi
 * lama tidak bergeser.
 */
export const PERTANYAAN_PERCAKAPAN = [
  { kolom: "percakapan_2", teks: "Bagian mana yang paling Anda nikmati?" },
  { kolom: "percakapan_3", teks: "Bagian mana yang paling melelahkan atau membuat frustrasi?" },
  { kolom: "percakapan_6", teks: "Satu hal yang kalau berubah membuat kerja Anda lebih baik?" },
] as const;

export type KolomPercakapan = (typeof PERTANYAAN_PERCAKAPAN)[number]["kolom"];

export const LEVEL_MASUKAN = [
  { code: "yhc", label: "YHC secara keseluruhan" },
  { code: "unit", label: "Unit kerja" },
  { code: "atasan", label: "Atasan langsung" },
] as const;

export type LevelMasukan = (typeof LEVEL_MASUKAN)[number]["code"];

/* =====================================================
 * Opsi identitas sesi
 * ===================================================== */

export const OPSI_MASA_KERJA = ["<1 tahun", "1-2 tahun", "3-5 tahun", ">5 tahun"] as const;
export const OPSI_STATUS_KERJA = ["PKWT", "PKWTT", "THL", "SPK"] as const;
export const OPSI_KANAL = ["Tatap muka", "Daring"] as const;

/* =====================================================
 * Label status
 * ===================================================== */

export const LABEL_STATUS_SESI: Record<string, string> = {
  draf: "Draf",
  selesai: "Selesai",
};

export const LABEL_STATUS_TINDAK_LANJUT: Record<string, string> = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
};

/* =====================================================
 * Employee Net Promoter Score (eNPS) dari butir E5 (0-10)
 * ===================================================== */

export type KategoriEnps = "promotor" | "pasif" | "detraktor";

export const LABEL_KATEGORI_ENPS: Record<KategoriEnps, string> = {
  promotor: "Promotor",
  pasif: "Pasif",
  detraktor: "Detraktor",
};

/**
 * Tentukan kategori eNPS dari skor butir E5 (0-10):
 * 9-10 Promotor, 7-8 Pasif, 0-6 Detraktor.
 */
export function kategoriEnps(
  nilai: number | null | undefined
): KategoriEnps | null {
  if (nilai === null || nilai === undefined) return null;
  if (nilai >= 9) return "promotor";
  if (nilai >= 7) return "pasif";
  if (nilai >= 0) return "detraktor";
  return null;
}

/** Format kode sesi deskriptif berdasarkan skor eNPS (mis. "S-001 · Promotor (9)"). */
export function kodeSesiDeskriptif(
  kode: string,
  nilaiE5: number | null | undefined
): string {
  const kategori = kategoriEnps(nilaiE5);
  if (!kategori) return kode;
  return `${kode} · ${LABEL_KATEGORI_ENPS[kategori]} (${nilaiE5})`;
}

/** Interpretasi skor eNPS (-100 sampai +100). */
export function interpretasiEnps(skor: number | null | undefined): string {
  if (skor === null || skor === undefined) return "Belum ada data eNPS";
  if (skor < 0) return "Perlu perbaikan segera";
  if (skor < 30) return "Membangun loyalitas";
  if (skor <= 50) return "Lingkungan kerja baik";
  return "Budaya kuat & loyalitas tinggi";
}

/* =====================================================
 * Isu
 * ===================================================== */

export interface SubIsu {
  code: string;
  label: string;
}

export interface KlasterIsu {
  code: string;
  name: string;
  subIssues: SubIsu[];
}

export const KLASTER_ISU: KlasterIsu[] = [
  {
    code: "K1",
    name: "Hubungan & kepercayaan dengan atasan",
    subIssues: [
      { code: "K1.1", label: "Tidak pernah mendapat umpan balik" },
      { code: "K1.2", label: "Keputusan berubah tanpa penjelasan" },
      { code: "K1.3", label: "Ditegur atau dipermalukan di depan orang lain" },
      { code: "K1.4", label: "Pilih kasih dalam tugas atau kesempatan" },
      { code: "K1.5", label: "Atasan sulit ditemui atau lambat memutuskan" },
      { code: "K1.6", label: "Masukan tidak ditanggapi" },
    ],
  },
  {
    code: "K2",
    name: "Kejelasan peran & keputusan",
    subIssues: [
      { code: "K2.1", label: "Tugas di luar jabatan tanpa penjelasan" },
      { code: "K2.2", label: "Instruksi berubah-ubah" },
      { code: "K2.3", label: "Dua atasan memberi arahan berbeda" },
      { code: "K2.4", label: "Tidak tahu batas kewenangan" },
      { code: "K2.5", label: "Dasar keputusan tidak dijelaskan" },
    ],
  },
  {
    code: "K3",
    name: "Beban kerja & kapasitas",
    subIssues: [
      { code: "K3.1", label: "Beban melebihi jam kerja" },
      { code: "K3.2", label: "Beban menumpuk pada orang yang sama" },
      { code: "K3.3", label: "Kepanitiaan berlapis tanpa batas" },
      { code: "K3.4", label: "Target tidak sebanding sumber daya" },
      { code: "K3.5", label: "Tidak ada pengganti saat berhalangan" },
    ],
  },
  {
    code: "K4",
    name: "Keadilan evaluasi, apresiasi, promosi",
    subIssues: [
      { code: "K4.1", label: "Dasar penilaian tidak diketahui" },
      { code: "K4.2", label: "Kerja baik tidak diakui" },
      { code: "K4.3", label: "Promosi terasa ditentukan kedekatan" },
      { code: "K4.4", label: "Perlakuan berbeda untuk kasus serupa" },
      { code: "K4.5", label: "Tidak tahu jalur karier" },
    ],
  },
  {
    code: "K5",
    name: "Kompensasi & administrasi",
    subIssues: [
      { code: "K5.1", label: "Administrasi terlambat" },
      { code: "K5.2", label: "Komponen/ketentuan tidak jelas" },
      { code: "K5.3", label: "Pengajuan berbelit" },
      { code: "K5.4", label: "Informasi hak sulit diperoleh" },
    ],
  },
  {
    code: "K6",
    name: "Peluang berkembang & berpindah",
    subIssues: [
      { code: "K6.1", label: "Tidak ada pelatihan relevan" },
      { code: "K6.2", label: "Kompetensi tidak terpakai" },
      { code: "K6.3", label: "Ingin pindah tapi tak ada jalur" },
      { code: "K6.4", label: "Merasa mentok" },
    ],
  },
  {
    code: "K7",
    name: "Alat kerja & fasilitas",
    subIssues: [
      { code: "K7.1", label: "Alat tidak memadai" },
      { code: "K7.2", label: "Status permintaan tidak jelas" },
      { code: "K7.3", label: "Lingkungan kerja tidak layak" },
      { code: "K7.4", label: "Sistem/aplikasi menghambat" },
    ],
  },
  {
    code: "K8",
    name: "Keamanan psikologis & perlakuan",
    subIssues: [
      { code: "K8.1", label: "Takut berpendapat berbeda" },
      { code: "K8.2", label: "Mengalami/menyaksikan perlakuan tidak pantas" },
      { code: "K8.3", label: "Suasana menekan terus-menerus" },
      { code: "K8.4", label: "Merasa disisihkan" },
    ],
  },
];

export const KODE_KLASTER = KLASTER_ISU.map((k) => k.code);
export const KODE_SUB_ISU = KLASTER_ISU.flatMap((k) =>
  k.subIssues.map((s) => s.code)
);

/** Sub-isu yang selalu berurgensi U1 dan berjalur Mendesak. */
export const SUB_ISU_PERLU_URGENT = "K8.2";

/** Teks konfirmasi wajib untuk sub-isu K8.2. */
export const TEKS_KONFIRMASI_K8_2 =
  "Saya sudah memeriksa batas kerahasiaan Tingkat 3";

export const OPSI_URGENSI = [
  { code: "U1", label: "Mendesak" },
  { code: "U2", label: "Perlu perhatian" },
  { code: "U3", label: "Pantau" },
] as const;

export const OPSI_JALUR = [
  { code: "Sistemik", label: "Sistemik" },
  { code: "Individual", label: "Individual" },
  { code: "Mendesak", label: "Mendesak" },
] as const;

export const OPSI_IZIN_ESKALASI = [
  { code: "Tidak relevan", label: "Tidak relevan" },
  { code: "Ya", label: "Ya" },
  { code: "Tidak", label: "Tidak" },
] as const;

export const OPSI_STATUS_TINDAK_LANJUT = [
  { code: "baru", label: "Baru" },
  { code: "diproses", label: "Diproses" },
  { code: "selesai", label: "Selesai" },
] as const;

/** Label klaster dan sub-isu untuk tampilan. */
export function labelKlaster(kode: string): string {
  return KLASTER_ISU.find((k) => k.code === kode)?.name ?? kode;
}

export function labelSubIsu(kode: string): string {
  for (const k of KLASTER_ISU) {
    const found = k.subIssues.find((s) => s.code === kode);
    if (found) return found.label;
  }
  return kode;
}

export function subIsuKlaster(kode: string): KlasterIsu | undefined {
  return KLASTER_ISU.find((k) => k.subIssues.some((s) => s.code === kode));
}

/* =====================================================
 * Tipe baris database
 *
 * Field memakai nama kolom database apa adanya (snake_case) supaya
 * hasil query bisa dipakai langsung tanpa lapisan mapper.
 * ===================================================== */

export interface SesiRow {
  id: number;
  kode: string;
  tanggal: string;
  unit_id: number | null;
  masa_kerja: string | null;
  status_kerja: string | null;
  kanal: string | null;
  skrip_dibacakan: boolean;
  nilai_n1: string | null;
  nilai_n2: string | null;
  nilai_n3: string | null;
  nilai_n4: string | null;
  alasan_n3: string | null;
  alasan_n4: string | null;
  percakapan_1: string | null;
  percakapan_2: string | null;
  percakapan_3: string | null;
  percakapan_4: string | null;
  percakapan_5: string | null;
  percakapan_6: string | null;
  masukan_yhc_baik: string | null;
  masukan_yhc_perbaiki: string | null;
  masukan_unit_baik: string | null;
  masukan_unit_perbaiki: string | null;
  masukan_atasan_baik: string | null;
  masukan_atasan_perbaiki: string | null;
  isu_menyangkut_atasan: boolean;
  langkah_terakhir: number;
  status: string;
  selesai_di: string | null;
  dibuat_oleh: string | null;
  dibuat_di: string;
  diperbarui_di: string;
  dihapus_di: string | null;
}

export interface SesiSkorRow {
  sesi_id: number;
  butir: string;
  nilai: number | null;
  alasan: string | null;
}

export interface SesiIsuRow {
  id: number;
  sesi_id: number;
  klaster: string;
  sub_isu: string;
  urgensi: string;
  jalur: string;
  izin_eskalasi: string;
  ringkasan: string;
  status_tindak_lanjut: string;
  penanggung_jawab: string | null;
  tenggat: string | null;
  catatan_tindak_lanjut: string | null;
  dibuat_di: string;
  diperbarui_di: string;
}

export interface UnitKerjaRow {
  id: number;
  nama: string;
  kelompok: string;
  urutan: number;
  aktif: boolean;
}

export interface ProfilRow {
  id: string;
  nama: string;
  peran: string;
}

/* =====================================================
 * Tipe hasil rekap (dari fungsi SQL)
 * ===================================================== */

export interface RecapSkorItem {
  butir: string;
  tersedia: boolean;
  rata?: number | null;
  jumlah_jawab?: number;
  persen_di_bawah_ambang?: number | null;
}

export interface RecapEnps {
  total_responden: number;
  promotor: number;
  pasif: number;
  detraktor: number;
  persen_promotor: number | null;
  persen_pasif: number | null;
  persen_detraktor: number | null;
  skor_enps: number | null;
}

export interface RecapKelompokUnit {
  kelompok: string;
  tersedia: boolean;
  jumlah_sesi?: number;
  rata_kepuasan?: number | null;
  rata_keterlibatan?: number | null;
  rata_aspek_kerja?: number | null;
  enps?: RecapEnps;
}

export interface RecapUnitKerja {
  unit_id: number;
  unit: string;
  kelompok: string;
  jumlah_sesi: number;
  rata_kepuasan?: number | null;
  rata_keterlibatan?: number | null;
  rata_aspek_kerja?: number | null;
  enps?: RecapEnps;
}

export interface RecapAlasan {
  butir: string;
  entri: string[];
}

export interface RecapMasukan {
  level: string;
  jenis: string;
  entri: string[];
}

export interface RecapKlaster {
  klaster: string;
  tersedia: boolean;
  jumlah_sesi?: number;
  jumlah_kemunculan?: number;
}

export interface RecapSubIsu {
  sub_isu: string;
  klaster: string;
  jumlah_sesi: number;
}

export interface RecapNilai {
  slot: string;
  nilai: string;
  jumlah: number;
}

export interface RecapResult {
  ambang: number;
  total_sesi: number;
  total_unit_berpartisipasi?: number;
  tersedia: boolean;
  filter?: {
    kelompok?: string | null;
    unit_id?: number | null;
  };
  enps?: RecapEnps;
  ringkasan?: {
    rata_kepuasan?: number | null;
    rata_keterlibatan?: number | null;
    rata_aspek_kerja?: number | null;
    jumlah_isu_u1?: number;
    jumlah_sesi_dengan_isu?: number | null;
  };
  skor?: RecapSkorItem[];
  skor_disamarkan?: RecapSkorItem[];
  kelompok_unit?: RecapKelompokUnit[];
  kelompok_unit_disamarkan?: RecapKelompokUnit[];
  unit_kerja?: RecapUnitKerja[];
  alasan_skor_rendah?: RecapAlasan[];
  masukan?: RecapMasukan[];
  klaster_isu?: RecapKlaster[];
  klaster_isu_lain?: boolean;
  sub_isu?: RecapSubIsu[];
  nilai_yhc?: RecapNilai[];
}

/* =====================================================
 * Format angka
 * ===================================================== */

const formatAngka = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const formatPersen = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatRata(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined) return "-";
  return formatAngka.format(nilai);
}

export function formatPersentase(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined) return "-";
  return formatPersen.format(nilai);
}

/* =====================================================
 * Narasi rekap
 * ===================================================== */

const LABEL_SLOT_NILAI: Record<string, string> = {
  n1: "paling sesuai dengan diri sendiri (N1)",
  n3: "paling terlihat hidup di lingkungan kerja (N3)",
  n4: "paling kurang di lingkungan kerja (N4)",
};

/**
 * Susun narasi rekap dari hasil agregat.
 *
 * Aturan yang dijaga:
 * - Arah selisih selalu benar (gap = keterlibatan - kepuasan).
 * - Angka di bawah ambang ditulis "< 5", tidak pernah disebut(nilainya).
 * - Nilai yang imbang disebut imbang, bukan dipilih salah satu.
 * - Teks bebas penutur tidak masuk narasi.
 */
export function buildRecapNarrative(
  recap: RecapResult,
  periode?: string,
  cakupanLabel?: string
): string {
  const baris: string[] = [];
  const unitAktif = recap.total_unit_berpartisipasi;

  baris.push("Rekap Sesi Satu-Satu Human Capital");
  if (cakupanLabel) {
    baris.push(`Cakupan: ${cakupanLabel}`);
  }
  if (periode) {
    baris.push(`Periode: ${periode}`);
  }
  baris.push(
    typeof unitAktif === "number"
      ? `Jumlah sesi selesai: ${recap.total_sesi} dari ${unitAktif} unit kerja berpartisipasi.`
      : `Jumlah sesi selesai: ${recap.total_sesi}.`
  );

  if (!recap.tersedia || recap.total_sesi === 0) {
    baris.push(
      "Belum ada sesi selesai pada cakupan ini, sehingga rekap belum dapat disusun."
    );
    return baris.join("\n\n");
  }

  const enps = recap.enps;
  if (enps && enps.total_responden > 0 && enps.skor_enps !== null) {
    const skorTeks =
      enps.skor_enps > 0
        ? `+${formatPersentase(enps.skor_enps)}`
        : formatPersentase(enps.skor_enps);
    baris.push(
      `Employee Net Promoter Score (eNPS) berada pada skor ${skorTeks} (${interpretasiEnps(enps.skor_enps)}). Dari ${enps.total_responden} responden yang mengisi butir E5, tercatat ${enps.promotor} Promotor (${formatPersentase(enps.persen_promotor)}%), ${enps.pasif} Pasif (${formatPersentase(enps.persen_pasif)}%), dan ${enps.detraktor} Detraktor (${formatPersentase(enps.persen_detraktor)}%).`
    );
  } else {
    baris.push("Belum ada responden yang mengisi butir eNPS (E5).");
  }

  const ringkasan = recap.ringkasan ?? {};
  const kepuasan = ringkasan.rata_kepuasan ?? null;
  const keterlibatan = ringkasan.rata_keterlibatan ?? null;
  const aspek = ringkasan.rata_aspek_kerja ?? null;

  // Selisih keterlibatan - kepuasan
  if (kepuasan !== null && keterlibatan !== null) {
    const gap = keterlibatan - kepuasan;
    let arah: string;
    if (gap > AMBANG_SELISIH_SETA) {
      arah = "keterlibatan lebih tinggi dari kepuasan";
    } else if (gap < -AMBANG_SELISIH_SETA) {
      arah = "kepuasan lebih tinggi dari keterlibatan";
    } else {
      arah = "relatif setara";
    }
    baris.push(
      `Rata-rata keterlibatan (E1-E2) ${formatRata(keterlibatan)} dan rata-rata kepuasan (S1-S4) ${formatRata(kepuasan)}. Selisih ${formatRata(Math.abs(gap))}: ${arah}.`
    );
  }

  if (aspek !== null) {
    baris.push(`Rata-rata aspek kerja (A1-A6) ${formatRata(aspek)}.`);
  }

  // Butir yang tersedia (E5 tidak ikut dalam penilaian rendah)
  const tersedia = (recap.skor ?? []).filter(
    (s) =>
      s.tersedia &&
      s.rata !== null &&
      s.rata !== undefined &&
      s.butir !== "E5"
  );

  // Tiga butir berskor terendah
  if (tersedia.length > 0) {
    const urut = [...tersedia].sort((a, b) => (a.rata ?? 0) - (b.rata ?? 0));
    const batas = urut[Math.min(2, urut.length - 1)].rata ?? 0;
    const terendah = urut.filter((s) => (s.rata ?? 0) <= batas);
    baris.push(
      `Butir berskor terendah: ${terendah
        .map((s) => `${s.butir} (${formatRata(s.rata)})`)
        .join(", ")}.`
    );
  }

  // Persentase jawaban di bawah ambang tertinggi
  const adaPersen = tersedia.filter(
    (s) => s.persen_di_bawah_ambang !== null && s.persen_di_bawah_ambang !== undefined
  );
  if (adaPersen.length > 0) {
    const maks = Math.max(...adaPersen.map((s) => s.persen_di_bawah_ambang ?? 0));
    if (maks > 0) {
      const teratas = adaPersen.filter(
        (s) => (s.persen_di_bawah_ambang ?? 0) === maks
      );
      baris.push(
        `Persentase jawaban pada ambang rendah (<= ${AMBANG_SKOR_RENDAH}) tertinggi: ${teratas
          .map((s) => `${s.butir} (${formatPersentase(maks)}%)`)
          .join(", ")}.`
      );
    }
  }

  // Klaster isu yang muncul
  const klasterTersedia = (recap.klaster_isu ?? []).filter((k) => k.tersedia);
  if (klasterTersedia.length > 0) {
    baris.push(
      `Klaster isu yang tercatat: ${klasterTersedia
        .map(
          (k) =>
            `${k.klaster} - ${labelKlaster(k.klaster)} (${k.jumlah_sesi} sesi)`
        )
        .join(", ")}.`
    );
  }
  if (recap.klaster_isu_lain) {
    baris.push("Klaster lain di bawah ambang tidak dirinci.");
  }

  // Nilai YHC: nilai yang paling sering dipilih per pertanyaan
  const nilaiTersedia = recap.nilai_yhc ?? [];
  const slotUnik = Array.from(new Set(nilaiTersedia.map((n) => n.slot)));
  for (const slot of slotUnik) {
    const perSlot = nilaiTersedia.filter((n) => n.slot === slot);
    const maks = Math.max(...perSlot.map((n) => n.jumlah));
    const tertinggi = perSlot.filter((n) => n.jumlah === maks);
    baris.push(
      `Nilai YHC ${LABEL_SLOT_NILAI[slot] ?? slot} yang paling sering dipilih: ${tertinggi
        .map((n) => `${n.nilai} (${n.jumlah} sesi)`)
        .join(" dan ")}.`
    );
  }

  // Total isu U1
  if (typeof ringkasan.jumlah_isu_u1 === "number") {
    baris.push(`Total isu dengan urgensi U1: ${ringkasan.jumlah_isu_u1}.`);
  }

  // Jumlah sesi yang melaporkan isu
  const sesiDenganIsu = ringkasan.jumlah_sesi_dengan_isu;
  if (typeof sesiDenganIsu === "number") {
    baris.push(`Sesi yang melaporkan isu: ${sesiDenganIsu}.`);
  }

  baris.push(CATATAN_TAFSIR);

  return baris.join("\n\n");
}

/* =====================================================
 * Fase & langkah
 *
 * Fase menentukan langkah mana yang boleh dibuka. During the whole
 * session the phase is derived from `langkah_terakhir` so a half
 * finished draft always resumes on the right screen.
 * ===================================================== */

export type FaseSesi = "persiapan" | "karyawan" | "pelaksana";

/** Langkah yang termasuk dalam setiap fase. */
export const LANGKAH_PER_FASE: Record<FaseSesi, number[]> = {
  persiapan: [1],
  karyawan: [2, 3],
  pelaksana: [4, 5, 6],
};

/**
 * Langkah pertama pada fase. Dipakai untuk menentukan fase dari
 * `langkah_terakhir`.
 */
export const AWAL_FASE: Record<FaseSesi, number> = {
  persiapan: 1,
  karyawan: 2,
  pelaksana: 4,
};

/**
 * Turunkan fase sesi dari `langkah_terakhir`.
 *
 * - 0-1  : masih persiapan
 * - 2-3  : fase karyawan (skor + nilai)
 * - 4-6  : fase pelaksana (percakapan + isu + tinjau)
 */
export function faseDariLangkah(langkahTerakhir: number): FaseSesi {
  if (langkahTerakhir < AWAL_FASE.karyawan) return "persiapan";
  if (langkahTerakhir < AWAL_FASE.pelaksana) return "karyawan";
  return "pelaksana";
}

export const JUDUL_LANGKAH: Record<number, string> = {
  1: "Persiapan",
  2: "Skor",
  3: "Nilai YHC",
  4: "Percakapan & Masukan",
  5: "Isu",
  6: "Tinjau & Simpan",
};

export const DESKRIPSI_LANGKAH: Record<number, string> = {
  1: "Data dasar sesi dan pembacaan skrip kerahasiaan",
  2: "Penilaian kepuasan, keterlibatan, dan aspek kerja",
  3: "Nilai YHC yang paling melekat dengan diri sendiri",
  4: "Jawab pertanyaan percakapan dan beri masukan",
  5: "Catat isu yang perlu ditindaklanjuti",
  6: "Periksa kembali lalu simpan sesi",
};

/** Header sesi yang aman dikirim ke klien (tanpa isi jawaban). */
export interface SessionHeader {
  id: number;
  kode: string;
  langkah_terakhir: number;
  status: string;
}

/* =====================================================
 * Tipe data per fase
 *
 * Hanya kolom milik fase tersebut yang boleh dikirim ke klien.
 * ===================================================== */

export interface DataPersiapan {
  tanggal: string;
  unit_id: number | null;
  masa_kerja: string | null;
  status_kerja: string | null;
  kanal: string | null;
  skrip_dibacakan: boolean;
  identitas: "anonim" | "pakai_nama";
  nama: string | null;
}

export interface DataKaryawan {
  skor: SesiSkorRow[];
  nilai_n1: string | null;
  nilai_n2: string | null;
  nilai_n3: string | null;
  nilai_n4: string | null;
  alasan_n3: string | null;
  alasan_n4: string | null;
}

export interface DataPelaksana {
  percakapan_1: string | null;
  percakapan_2: string | null;
  percakapan_3: string | null;
  percakapan_4: string | null;
  percakapan_5: string | null;
  percakapan_6: string | null;
  masukan_yhc_baik: string | null;
  masukan_yhc_perbaiki: string | null;
  masukan_unit_baik: string | null;
  masukan_unit_perbaiki: string | null;
  masukan_atasan_baik: string | null;
  masukan_atasan_perbaiki: string | null;
  isu: SesiIsuRow[];
  isu_menyangkut_atasan: boolean;
}

export interface DataFase {
  persiapan?: DataPersiapan;
  karyawan?: DataKaryawan;
  pelaksana?: DataPelaksana;
}

/** Baris daftar sesi (ringkas). */
export interface SesiDaftarItem extends SesiRow {
  nama_penutur: string | null;
  unit_nama: string | null;
  unit_kelompok: string | null;
  skor_e5: number | null;
  jumlah_isu: number;
  jumlah_isu_u1: number;
}

/** Detail lengkap satu sesi (untuk dialog detail di daftar sesi). */
export interface DetailSesi {
  sesi: SesiRow;
  unit_nama: string | null;
  unit_kelompok: string | null;
  nama_penutur: string | null;
  skor: SesiSkorRow[];
  isu: SesiIsuRow[];
}
