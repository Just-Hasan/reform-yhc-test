/**
 * Fungsi perhitungan kejadian pengulangan
 * Menghitung tanggal kejadian berikutnya dan tanggal kejadian ke-N
 */

import type { AturanSeri, Frekuensi, HariMinggu } from "./types";
import { HARI_RRULE } from "./types";
import {
  parseTanggalWita,
  formatTanggalWita,
  tambahHari,
  tanggalLessOrEqual,
  tanggalLessThan,
  isKabisat,
  jumlahHariBulan,
} from "./zona-waktu";

/**
 * Hitung kejadian berikutnya setelah tanggal tertentu
 *
 * @param aturan Aturan pengulangan
 * @param tanggalMulaiSeri Jangkar tanggal (tanggal_mulai_seri dari seri)
 * @param setelahTanggal Hitung kejadian setelah tanggal ini
 * @returns Tanggal kejadian berikutnya, atau null jika tidak ada lagi
 */
export function hitungKejadianBerikutnya(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  setelahTanggal: string
): string | null {
  // Hitung kejadian sampai ketemu yang > setelahTanggal
  // Mulai dari kejadian 1 (tanggalMulaiSeri)
  let n = 1;
  let tanggal: string | null = tanggalMulaiSeri;

  // Loop sampai tanggal > setelahTanggal
  while (tanggal && tanggalLessOrEqual(tanggal, setelahTanggal)) {
    n++;
    tanggal = hitungKejadianKe(aturan, tanggalMulaiSeri, n);

    // Safety limit
    if (n > 10000) {
      return null;
    }
  }

  // Sekarang tanggal > setelahTanggal atau tanggal = null
  // Cek apakah ada batas akhir yang tercapai
  if (tanggal === null) {
    return null;
  }

  // Cek batas akhir (berakhir_pada adalah inklusif)
  if (aturan.berakhir_pada && tanggal > aturan.berakhir_pada) {
    return null;
  }

  // Cek batas jumlah_kejadian
  if (aturan.jumlah_kejadian && n > aturan.jumlah_kejadian) {
    return null;
  }

  return tanggal;
}

/**
 * Hitung tanggal kejadian ke-N (1-based)
 *
 * @param aturan Aturan pengulangan
 * @param tanggalMulaiSeri Jangkar tanggal
 * @param n Nomor kejadian (1-based, 1 = tanggal_mulai_seri)
 * @returns Tanggal kejadian ke-N, atau null jika sudah melampaui batas
 */
export function hitungKejadianKe(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  // Kejadian pertama selalu tanggal_mulai_seri
  if (n <= 1) {
    return tanggalMulaiSeri;
  }

  // Cek batas sebelum menghitung
  if (aturan.jumlah_kejadian && n > aturan.jumlah_kejadian) {
    return null;
  }

  switch (aturan.frekuensi) {
    case "harian":
      return hitungKejadianHarian(aturan.interval_ulang, tanggalMulaiSeri, n);
    case "mingguan":
      return hitungKejadianMingguan(
        aturan.interval_ulang,
        aturan.hari_minggu || [],
        tanggalMulaiSeri,
        n
      );
    case "bulanan":
      return hitungKejadianBulanan(
        aturan.interval_ulang,
        tanggalMulaiSeri,
        n
      );
    case "tahunan":
      return hitungKejadianTahunan(
        aturan.interval_ulang,
        tanggalMulaiSeri,
        n
      );
    default:
      return null;
  }
}

/**
 * Hitung kejadian harian
 * Rumus: tanggal_mulai_seri + interval * (n - 1) hari
 */
function hitungKejadianHarian(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const selisih = interval * (n - 1);
  return tambahHari(tanggalMulaiSeri, selisih);
}

/**
 * Hitung kejadian mingguan
 */
function hitungKejadianMingguan(
  interval: number,
  hariMinggu: HariMinggu[],
  tanggalMulaiSeri: string,
  n: number
): string | null {
  if (hariMinggu.length === 0) {
    return hitungKejadianHarian(interval, tanggalMulaiSeri, n);
  }

  const weekdays = hariMinggu
    .map((h) => HARI_RRULE[h])
    .filter((d) => d !== undefined)
    .sort((a, b) => a - b);

  if (weekdays.length === 0) {
    return hitungKejadianHarian(interval, tanggalMulaiSeri, n);
  }

  // Hitung manual berdasarkan posisi kejadian
  const kejadianPerInterval = weekdays.length;
  const intervalPenuh = Math.floor((n - 1) / kejadianPerInterval);
  const kejadianDalamInterval = (n - 1) % kejadianPerInterval;

  // Tambah minggu penuh
  const mingguKe = interval * intervalPenuh;
  let tanggal = tambahHari(tanggalMulaiSeri, mingguKe * 7);

  // Cari weekday target di minggu itu
  const targetHari = weekdays[kejadianDalamInterval];
  const currentDate = parseTanggalWita(tanggal);
  const currentHari = currentDate.getDay();

  let selisih = targetHari - currentHari;
  if (selisih < 0) {
    selisih += 7;
  }

  return tambahHari(tanggal, selisih);
}

