/**
 * Fungsi formatting aturan pengulangan ke bahasa Indonesia
 */

import type { AturanSeri, HariMinggu } from "./types";
import { HARI_NAMA } from "./types";

/**
 * Format aturan pengulangan ke bahasa Indonesia
 *
 * Contoh output:
 * - "Setiap hari"
 * - "Setiap 2 hari"
 * - "Setiap minggu pada Senin"
 * - "Setiap 2 minggu pada Senin dan Rabu"
 * - "Setiap bulan pada tanggal 15"
 * - "Setiap tahun pada 1 Januari"
 * - "Setiap bulan pada tanggal 31, sampai 9 Nov 2026"
 * - "Setiap tahun, 5 kali"
 *
 * @param aturan Aturan pengulangan
 * @returns String dalam bahasa Indonesia
 */
export function formatAturan(aturan: AturanSeri): string {
  const bagian: string[] = [];

  // Frekuensi
  const prefix = formatPrefix(aturan.frekuensi, aturan.interval_ulang);
  bagian.push(prefix);

  // Hari (untuk mingguan)
  if (aturan.frekuensi === "mingguan" && aturan.hari_minggu) {
    const hariStr = formatHariMinggu(aturan.hari_minggu);
    if (hariStr) {
      bagian.push(`pada ${hariStr}`);
    }
  }

  // Tanggal (untuk bulanan dan tahunan)
  if (aturan.frekuensi === "bulanan" || aturan.frekuensi === "tahunan") {
    bagian.push("pada tanggal tertentu");
  }

  // Akhir
  if (aturan.jumlah_kejadian) {
    bagian.push(`, ${aturan.jumlah_kejadian} kali`);
  } else if (aturan.berakhir_pada) {
    const tglFormatted = formatTanggal(aturan.berakhir_pada);
    bagian.push(`, sampai ${tglFormatted}`);
  }

  return bagian.join(" ");
}

/**
 * Format prefix frekuensi
 */
function formatPrefix(frekuensi: string, interval: number): string {
  const plural = interval > 1;

  switch (frekuensi) {
    case "harian":
      return plural ? `Setiap ${interval} hari` : "Setiap hari";
    case "mingguan":
      return plural ? `Setiap ${interval} minggu` : "Setiap minggu";
    case "bulanan":
      return plural ? `Setiap ${interval} bulan` : "Setiap bulan";
    case "tahunan":
      return plural ? `Setiap ${interval} tahun` : "Setiap tahun";
    default:
      return "Tidak diketahui";
  }
}

/**
 * Format array hari_minggu ke string Indonesia
 */
function formatHariMinggu(hariMinggu: HariMinggu[]): string {
  if (hariMinggu.length === 0) {
    return "";
  }

  if (hariMinggu.length === 1) {
    return HARI_NAMA[hariMinggu[0]] || hariMinggu[0];
  }

  if (hariMinggu.length === 2) {
    return `${HARI_NAMA[hariMinggu[0]] || hariMinggu[0]} dan ${
      HARI_NAMA[hariMinggu[1]] || hariMinggu[1]
    }`;
  }

  // 3 atau lebih
  const semua = hariMinggu.map((h) => HARI_NAMA[h] || h);
  const terakhir = semua.pop();
  return `${semua.join(", ")}, dan ${terakhir}`;
}

/**
 * Format tanggal ke format Indonesia
 * @param tanggal YYYY-MM-DD
 */
function formatTanggal(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  const namaBulan = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];

  return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

/**
 * Format tanggal lengkap
 * @param tanggal YYYY-MM-DD
 */
export function formatTanggalLengkap(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  const namaBulan = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];

  return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

/**
 * Format ringkasan singkat untuk UI
 */
export function formatSingkat(aturan: AturanSeri): string {
  const interval = aturan.interval_ulang;

  switch (aturan.frekuensi) {
    case "harian":
      return interval === 1 ? "Harian" : `${interval} harian`;
    case "mingguan":
      if (aturan.hari_minggu && aturan.hari_minggu.length > 0) {
        return interval === 1
          ? `Mingguan (${formatHariSingkat(aturan.hari_minggu)})`
          : `${interval}x mingguan`;
      }
      return interval === 1 ? "Mingguan" : `${interval} mingguan`;
    case "bulanan":
      return interval === 1 ? "Bulanan" : `${interval} bulanan`;
    case "tahunan":
      return interval === 1 ? "Tahunan" : `${interval} tahunan`;
    default:
      return "Custom";
  }
}

/**
 * Format hari untuk ringkasan singkat
 */
function formatHariSingkat(hariMinggu: HariMinggu[]): string {
  return hariMinggu.map((h) => HARI_NAMA[h]?.[0] || h.toUpperCase()).join(", ");
}

/**
 * Format status seri untuk UI
 */
export function formatStatusSeri(
  aktif: boolean,
  tanggalBerakhir: string | null,
  jumlahKejadian: number | null,
  tanggalMulaiSeri: string
): string {
  if (!aktif) {
    return "Dihentikan";
  }

  if (tanggalBerakhir) {
    return `Sampai ${formatTanggal(tanggalBerakhir)}`;
  }

  if (jumlahKejadian) {
    return `${jumlahKejadian}x`;
  }

  return "Selamanya";
}