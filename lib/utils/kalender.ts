"use client";

/**
 * Konversi data kegiatan database ke format FullCalendar Event
 */

import { RRule } from "rrule";
import type { Kegiatan, KejadianKegiatan } from "@/lib/schemas/kegiatan";
import {
  FREKUENSI_RRULE,
  HARI_KE_RRULE,
} from "@/lib/schemas/kegiatan";

/**
 * Mapping frekuensi Indonesia ke RRule
 */
const FREQ_MAP: Record<string, typeof RRule.DAILY | typeof RRule.WEEKLY | typeof RRule.MONTHLY | typeof RRule.YEARLY> = {
  harian: RRule.DAILY,
  mingguan: RRule.WEEKLY,
  bulanan: RRule.MONTHLY,
  tahunan: RRule.YEARLY,
};

/**
 * Format tanggal lokal YYYY-MM-DD (tanpa timezone issue)
 */
function formatTanggalLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format datetime untuk exdate dengan jam
 */
function formatDateTimeExdate(tanggal: string, jamMulai: string): string {
  return `${tanggal}T${jamMulai}:00`;
}

/**
 * Konversi kegiatan database ke FullCalendar event
 */
export function konversiKegiatanKeEvent(kegiatan: Kegiatan) {
  const durasi = hitungDurasi(kegiatan.jam_mulai, kegiatan.jam_selesai);

  // kegiatan tunggal
  if (!kegiatan.berulang) {
    return [
      {
        id: kegiatan.id.toString(),
        title: kegiatan.nama,
        start: `${kegiatan.tanggal}T${kegiatan.jam_mulai}`,
        end: `${kegiatan.tanggal}T${kegiatan.jam_selesai}`,
        extendedProps: {
          id: kegiatan.id,
          idInduk: null,
          judul: kegiatan.nama,
          deskripsi: kegiatan.deskripsi,
          jamMulai: kegiatan.jam_mulai,
          jamSelesai: kegiatan.jam_selesai,
          jenis: kegiatan.jenis,
          lokasi: kegiatan.lokasi,
          linkOnline: kegiatan.link_online,
          isOverride: false,
          berulang: false,
        },
        backgroundColor: kegiatan.jenis === "offline" ? "#3b82f6" : "#22c55e",
        borderColor: kegiatan.jenis === "offline" ? "#3b82f6" : "#22c55e",
      },
    ];
  }

  // Kegiatan berulang
  const rruleOptions: Partial<ConstructorParameters<typeof RRule>[0]> = {
    freq: FREQ_MAP[kegiatan.frekuensi!],
    interval: kegiatan.interval_ulang ?? 1,
    dtstart: new Date(`${kegiatan.tanggal}T${kegiatan.jam_mulai}`),
  };

  // Byweekday untuk mingguan
  if (kegiatan.frekuensi === "mingguan" && kegiatan.hari_minggu?.length) {
    rruleOptions.byweekday = kegiatan.hari_minggu.map((hari) => HARI_KE_RRULE[hari]);
  }

  // Batas akhir
  if (kegiatan.berakhir_pada) {
    // Set until ke akhir hari
    const untilDate = new Date(kegiatan.berakhir_pada);
    untilDate.setHours(23, 59, 59, 999);
    rruleOptions.until = untilDate;
  } else if (kegiatan.jumlah_kejadian) {
    rruleOptions.count = kegiatan.jumlah_kejadian;
  }

  // Apply pengecualian - konversi manual dengan filter
  const exdates: Date[] = [];
  if (kegiatan.pengecualian?.length) {
    kegiatan.pengecualian.forEach((d) => {
      const date = new Date(d);
      date.setHours(0, 0, 0, 0);
      exdates.push(date);
    });
  }

  const rule = new RRule(rruleOptions);

  const allDates = rule.all();

  // Filter out exdates
  const filteredDates = allDates.filter((date) => {
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    return !exdates.some(
      (ex) => ex.getTime() === dateOnly.getTime()
    );
  });

  const events = filteredDates.map((date) => {
    const tanggalStr = formatTanggalLocal(date);
    return {
      id: `${kegiatan.id}_${tanggalStr}`,
      title: kegiatan.nama,
      start: `${tanggalStr}T${kegiatan.jam_mulai}`,
      end: `${tanggalStr}T${kegiatan.jam_selesai}`,
      extendedProps: {
        id: kegiatan.id,
        idInduk: null,
        judul: kegiatan.nama,
        deskripsi: kegiatan.deskripsi,
        jamMulai: kegiatan.jam_mulai,
        jamSelesai: kegiatan.jam_selesai,
        jenis: kegiatan.jenis,
        lokasi: kegiatan.lokasi,
        linkOnline: kegiatan.link_online,
        isOverride: false,
        berulang: kegiatan.berulang,
      },
      backgroundColor: kegiatan.jenis === "offline" ? "#3b82f6" : "#22c55e",
      borderColor: kegiatan.jenis === "offline" ? "#3b82f6" : "#22c55e",
    };
  });

  return events;
}

