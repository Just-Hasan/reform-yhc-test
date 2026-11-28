/**
 * Shared utilities untuk Pengulangan di Edge Function (Deno)
 * Copy dari lib/pengulangan dengan penyesuaian untuk Deno
 */

// ============================================================
// Types (inline untuk Deno compatibility)
// ============================================================

export type Frekuensi = "harian" | "mingguan" | "bulanan" | "tahunan";

export interface AturanSeri {
  frekuensi: Frekuensi;
  interval_ulang: number;
  hari_minggu?: string[];
  berakhir_pada?: string;
  jumlah_kejadian?: number;
}

export interface TemplateTahap {
  nama: string;
  urutan: number;
  selisih_mulai: number | null;
  selisih_tanggal: number | null;
}

// ============================================================
// Zona Waktu
// ============================================================

const WITA_ZONE = "Asia/Makassar";

export function tanggalHariIniWita(): string {
  const now = new Date();
  const options: Intl.DateTimeFormatOptions = {
    timeZone: WITA_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  };
  // Format: en-CA gives YYYY-MM-DD
  const formatter = new Intl.DateTimeFormat("en-CA", options);
  return formatter.format(now);
}

function parseTanggalWita(tanggalStr: string): Date {
  const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
  return new Date(tahun, bulan - 1, hari);
}

function formatTanggalWita(date: Date): string {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, "0");
  const hari = String(date.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

export function tambahHari(tanggalStr: string, hari: number): string {
  const date = parseTanggalWita(tanggalStr);
  date.setDate(date.getDate() + hari);
  return formatTanggalWita(date);
}

export function tanggalLessOrEqual(t1: string, t2: string): boolean {
  return t1 <= t2;
}

export function tanggalLessThan(t1: string, t2: string): boolean {
  return t1 < t2;
}

export function jumlahHariBulan(tahun: number, bulan: number): number {
  return new Date(tahun, bulan, 0).getDate();
}

export function isKabisat(tahun: number): boolean {
  return (tahun % 4 === 0 && tahun % 100 !== 0) || tahun % 400 === 0;
}

const HARI_RRULE: Record<string, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

// ============================================================
// Perhitungan Kejadian
// ============================================================

export function hitungKejadianBerikutnya(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  setelahTanggal: string
): string | null {
  let kejadian = 1;
  let tanggal: string | null = tanggalMulaiSeri;

  while (tanggal && tanggalLessOrEqual(tanggal, setelahTanggal)) {
    tanggal = hitungKejadianKe(aturan, tanggalMulaiSeri, kejadian + 1);
    kejadian++;
  }

  if (tanggal === null) {
    return null;
  }

  if (aturan.berakhir_pada && tanggal > aturan.berakhir_pada) {
    return null;
  }

  if (aturan.jumlah_kejadian && kejadian > aturan.jumlah_kejadian) {
    return null;
  }

  return tanggal;
}

export function hitungKejadianKe(
  aturan: AturanSeri,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  if (n <= 1) {
    return tanggalMulaiSeri;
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
      return hitungKejadianBulanan(aturan.interval_ulang, tanggalMulaiSeri, n);
    case "tahunan":
      return hitungKejadianTahunan(aturan.interval_ulang, tanggalMulaiSeri, n);
    default:
      return null;
  }
}

function hitungKejadianHarian(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const selisih = interval * (n - 1);
  return tambahHari(tanggalMulaiSeri, selisih);
}

function hitungKejadianMingguan(
  interval: number,
  hariMinggu: string[],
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

function hitungKejadianBulanan(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const jangkar = parseTanggalWita(tanggalMulaiSeri);
  const hariJangkar = jangkar.getDate();
  const bulanJangkar = jangkar.getMonth();
  const tahunJangkar = jangkar.getFullYear();

  // Hitung bulan target
  const totalBulan = interval * (n - 1);
  let targetTahun = tahunJangkar;
  let targetBulan = bulanJangkar + totalBulan;

  while (targetBulan >= 12) {
    targetBulan -= 12;
    targetTahun++;
  }

  // Clamp ke tanggal maksimal di bulan target
  const maxHari = jumlahHariBulan(targetTahun, targetBulan + 1);
  const hariFix = Math.min(hariJangkar, maxHari);

  return formatTanggalWita(new Date(targetTahun, targetBulan, hariFix));
}

function hitungKejadianTahunan(
  interval: number,
  tanggalMulaiSeri: string,
  n: number
): string | null {
  const jangkar = parseTanggalWita(tanggalMulaiSeri);
  const hariJangkar = jangkar.getDate();
  const bulanJangkar = jangkar.getMonth();

  const tahunBaru = jangkar.getFullYear() + interval * (n - 1);
  let tanggal = new Date(tahunBaru, bulanJangkar, hariJangkar);

  // Handle 29 Feb di non-kabisat
  if (hariJangkar === 29 && bulanJangkar === 1) {
    if (!isKabisat(tahunBaru)) {
      tanggal = new Date(tahunBaru, 1, 28);
    }
  }

  return formatTanggalWita(tanggal);
}