/**
 * Hitung kejadian bulanan dari jangkar
 *
 * Aturan: tanggal 31 di bulan pendek menjadi 28/29/30
 * Tidak ada drift - selalu dihitung dari jangkar
 *
 * Contoh:
 * - Jangkar: 31-Jan-2024
 * - 1: 31-Jan-2024
 * - 2: 29-Feb-2024 (kabisat) atau 28-Feb-2024
 * - 3: 31-Mar-2024
 */
function hitungKejadianBulanan(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const jangkar = parseTanggalWita(tanggalMulaiSeri);
  const hariJangkar = jangkar.getUTCDate();
  const bulanJangkar = jangkar.getUTCMonth(); // 0-11
  const tahunJangkar = jangkar.getUTCFullYear();

  // Hitung bulan target
  const totalBulan = interval * (n - 1);
  let targetTahun = tahunJangkar;
  let targetBulan = bulanJangkar + totalBulan;

  // Normalisasi bulan
  while (targetBulan >= 12) {
    targetBulan -= 12;
    targetTahun++;
  }
  while (targetBulan < 0) {
    targetBulan += 12;
    targetTahun--;
  }

  // Clamp ke tanggal maksimal di bulan target
  const maxHari = jumlahHariBulan(targetTahun, targetBulan + 1);
  const hariFix = Math.min(hariJangkar, maxHari);

  return formatTanggalWita(new Date(Date.UTC(targetTahun, targetBulan, hariFix)));
}

/**
 * Hitung kejadian tahunan dari jangkar
 *
 * Aturan:
 * - 29 Feb di kabisat -> 28 Feb di non-kabisat
 * - Tidak ada drift
 *
 * Contoh:
 * - Jangkar: 29-Feb-2024
 * - 1: 29-Feb-2024
 * - 2: 28-Feb-2025 (non-kabisat)
 * - 3: 28-Feb-2026 (non-kabisat)
 * - 4: 28-Feb-2027 (non-kabisat)
 * - 5: 29-Feb-2028 (kabisat)
 */
function hitungKejadianTahunan(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const jangkar = parseTanggalWita(tanggalMulaiSeri);
  const hariJangkar = jangkar.getUTCDate();
  const bulanJangkar = jangkar.getUTCMonth(); // 0-11

  const tahunBaru = jangkar.getUTCFullYear() + interval * (n - 1);
  let tanggal = new Date(Date.UTC(tahunBaru, bulanJangkar, hariJangkar));

  // Handle 29 Feb di non-kabisat
  if (hariJangkar === 29 && bulanJangkar === 1) {
    if (!isKabisat(tahunBaru)) {
      tanggal = new Date(Date.UTC(tahunBaru, 1, 28));
    }
  }

  return formatTanggalWita(tanggal);
}

/**
 * Hitung berapa banyak kejadian sudah terjadi dari mulai seri sampai tanggal tertentu
 *
 * @param aturan Aturan pengulangan
 * @param tanggalMulaiSeri Jangkar tanggal
 * @param sampaiTanggal Hitung kejadian sampai tanggal ini (inklusif)
 * @returns Jumlah kejadian
 */
export function hitungJumlahKejadianSampai(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  sampaiTanggal: string
): number {
  if (tanggalLessThan(sampaiTanggal, tanggalMulaiSeri)) {
    return 0;
  }

  let count = 0;
  let tanggal: string | null = tanggalMulaiSeri;
  let n = 1;

  while (tanggal && tanggalLessOrEqual(tanggal, sampaiTanggal)) {
    count++;
    n++;
    tanggal = hitungKejadianKe(aturan, tanggalMulaiSeri, n);

    // Safety limit
    if (n > 10000) {
      break;
    }
  }

  return count;
}

/**
 * Validasi apakah tanggal adalah kejadian valid dalam seri
 *
 * @param aturan Aturan pengulangan
 * @param tanggalMulaiSeri Jangkar tanggal
 * @param tanggal Tanggal yang dicek
 * @returns true jika tanggal adalah kejadian valid
 */
export function adalahKejadianValid(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  tanggal: string
): boolean {
  if (tanggal < tanggalMulaiSeri) {
    return false;
  }

  // Cari kejadian yang cocok
  let n = 1;
  let tanggalKejadian: string | null = tanggalMulaiSeri;

  while (tanggalKejadian && tanggalLessOrEqual(tanggalKejadian, tanggal)) {
    if (tanggalKejadian === tanggal) {
      return true;
    }
    n++;
    tanggalKejadian = hitungKejadianKe(aturan, tanggalMulaiSeri, n);

    // Safety limit
    if (n > 10000) {
      break;
    }
  }

  return false;
}