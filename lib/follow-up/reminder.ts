/**
 * Helper murni untuk perhitungan Schedule (Today / Tomorrow / This Week)
 * dan jadwal pengingat (Remind) berbasis zona waktu WITA (UTC+8).
 */

export const OPSI_REMINDER_TODO = [
  "none",
  "on_day",
  "1_day_before",
  "2_days_before",
  "1_week_before",
] as const;

export type OpsiReminderTodo = (typeof OPSI_REMINDER_TODO)[number];

export const LABEL_REMINDER_TODO: Record<OpsiReminderTodo, string> = {
  none: "Tidak ada",
  on_day: "Di hari acara (09:00)",
  "1_day_before": "1 hari sebelum (09:00)",
  "2_days_before": "2 hari sebelum (09:00)",
  "1_week_before": "1 minggu sebelum (09:00)",
};

export const LABEL_REMINDER_SINGKAT: Record<OpsiReminderTodo, string> = {
  none: "None",
  on_day: "Hari H",
  "1_day_before": "H-1",
  "2_days_before": "H-2",
  "1_week_before": "H-7",
};

const OFFSET_HARI_REMINDER: Record<Exclude<OpsiReminderTodo, "none">, number> = {
  on_day: 0,
  "1_day_before": -1,
  "2_days_before": -2,
  "1_week_before": -7,
};

/**
 * Geser tanggal YYYY-MM-DD sebanyak `deltaHari` hari secara presisi (UTC calendar math).
 */
export function tambahHariIso(tanggalYmd: string, deltaHari: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggalYmd);
  if (!match) return tanggalYmd;
  const tahun = Number(match[1]);
  const bulan = Number(match[2]) - 1;
  const hari = Number(match[3]);
  const dt = new Date(Date.UTC(tahun, bulan, hari + deltaHari));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Hitung timestamp UTC ISO (`remind_at`) dari konfigurasi tanggal + waktu + opsi reminder.
 * Zona waktu acuan: WITA (+08:00).
 * - Jika `opsiReminder === "none"` atau belum ada tanggal dasar (`tanggalMulai ?? tenggat`), kembalikan `null`.
 * - Untuk `on_day` dengan `sertakanWaktu === true` dan `waktuMulai` valid (`HH:MM`),
 *   pengingat disetel pada jam `waktuMulai` WITA.
 * - Selain itu, pengingat disetel pada `09:00` WITA di hari sesuai offset.
 */
export function hitungRemindAtWita(input: {
  tanggalMulai?: string | null;
  tenggat?: string | null;
  sertakanWaktu?: boolean;
  waktuMulai?: string | null;
  opsiReminder?: OpsiReminderTodo | null;
}): string | null {
  const opsi = input.opsiReminder ?? "none";
  if (opsi === "none") return null;

  const tanggalDasar = input.tanggalMulai || input.tenggat || null;
  if (!tanggalDasar || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalDasar)) {
    return null;
  }

  const offset = OFFSET_HARI_REMINDER[opsi];
  const tanggalTarget = tambahHariIso(tanggalDasar, offset);

  const jamValid =
    opsi === "on_day" &&
    input.sertakanWaktu &&
    input.waktuMulai &&
    /^([01]\d|2[0-3]):([0-5]\d)$/.test(input.waktuMulai)
      ? input.waktuMulai
      : "09:00";

  const dt = new Date(`${tanggalTarget}T${jamValid}:00+08:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

/**
 * Hitung jam selesai (+1 jam dari jam mulai, maksimal 23:59) untuk sinkronisasi ke tabel `kegiatan`.
 */
export function hitungJamSelesai(jamMulai: string | null | undefined): {
  jamMulai: string;
  jamSelesai: string;
} {
  const valid =
    jamMulai && /^([01]\d|2[0-3]):([0-5]\d)$/.test(jamMulai)
      ? jamMulai
      : "09:00";
  const [hh, mm] = valid.split(":").map(Number);
  const totalMenit = hh * 60 + mm;
  const selesaiMenit = Math.min(23 * 60 + 59, totalMenit + 60);
  const sHh = String(Math.floor(selesaiMenit / 60)).padStart(2, "0");
  const sMm = String(selesaiMenit % 60).padStart(2, "0");
  const jamSelesai =
    selesaiMenit > totalMenit ? `${sHh}:${sMm}` : "23:59";

  return {
    jamMulai: totalMenit >= 23 * 60 + 59 ? "23:00" : valid,
    jamSelesai,
  };
}

/**
 * Cek apakah sebuah item To-Do masuk ke filter tab Schedule (`today` / `tomorrow` / `this_week`).
 */
export function termasukJadwal(
  item: {
    tanggal_mulai?: string | null;
    tanggal_akhir?: string | null;
    tenggat?: string | null;
  },
  tab: "today" | "tomorrow" | "this_week",
  hariIniWita: string
): boolean {
  const mulai = item.tanggal_mulai || item.tenggat || null;
  if (!mulai) return false;
  const akhir =
    item.tanggal_akhir && item.tanggal_akhir >= mulai
      ? item.tanggal_akhir
      : mulai;

  if (tab === "today") {
    return mulai <= hariIniWita && akhir >= hariIniWita;
  }

  const besok = tambahHariIso(hariIniWita, 1);
  if (tab === "tomorrow") {
    return mulai <= besok && akhir >= besok;
  }

  // this_week: rentang hari ini s.d. +6 hari ke depan (7 hari inklusif)
  const akhirMinggu = tambahHariIso(hariIniWita, 6);
  return mulai <= akhirMinggu && akhir >= hariIniWita;
}
