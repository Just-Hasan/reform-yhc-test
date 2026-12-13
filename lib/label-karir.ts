/**
 * Label dan formatter bersama untuk halaman publik karir.
 */

export const NAMA_ORGANISASI = "Yayasan Hasnur Centre";

export const LOGO_ORGANISASI = {
  src: "/gambar/Logo%20Yayasan%20Hasnur%20Center_1.png",
  lebar: 868,
  tinggi: 321,
};

export const LABEL_JENIS_KONTRAK: Record<string, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  kontrak: "Kontrak",
  magang: "Magang",
};

export const LABEL_MODEL_KERJA: Record<string, string> = {
  wfo: "Di kantor (WFO)",
  wfh: "Jarak jauh (WFH)",
  hybrid: "Hybrid",
};

export const LABEL_TINGKAT: Record<string, string> = {
  entry: "Entry Level",
  associate: "Associate",
  mid_senior: "Mid-Senior",
  direktur: "Director",
};

/** Ambil label, jatuh ke nilai mentah bila tidak dikenal. */
export function label(peta: Record<string, string>, nilai: string): string {
  return peta[nilai] ?? nilai;
}

/** Format nominal rupiah ringkas: 4500000 → "Rp4,5 jt". */
export function formatGajiRingkas(nominal: number): string {
  if (nominal >= 1_000_000) {
    const juta = nominal / 1_000_000;
    return `Rp${juta.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  }
  return `Rp${nominal.toLocaleString("id-ID")}`;
}

/** Format nominal rupiah penuh: 4500000 → "Rp 4.500.000". */
export function formatGajiPenuh(nominal: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

/** Rentang gaji, atau null bila tidak ditampilkan. */
export function rentangGaji(
  lowongan: {
    tampilkan_gaji: boolean;
    gaji_min: number | null;
    gaji_maks: number | null;
  },
  format: (n: number) => string = formatGajiRingkas
): string | null {
  if (!lowongan.tampilkan_gaji) return null;
  const { gaji_min: min, gaji_maks: maks } = lowongan;
  if (min && maks) return `${format(min)} – ${format(maks)}`;
  if (min) return `Mulai ${format(min)}`;
  if (maks) return `Hingga ${format(maks)}`;
  return null;
}

/** Format tanggal (YYYY-MM-DD) dalam WITA. */
export function formatTanggalWita(
  tanggal: string,
  bulan: "short" | "long" = "long"
): string {
  return new Date(tanggal).toLocaleDateString("id-ID", {
    timeZone: "Asia/Makassar",
    day: "numeric",
    month: bulan,
    year: "numeric",
  });
}

/** Sisa hari hingga tanggal berakhir (WITA). 0 = hari ini. */
export function sisaHari(berakhirPada: string): number {
  const hariIni = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const selisih =
    Date.parse(berakhirPada.slice(0, 10)) - Date.parse(hariIni);
  return Math.round(selisih / 86_400_000);
}

/** Teks tenggat yang manusiawi. */
export function teksTenggat(berakhirPada: string | null): {
  teks: string;
  mendesak: boolean;
} {
  if (!berakhirPada) return { teks: "Tanpa batas waktu", mendesak: false };
  const sisa = sisaHari(berakhirPada);
  if (sisa <= 0) return { teks: "Ditutup hari ini", mendesak: true };
  if (sisa === 1) return { teks: "Ditutup besok", mendesak: true };
  if (sisa <= 7) return { teks: `Ditutup ${sisa} hari lagi`, mendesak: true };
  return {
    teks: `Hingga ${formatTanggalWita(berakhirPada, "short")}`,
    mendesak: false,
  };
}
