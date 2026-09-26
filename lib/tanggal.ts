/**
 * Utilitas tanggal untuk Re:Form
 * Menggunakan date-fns dengan locale Indonesia
 */

import { format, formatDistanceToNow, parseISO, isValid } from "date-fns";
import { id } from "date-fns/locale";

/**
 * Format tanggal ke format Indonesia
 * Contoh: "Senin, 27 September 2026"
 */
export function formatTanggalIndonesia(tanggal: string | Date | null | undefined): string {
  if (!tanggal) return "-";

  const date = typeof tanggal === "string" ? parseISO(tanggal) : tanggal;

  if (!isValid(date)) return "-";

  return format(date, "EEEE, d MMMM yyyy", { locale: id });
}

/**
 * Format tanggal singkat
 * Contoh: "27 Sep 2026"
 */
export function formatTanggalSingkat(tanggal: string | Date | null | undefined): string {
  if (!tanggal) return "-";

  const date = typeof tanggal === "string" ? parseISO(tanggal) : tanggal;

  if (!isValid(date)) return "-";

  return format(date, "d MMM yyyy", { locale: id });
}

/**
 * Format tanggal untuk input datetime-local
 * Contoh: "2026-09-27"
 */
export function formatTanggalInput(tanggal: string | Date | null | undefined): string {
  if (!tanggal) return "";

  const date = typeof tanggal === "string" ? parseISO(tanggal) : tanggal;

  if (!isValid(date)) return "";

  return format(date, "yyyy-MM-dd");
}

/**
 * Format tanggal dengan waktu
 * Contoh: "27 Sep 2026, 10:30"
 */
export function formatTanggalWaktu(tanggal: string | Date | null | undefined): string {
  if (!tanggal) return "-";

  const date = typeof tanggal === "string" ? parseISO(tanggal) : tanggal;

  if (!isValid(date)) return "-";

  return format(date, "d MMM yyyy, HH:mm", { locale: id });
}

/**
 * Relative time (time ago)
 * Contoh: "2 jam yang lalu", "3 hari yang lalu"
 */
export function waktuYangLalu(tanggal: string | Date | null | undefined): string {
  if (!tanggal) return "-";

  const date = typeof tanggal === "string" ? parseISO(tanggal) : tanggal;

  if (!isValid(date)) return "-";

  return formatDistanceToNow(date, { addSuffix: true, locale: id });
}

/**
 * Parse tanggal dari input
 * Contoh: "2026-09-27" -> Date
 */
export function parseTanggal(tanggal: string): Date | null {
  if (!tanggal) return null;

  const date = parseISO(tanggal);
  return isValid(date) ? date : null;
}

/**
 * Validasi: tanggal selesai tidak boleh sebelum tanggal mulai
 */
export function validasiTanggal(tanggalMulai: string, tanggalSelesai: string): boolean {
  const mulai = parseTanggal(tanggalMulai);
  const selesai = parseTanggal(tanggalSelesai);

  if (!mulai || !selesai) return false;

  return selesai >= mulai;
}
