/**
 * Definisi dan pembentuk data export sesi satu-satu.
 *
 * Satu baris per sesi, 48 kolom. Urutan kolom:
 *
 *   1. Identitas sesi (8)
 *   2. Skor 15 butir (15)
 *   3. Alasan skor S1-S4 (4)
 *   4. Nilai YHC N1-N4 + alasan N3 & N4 (6)
 *   5. Jawaban percakapan (6)
 *   6. Masukan 3 tingkat x 2 jenis (6)
 *   7. Isu: ada/tidak, daftar isu, menyangkut atasan (3)
 *
 * Yang sengaja tidak diekspor: jalur dan izin eskalasi tiap isu,
 * serta waktu pencatatan sesi.
 */

import {
  BUTIR_SKOR,
  PERTANYAAN_PERCAKAPAN,
} from "./sesi-satu-satu";

/** Jumlah kolom pada satu baris export. */
export const JUMLAH_KOLOM_EKSPOR = 48;

export interface IsuEkspor {
  sub_isu: string;
  urgensi: string;
  ringkasan: string | null;
}

/** Data satu sesi yang sudah dirangkai, siap ditulis ke lembar kerja. */
export interface DataEksporSesi {
  kode: string;
  tanggal: string;
  nama: string | null;
  unit: string | null;
  kelompok_unit: string | null;
  masa_kerja: string | null;
  status_kerja: string | null;
  kanal: string | null;
  skor: Record<string, { nilai: number | null; alasan: string | null }>;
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
  isu: IsuEkspor[];
}

/** Nama kolom pada baris pertama file export. */
export function headerEksporSesi(): string[] {
  return [
    // Identitas sesi
    "Kode Sesi",
    "Tanggal",
    "Nama Penutur",
    "Unit Kerja",
    "Kelompok Unit",
    "Masa Kerja",
    "Status Kerja",
    "Kanal",

    // Skor 15 butir
    ...BUTIR_SKOR.map((butir) => `${butir.code} - ${butir.label}`),

    // Alasan skor (hanya S1-S4 yang wajib diisi)
    ...BUTIR_SKOR.filter((butir) => butir.needsReason).map(
      (butir) => `Alasan ${butir.code}`
    ),

    // Nilai YHC
    "N1 - Nilai YHC paling sesuai dengan diri sendiri",
    "N2 - Nilai YHC yang masih perlu diperkuat",
    "N3 - Nilai YHC yang paling terlihat hidup di lingkungan kerja",
    "Alasan N3",
    "N4 - Nilai YHC yang paling kurang di lingkungan kerja",
    "Alasan N4",

    // Jawaban percakapan
    ...PERTANYAAN_PERCAKAPAN.map(
      (pertanyaan, index) => `Percakapan ${index + 1} - ${pertanyaan}`
    ),

    // Masukan
    "Masukan YHC - Sudah baik",
    "Masukan YHC - Perlu diperbaiki",
    "Masukan Unit Kerja - Sudah baik",
    "Masukan Unit Kerja - Perlu diperbaiki",
    "Masukan Atasan Langsung - Sudah baik",
    "Masukan Atasan Langsung - Perlu diperbaiki",

    // Isu
    "Ada Isu",
    "Isu",
    "Isu Menyangkut Atasan Langsung",
  ];
}

/**
 * Ringkas daftar isu menjadi satu sel.
 *
 * Bentuk: `K3.2/U2 — inti keluhan`. Bila lebih dari satu, dipisah ` | `.
 */
export function formatIsuEkspor(isu: IsuEkspor[]): string {
  return isu
    .map((item) => {
      const ringkasan = item.ringkasan?.trim();
      return ringkasan
        ? `${item.sub_isu}/${item.urgensi} — ${ringkasan}`
        : `${item.sub_isu}/${item.urgensi}`;
    })
    .join(" | ");
}

/** Satu baris untuk satu sesi. */
function barisSesi(sesi: DataEksporSesi): (string | number)[] {
  const skor = sesi.skor ?? {};

  return [
    // Identitas sesi
    sesi.kode,
    sesi.tanggal,
    sesi.nama?.trim() ? sesi.nama : "Anonim",
    sesi.unit ?? "",
    sesi.kelompok_unit ?? "",
    sesi.masa_kerja ?? "",
    sesi.status_kerja ?? "",
    sesi.kanal ?? "",

    // Skor (nilai kosong berarti "tidak menjawab")
    ...BUTIR_SKOR.map((butir) => skor[butir.code]?.nilai ?? ""),

    // Alasan skor
    ...BUTIR_SKOR.filter((butir) => butir.needsReason).map(
      (butir) => skor[butir.code]?.alasan ?? ""
    ),

    // Nilai YHC
    sesi.nilai_n1 ?? "",
    sesi.nilai_n2 ?? "",
    sesi.nilai_n3 ?? "",
    sesi.alasan_n3 ?? "",
    sesi.nilai_n4 ?? "",
    sesi.alasan_n4 ?? "",

    // Percakapan
    sesi.percakapan_1 ?? "",
    sesi.percakapan_2 ?? "",
    sesi.percakapan_3 ?? "",
    sesi.percakapan_4 ?? "",
    sesi.percakapan_5 ?? "",
    sesi.percakapan_6 ?? "",

    // Masukan
    sesi.masukan_yhc_baik ?? "",
    sesi.masukan_yhc_perbaiki ?? "",
    sesi.masukan_unit_baik ?? "",
    sesi.masukan_unit_perbaiki ?? "",
    sesi.masukan_atasan_baik ?? "",
    sesi.masukan_atasan_perbaiki ?? "",

    // Isu
    sesi.isu.length > 0 ? "Ya" : "Tidak",
    formatIsuEkspor(sesi.isu),
    sesi.isu_menyangkut_atasan ? "Ya" : "Tidak",
  ];
}

/**
 * Susun seluruh isi export: baris pertama berisi nama kolom.
 *
 * Tipe sel: `string | number`. Nilai kosong memakai string kosong agar
 * kolom angka tetap bisa dijumlahkan di Excel.
 */
export function barisEksporSesi(
  daftarSesi: DataEksporSesi[]
): (string | number)[][] {
  return [headerEksporSesi(), ...daftarSesi.map(barisSesi)];
}
