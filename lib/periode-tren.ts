/**
 * Periode grafik tren.
 *
 * Modul ini client-safe (tanpa dependensi server) supaya seluruh perhitungan
 * tren bisa dijalankan di browser: mengganti periode tidak perlu reload halaman.
 */

export const PERIODE_TREN = [
  "hari_ini",
  "minggu_ini",
  "bulan_ini",
  "bulan_tertentu",
  "enam_bulan",
] as const;

export type PeriodeTren = (typeof PERIODE_TREN)[number];

export const LABEL_PERIODE_TREN: Record<PeriodeTren, string> = {
  hari_ini: "Hari Ini",
  minggu_ini: "Minggu Ini",
  bulan_ini: "Bulan Ini",
  bulan_tertentu: "Bulan Tertentu",
  enam_bulan: "6 Bulan Terakhir",
};

const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const NAMA_HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const formatterWITA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Makassar",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

const formatterBulan = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Makassar",
  year: "numeric",
  month: "2-digit",
});

/**
 * Pecah timestamp menjadi bagian tanggal/jam dalam zona waktu WITA.
 */
export function bagianWITA(nilai: string): {
  tanggal: string;
  bulan: string;
  jam: string;
} {
  const parts = formatterWITA.formatToParts(new Date(nilai));
  const ambil = (tipe: string) =>
    parts.find((bagian) => bagian.type === tipe)?.value ?? "";

  const tahun = ambil("year");
  const bulan = ambil("month");
  const hari = ambil("day");

  return {
    tanggal: `${tahun}-${bulan}-${hari}`,
    bulan: `${tahun}-${bulan}`,
    jam: ambil("hour"),
  };
}

/**
 * Kunci bulan berjalan (YYYY-MM) dalam zona waktu WITA.
 */
export function kunciBulanSekarang(): string {
  return formatterBulan.format(new Date()).slice(0, 7);
}

/**
 * Geser kunci bulan sebanyak `jumlah` bulan (boleh negatif).
 */
export function geserBulan(kunci: string, jumlah: number): string {
  const [tahun, bulan] = kunci.split("-").map(Number);
  const d = new Date(Date.UTC(tahun, bulan - 1 + jumlah, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Susun daftar bucket (sumbu X) sesuai periode yang dipilih.
 */
export function susunBucket(
  periode: PeriodeTren,
  bulanTertentu?: string
): { key: string; label: string }[] {
  const bagianSekarang = bagianWITA(new Date().toISOString());
  const hariIni = bagianSekarang.tanggal;

  if (periode === "hari_ini") {
    return Array.from({ length: 24 }, (_, jam) => ({
      key: `${hariIni}T${String(jam).padStart(2, "0")}`,
      label: String(jam).padStart(2, "0"),
    }));
  }

  if (periode === "minggu_ini") {
    // Minggu berjalan dimulai hari Senin (dihitung dari tanggal WITA)
    const tanggalWITA = new Date(
      Date.UTC(
        Number(hariIni.slice(0, 4)),
        Number(hariIni.slice(5, 7)) - 1,
        Number(hariIni.slice(8, 10))
      )
    );
    const hariDalamMinggu = (tanggalWITA.getUTCDay() + 6) % 7;

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        Date.UTC(
          Number(hariIni.slice(0, 4)),
          Number(hariIni.slice(5, 7)) - 1,
          Number(hariIni.slice(8, 10)) - hariDalamMinggu + i
        )
      );
      return { key: d.toISOString().slice(0, 10), label: NAMA_HARI[i] };
    });
  }

  if (periode === "bulan_ini" || periode === "bulan_tertentu") {
    const kunci =
      periode === "bulan_ini" ? bagianSekarang.bulan : bulanTertentu;

    if (!kunci || !/^\d{4}-\d{2}$/.test(kunci)) return [];

    const [tahun, bulan] = kunci.split("-").map(Number);
    const jumlahHari = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();

    return Array.from({ length: jumlahHari }, (_, i) => ({
      key: `${kunci}-${String(i + 1).padStart(2, "0")}`,
      label: String(i + 1),
    }));
  }

  // enam_bulan
  const bulanBerjalan = kunciBulanSekarang();
  return Array.from({ length: 6 }, (_, i) => {
    const kunci = geserBulan(bulanBerjalan, i - 5);
    return { key: kunci, label: NAMA_BULAN[Number(kunci.slice(5, 7)) - 1] };
  });
}

/** Data pekerjaan minimal untuk perhitungan tren. */
export type BarisTren = {
  dibuat_di: string;
  hasil: string | null;
};

/** Satu titik pada grafik tren. */
export type TitikTren = {
  key: string;
  label: string;
  total: number;
  selesai: number;
};

/**
 * Hitung tren pekerjaan dan pekerjaan selesai untuk periode tertentu.
 */
export function hitungTren(
  baris: BarisTren[],
  periode: PeriodeTren,
  bulanTertentu?: string
): TitikTren[] {
  const bucket = susunBucket(periode, bulanTertentu);
  const kunciValid = new Set(bucket.map((item) => item.key));

  const totalPerBucket = new Map<string, number>();
  const selesaiPerBucket = new Map<string, number>();

  for (const item of baris) {
    const bagian = bagianWITA(item.dibuat_di);

    const key =
      periode === "hari_ini"
        ? `${bagian.tanggal}T${bagian.jam}`
        : periode === "enam_bulan"
          ? bagian.bulan
          : bagian.tanggal;

    if (!kunciValid.has(key)) continue;

    totalPerBucket.set(key, (totalPerBucket.get(key) ?? 0) + 1);
    if (item.hasil === "selesai") {
      selesaiPerBucket.set(key, (selesaiPerBucket.get(key) ?? 0) + 1);
    }
  }

  return bucket.map((item) => ({
    key: item.key,
    label: item.label,
    total: totalPerBucket.get(item.key) ?? 0,
    selesai: selesaiPerBucket.get(item.key) ?? 0,
  }));
}
