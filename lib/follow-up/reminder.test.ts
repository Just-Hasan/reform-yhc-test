import { describe, expect, it } from "vitest";
import {
  hitungJamSelesai,
  hitungRemindAtWita,
  tambahHariIso,
  termasukJadwal,
} from "./reminder";

describe("reminder helper (WITA UTC+8)", () => {
  it("mengembalikan null jika opsi none atau tanggal kosong", () => {
    expect(
      hitungRemindAtWita({ tanggalMulai: "2026-12-29", opsiReminder: "none" })
    ).toBeNull();
    expect(
      hitungRemindAtWita({ tanggalMulai: null, tenggat: null, opsiReminder: "on_day" })
    ).toBeNull();
  });

  it("menghitung on_day default pukul 09:00 WITA = 01:00 UTC", () => {
    const iso = hitungRemindAtWita({
      tanggalMulai: "2026-12-29",
      opsiReminder: "on_day",
    });
    expect(iso).toBe("2026-12-29T01:00:00.000Z");
  });

  it("menghormati waktu_mulai WITA ketika sertakanWaktu aktif pada on_day", () => {
    const iso = hitungRemindAtWita({
      tanggalMulai: "2026-12-29",
      sertakanWaktu: true,
      waktuMulai: "14:30",
      opsiReminder: "on_day",
    });
    expect(iso).toBe("2026-12-29T06:30:00.000Z");
  });

  it("menghitung 1_day_before, 2_days_before, dan 1_week_before lintas batas bulan", () => {
    expect(
      hitungRemindAtWita({
        tanggalMulai: "2027-01-01",
        opsiReminder: "1_day_before",
      })
    ).toBe("2026-12-31T01:00:00.000Z");

    expect(
      hitungRemindAtWita({
        tanggalMulai: "2027-01-01",
        opsiReminder: "2_days_before",
      })
    ).toBe("2026-12-30T01:00:00.000Z");

    expect(
      hitungRemindAtWita({
        tanggalMulai: "2027-01-05",
        opsiReminder: "1_week_before",
      })
    ).toBe("2026-12-29T01:00:00.000Z");
  });

  it("menggunakan tenggat sebagai fallback bila tanggalMulai kosong", () => {
    expect(
      hitungRemindAtWita({
        tanggalMulai: null,
        tenggat: "2026-12-30",
        opsiReminder: "1_day_before",
      })
    ).toBe("2026-12-29T01:00:00.000Z");
  });

  it("memfilter jadwal Today, Tomorrow, dan This week dengan akurat", () => {
    const hariIni = "2026-12-27";
    expect(
      termasukJadwal({ tanggal_mulai: "2026-12-27" }, "today", hariIni)
    ).toBe(true);
    expect(
      termasukJadwal({ tanggal_mulai: "2026-12-28" }, "today", hariIni)
    ).toBe(false);
    expect(
      termasukJadwal({ tanggal_mulai: "2026-12-28" }, "tomorrow", hariIni)
    ).toBe(true);
    expect(
      termasukJadwal(
        { tanggal_mulai: "2026-12-26", tanggal_akhir: "2026-12-29" },
        "tomorrow",
        hariIni
      )
    ).toBe(true);
    expect(
      termasukJadwal({ tanggal_mulai: "2027-01-02" }, "this_week", hariIni)
    ).toBe(true);
    expect(
      termasukJadwal({ tanggal_mulai: "2027-01-05" }, "this_week", hariIni)
    ).toBe(false);
  });

  it("menghitung jam selesai valid untuk kalender kegiatan", () => {
    expect(hitungJamSelesai("09:00")).toEqual({
      jamMulai: "09:00",
      jamSelesai: "10:00",
    });
    expect(hitungJamSelesai("23:30")).toEqual({
      jamMulai: "23:30",
      jamSelesai: "23:59",
    });
    expect(tambahHariIso("2026-12-31", 1)).toBe("2027-01-01");
  });
});
