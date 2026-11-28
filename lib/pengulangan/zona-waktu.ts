/**
 * Helper zona waktu untuk Re:Form
 * Semua tanggal adalah date-only (YYYY-MM-DD) di zona WITA (Asia/Makassar, UTC+8)
 *
 * Catatan: Untuk kesederhanaan, fungsi ini menggunakan Date JS native.
 * Dalam konteks Node.js/Edge function, tanggal YYYY-MM-DD di-parse sebagai UTC midnight.
 * Untuk operasi date-only sederhana (add days, compare), ini sudah cukup akurat.
 */

import { format } from "date-fns";

/**
 * Zona waktu WITA (offset +8 jam dari UTC)
 * Tidak perlu timezone library karena kita hanya operasi date-only
 */
export const WITA_ZONE = "Asia/Makassar";
export const WITA_OFFSET_HOURS = 8;

/**
 * Ambil tanggal hari ini di zona WITA
 * Implementasi: ambil UTC now, tambah offset WITA
 * @returns Tanggal dalam format YYYY-MM-DD
 */
export function tanggalHariIniWita(): string {
  const now = new Date();
  const utcDate = new Date(now.getTime() + WITA_OFFSET_HOURS * 60 * 60 * 1000);
  return format(utcDate, "yyyy-MM-dd");
}

/**
 * Parse tanggal string YYYY-MM-DD ke Date
 * Karena kita hanya peduli date-only, parse sebagai UTC midnight
 * @param tanggalStr String tanggal YYYY-MM-DD
 * @returns Date object
 */
export function parseTanggalWita(tanggalStr: string): Date {
  const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
  // Buat Date di UTC (midnight)
  return new Date(Date.UTC(tahun, bulan - 1, hari));
}

/**
 * Konversi Date ke tanggal string YYYY-MM-DD
 * @param date Date object
 * @returns Tanggal dalam format YYYY-MM-DD
 */
export function formatTanggalWita(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/**
 * Tambah hari ke tanggal
 * @param tanggalStr Tanggal awal YYYY-MM-DD
 * @param hari Jumlah hari yang ditambahkan (bisa negatif)
 * @returns Tanggal hasil dalam format YYYY-MM-DD
 */
export function tambahHari(tanggalStr: string, hari: number): string {
  const date = parseTanggalWita(tanggalStr);
  date.setUTCDate(date.getUTCDate() + hari);
  return formatTanggalWita(date);
}

/**
 * Cek apakah tanggal pertama <= tanggal kedua
 * @param t1 Tanggal pertama YYYY-MM-DD
 * @param t2 Tanggal kedua YYYY-MM-DD
 * @returns true jika t1 <= t2
 */
export function tanggalLessOrEqual(t1: string, t2: string): boolean {
  return t1 <= t2;
}

/**
 * Cek apakah tanggal pertama < tanggal kedua
 * @param t1 Tanggal pertama YYYY-MM-DD
 * @param t2 Tanggal kedua YYYY-MM-DD
 * @returns true jika t1 < t2
 */
export function tanggalLessThan(t1: string, t2: string): boolean {
  return t1 < t2;
}

/**
 * Hitung selisih hari antara dua tanggal
 * @param dari Tanggal awal YYYY-MM-DD
 * @param ke Tanggal akhir YYYY-MM-DD
 * @returns Jumlah hari (positif jika ke > dari)
 */
export function selisihHari(dari: string, ke: string): number {
  const d1 = parseTanggalWita(dari);
  const d2 = parseTanggalWita(ke);
  const diffTime = d2.getTime() - d1.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Ambil tanggal di akhir bulan untuk bulan tertentu
 * @param tahun Tahun
 * @param bulan Bulan (1-12)
 * @returns Tanggal akhir bulan dalam format YYYY-MM-DD
 */
export function akhirBulan(tahun: number, bulan: number): string {
  // Bulan di JS: 0-11, jadi bulan 0 = Januari
  // Tanggal 0 = hari terakhir bulan sebelumnya
  const date = new Date(Date.UTC(tahun, bulan, 0));
  return formatTanggalWita(date);
}

/**
 * Ambil jumlah hari dalam sebulan
 * @param tahun Tahun
 * @param bulan Bulan (1-12)
 * @returns Jumlah hari dalam bulan tersebut
 */
export function jumlahHariBulan(tahun: number, bulan: number): number {
  return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
}

/**
 * Cek apakah tahun kabisat
 * @param tahun Tahun
 * @returns true jika kabisat
 */
export function isKabisat(tahun: number): boolean {
  return (tahun % 4 === 0 && tahun % 100 !== 0) || tahun % 400 === 0;
}