/**
 * Konversi override ke event
 */
export function konversiOverrideKeEvent(kegiatan: Kegiatan) {
  if (kegiatan.induk_id === null) return [];

  return [
    {
      id: kegiatan.id.toString(),
      title: kegiatan.nama,
      start: `${kegiatan.tanggal}T${kegiatan.jam_mulai}`,
      end: `${kegiatan.tanggal}T${kegiatan.jam_selesai}`,
      extendedProps: {
        id: kegiatan.id,
        idInduk: kegiatan.induk_id,
        judul: kegiatan.nama,
        deskripsi: kegiatan.deskripsi,
        jamMulai: kegiatan.jam_mulai,
        jamSelesai: kegiatan.jam_selesai,
        jenis: kegiatan.jenis,
        lokasi: kegiatan.lokasi,
        linkOnline: kegiatan.link_online,
        isOverride: true,
        berulang: false,
      },
      backgroundColor: kegiatan.jenis === "offline" ? "#f97316" : "#eab308",
      borderColor: kegiatan.jenis === "offline" ? "#f97316" : "#eab308",
    },
  ];
}

/**
 * Konversi semua kegiatan ke events FullCalendar
 */
export function konversiSemuaKegiatanKeEvents(kegiatanList: Kegiatan[]): any[] {
  const events: any[] = [];

  for (const kegiatan of kegiatanList) {
    if (kegiatan.induk_id !== null) {
      // Override
      events.push(...konversiOverrideKeEvent(kegiatan));
    } else {
      // kegiatan normal atau induk berulang
      events.push(...konversiKegiatanKeEvent(kegiatan));
    }
  }

  return events;
}

/**
 * Hitung durasi dalam format HH:MM:SS
 */
function hitungDurasi(jamMulai: string, jamSelesai: string): string {
  const [startH, startM] = jamMulai.split(":").map(Number);
  const [endH, endM] = jamSelesai.split(":").map(Number);

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const durationMinutes = endMinutes - startMinutes;

  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}

/**
 * Filter kejadian berdasarkan tanggal
 */
export function filterKejadianPerHari(
  events: any[],
  tanggal: string
): KejadianKegiatan[] {
  return events
    .filter((event) => {
      const eventDate = event.start.split("T")[0];
      return eventDate === tanggal;
    })
    .map((event) => ({
      id: event.extendedProps.id,
      idInduk: event.extendedProps.idInduk,
      judul: event.extendedProps.judul,
      deskripsi: event.extendedProps.deskripsi,
      tanggal: event.start.split("T")[0],
      jamMulai: event.extendedProps.jamMulai,
      jamSelesai: event.extendedProps.jamSelesai,
      jenis: event.extendedProps.jenis,
      lokasi: event.extendedProps.lokasi,
      linkOnline: event.extendedProps.linkOnline,
      isOverride: event.extendedProps.isOverride,
    }));
}
