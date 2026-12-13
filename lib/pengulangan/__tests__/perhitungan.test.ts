/**
 * Unit tests untuk fungsi perhitungan pengulangan
 * Run: npx vitest
 */

import { describe, it, expect } from "vitest";
import {
  hitungKejadianBerikutnya,
  hitungKejadianKe,
  hitungJumlahKejadianSampai,
  adalahKejadianValid,
  tambahHari,
  tanggalLessOrEqual,
  tanggalLessThan,
  isKabisat,
  jumlahHariBulan,
  formatAturan,
} from "../index";

// Tipe aturan diambil langsung dari parameter fungsi, jadi selalu sinkron
// dengan skema (termasuk union "mo" | "tu" | "we" | "th" | "fr" | "sa" | "su").
type AturanPengulangan = Parameters<typeof hitungKejadianKe>[0];

describe("Zone Waktu Helper", () => {
  describe("tambahHari", () => {
    it("harus tambah hari dengan benar", () => {
      expect(tambahHari("2024-01-01", 1)).toBe("2024-01-02");
      expect(tambahHari("2024-01-01", 7)).toBe("2024-01-08");
      expect(tambahHari("2024-01-01", 31)).toBe("2024-02-01");
    });

    it("harus handle pergantian bulan dengan benar", () => {
      expect(tambahHari("2024-01-31", 1)).toBe("2024-02-01");
      expect(tambahHari("2024-02-28", 1)).toBe("2024-02-29"); // kabisat
      expect(tambahHari("2024-12-31", 1)).toBe("2025-01-01");
    });

    it("harus bisa mengurangi hari (negatif)", () => {
      expect(tambahHari("2024-01-15", -5)).toBe("2024-01-10");
      expect(tambahHari("2024-03-01", -1)).toBe("2024-02-29"); // kabisat
    });
  });

  describe("tanggalLessOrEqual", () => {
    it("harus bandingkan dengan benar", () => {
      expect(tanggalLessOrEqual("2024-01-01", "2024-01-01")).toBe(true);
      expect(tanggalLessOrEqual("2024-01-01", "2024-01-02")).toBe(true);
      expect(tanggalLessOrEqual("2024-01-02", "2024-01-01")).toBe(false);
    });
  });

  describe("tanggalLessThan", () => {
    it("harus bandingkan dengan benar", () => {
      expect(tanggalLessThan("2024-01-01", "2024-01-01")).toBe(false);
      expect(tanggalLessThan("2024-01-01", "2024-01-02")).toBe(true);
      expect(tanggalLessThan("2024-01-02", "2024-01-01")).toBe(false);
    });
  });

  describe("isKabisat", () => {
    it("harus identifikasi tahun kabisat dengan benar", () => {
      expect(isKabisat(2024)).toBe(true); // kabisat
      expect(isKabisat(2023)).toBe(false); // bukan kabisat
      expect(isKabisat(2000)).toBe(true); // kabisat (400 tahun)
      expect(isKabisat(1900)).toBe(false); // bukan kabisat (100 tahun)
    });
  });

  describe("jumlahHariBulan", () => {
    it("harus kembalikan jumlah hari yang benar", () => {
      expect(jumlahHariBulan(2024, 1)).toBe(31); // Januari
      expect(jumlahHariBulan(2024, 2)).toBe(29); // Februari kabisat
      expect(jumlahHariBulan(2023, 2)).toBe(28); // Februari non-kabisat
      expect(jumlahHariBulan(2024, 4)).toBe(30); // April
      expect(jumlahHariBulan(2024, 6)).toBe(30); // Juni
    });
  });
});

describe("Hitung Kejadian Harian", () => {
  it("harus hitung kejadian harian setiap hari", () => {
    const aturan = { frekuensi: "harian" as const, interval_ulang: 1 };

    expect(hitungKejadianKe(aturan, "2024-01-01", 1)).toBe("2024-01-01");
    expect(hitungKejadianKe(aturan, "2024-01-01", 2)).toBe("2024-01-02");
    expect(hitungKejadianKe(aturan, "2024-01-01", 7)).toBe("2024-01-07");
    expect(hitungKejadianKe(aturan, "2024-01-01", 31)).toBe("2024-01-31");
  });

  it("harus hitung kejadian harian setiap 2 hari", () => {
    const aturan = { frekuensi: "harian" as const, interval_ulang: 2 };

    expect(hitungKejadianKe(aturan, "2024-01-01", 1)).toBe("2024-01-01");
    expect(hitungKejadianKe(aturan, "2024-01-01", 2)).toBe("2024-01-03");
    expect(hitungKejadianKe(aturan, "2024-01-01", 3)).toBe("2024-01-05");
    expect(hitungKejadianKe(aturan, "2024-01-01", 5)).toBe("2024-01-09");
  });

  it("harus hitung kejadian berikutnya dengan benar", () => {
    const aturan = { frekuensi: "harian" as const, interval_ulang: 1 };

    // Setelah 2024-01-05, berikutnya 2024-01-06
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-05")).toBe("2024-01-06");

    // Setelah 2024-01-31, berikutnya 2024-02-01
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-31")).toBe("2024-02-01");
  });
});

describe("Hitung Kejadian Bulanan", () => {
  it("harus handle tanggal 31 di bulan pendek", () => {
    // Jangkar: 31-Jan-2024
    const aturan = { frekuensi: "bulanan" as const, interval_ulang: 1 };
    const jangkar = "2024-01-31";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-01-31"); // Jan
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-02-29"); // Feb kabisat
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-03-31"); // Mar
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-04-30"); // Apr - di-clamp
    expect(hitungKejadianKe(aturan, jangkar, 5)).toBe("2024-05-31"); // Mei
    expect(hitungKejadianKe(aturan, jangkar, 6)).toBe("2024-06-30"); // Jun - di-clamp
  });

  it("harus handle 29 Februari di non-kabisat", () => {
    // Jangkar: 29-Feb-2024
    const aturan = { frekuensi: "bulanan" as const, interval_ulang: 1 };
    const jangkar = "2024-02-29";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-02-29"); // Feb kabisat
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-03-29"); // Mar
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-04-29"); // Apr
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-05-29"); // Mei
    expect(hitungKejadianKe(aturan, jangkar, 5)).toBe("2024-06-29"); // Jun
    expect(hitungKejadianKe(aturan, jangkar, 6)).toBe("2024-07-29"); // Jul
    expect(hitungKejadianKe(aturan, jangkar, 7)).toBe("2024-08-29"); // Aug
    expect(hitungKejadianKe(aturan, jangkar, 8)).toBe("2024-09-29"); // Sep
    expect(hitungKejadianKe(aturan, jangkar, 9)).toBe("2024-10-29"); // Oct
    expect(hitungKejadianKe(aturan, jangkar, 10)).toBe("2024-11-29"); // Nov
    expect(hitungKejadianKe(aturan, jangkar, 11)).toBe("2024-12-29"); // Dec
    expect(hitungKejadianKe(aturan, jangkar, 12)).toBe("2025-01-29"); // Jan 2025 (+11 bulan dari Feb)
  });

  it("harus handle interval 2 bulan", () => {
    // Jangkar: 15-Jan-2024
    const aturan = { frekuensi: "bulanan" as const, interval_ulang: 2 };
    const jangkar = "2024-01-15";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-01-15");
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-03-15"); // +2 bulan
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-05-15"); // +4 bulan
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-07-15"); // +6 bulan
  });

  it("harus tidak drift dari jangkar", () => {
    // Jangkar: 31-Jan-2024, tes banyak kejadian
    const aturan = { frekuensi: "bulanan" as const, interval_ulang: 1 };
    const jangkar = "2024-01-31";

    for (let i = 1; i <= 24; i++) {
      const hasil = hitungKejadianKe(aturan, jangkar, i);
      // hitungKejadianKe bisa mengembalikan null, pastikan ada dulu
      expect(hasil).not.toBeNull();
      const [tahun, bulan, hari] = hasil!.split("-").map(Number);
      const maxHari = jumlahHariBulan(tahun, bulan);
      // Hasil tidak boleh lebih dari hari maksimal di bulan itu
      expect(hari).toBeLessThanOrEqual(maxHari);
    }
  });
});

describe("Hitung Kejadian Tahunan", () => {
  it("harus handle 29 Februari di kabisat dan non-kabisat", () => {
    // Jangkar: 29-Feb-2024
    const aturan = { frekuensi: "tahunan" as const, interval_ulang: 1 };
    const jangkar = "2024-02-29";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-02-29"); // kabisat
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2025-02-28"); // non-kabisat
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2026-02-28"); // non-kabisat
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2027-02-28"); // non-kabisat
    expect(hitungKejadianKe(aturan, jangkar, 5)).toBe("2028-02-29"); // kabisat
  });

  it("harus handle pergantian tahun", () => {
    // Jangkar: 31-Des-2024
    const aturan = { frekuensi: "tahunan" as const, interval_ulang: 1 };
    const jangkar = "2024-12-31";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-12-31");
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2025-12-31");
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2026-12-31");
  });
});

describe("Hitung Kejadian Mingguan", () => {
  it("harus hitung kejadian mingguan dengan benar", () => {
    // Jangkar: 2024-01-01 (Senin)
    const aturan: AturanPengulangan = {
      frekuensi: "mingguan",
      interval_ulang: 1,
      hari_minggu: ["mo"],
    };
    const jangkar = "2024-01-01";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-01-01"); // Senin
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-01-08"); // Senin next week
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-01-15");
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-01-22");
  });

  it("harus hitung multi-hari dengan benar", () => {
    // Jangkar: 2024-01-01 (Senin), hari Mo, We, Fr
    const aturan: AturanPengulangan = {
      frekuensi: "mingguan",
      interval_ulang: 1,
      hari_minggu: ["mo", "we", "fr"],
    };
    const jangkar = "2024-01-01";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-01-01"); // Senin
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-01-03"); // Rabu
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-01-05"); // Jumat
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-01-08"); // Senin next week
    expect(hitungKejadianKe(aturan, jangkar, 5)).toBe("2024-01-10"); // Rabu
    expect(hitungKejadianKe(aturan, jangkar, 6)).toBe("2024-01-12"); // Jumat
  });

  it("harus handle interval 2 minggu", () => {
    // Jangkar: 2024-01-01 (Senin)
    const aturan: AturanPengulangan = {
      frekuensi: "mingguan",
      interval_ulang: 2,
      hari_minggu: ["mo"],
    };
    const jangkar = "2024-01-01";

    expect(hitungKejadianKe(aturan, jangkar, 1)).toBe("2024-01-01"); // Senin
    expect(hitungKejadianKe(aturan, jangkar, 2)).toBe("2024-01-15"); // Senin +2 minggu
    expect(hitungKejadianKe(aturan, jangkar, 3)).toBe("2024-01-29"); // Senin +4 minggu
    expect(hitungKejadianKe(aturan, jangkar, 4)).toBe("2024-02-12"); // Senin +6 minggu
  });
});

describe("Batas Akhir", () => {
  it("harus handle batas akhir dengan UNTIL (berakhir_pada)", () => {
    const aturan = {
      frekuensi: "harian" as const,
      interval_ulang: 1,
      berakhir_pada: "2024-01-05",
    };

    // Setelah 2024-01-05, tidak ada lagi (karena 2024-01-06 > berakhir_pada)
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-05")).toBe(null);
    // Setelah 2024-01-04, berikutnya 2024-01-05 (≤ berakhir_pada), jadi tidak null
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-04")).toBe("2024-01-05");
    // 2024-01-05 itu sendiri adalah kejadian
    expect(hitungKejadianKe(aturan, "2024-01-01", 5)).toBe("2024-01-05");
  });

  it("harus handle batas akhir dengan COUNT (jumlah_kejadian)", () => {
    const aturan = {
      frekuensi: "harian" as const,
      interval_ulang: 1,
      jumlah_kejadian: 5,
    };

    // Kejadian 5x: 01, 02, 03, 04, 05
    expect(hitungKejadianKe(aturan, "2024-01-01", 5)).toBe("2024-01-05");
    expect(hitungKejadianKe(aturan, "2024-01-01", 6)).toBe(null);

    // Setelah 2024-01-05, tidak ada lagi
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-05")).toBe(null);
    // Setelah 2024-01-04, berikutnya 2024-01-05 (kejadian ke-5, dalam batas)
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-04")).toBe("2024-01-05");
  });

  it("harus handle seri dengan hanya 1 kejadian", () => {
    const aturan = {
      frekuensi: "harian" as const,
      interval_ulang: 1,
      jumlah_kejadian: 1,
    };

    expect(hitungKejadianKe(aturan, "2024-01-01", 1)).toBe("2024-01-01");
    expect(hitungKejadianKe(aturan, "2024-01-01", 2)).toBe(null);

    // Setelah 2024-01-01, tidak ada lagi
    expect(hitungKejadianBerikutnya(aturan, "2024-01-01", "2024-01-01")).toBe(null);
  });
});

describe("Format Aturan", () => {
  it("harus format aturan dengan benar", () => {
    expect(formatAturan({ frekuensi: "harian", interval_ulang: 1 })).toBe("Setiap hari");

    expect(formatAturan({ frekuensi: "harian", interval_ulang: 2 })).toBe("Setiap 2 hari");

    expect(
      formatAturan({
        frekuensi: "mingguan",
        interval_ulang: 1,
        hari_minggu: ["mo", "we", "fr"],
      })
    ).toContain("Setiap minggu");

    expect(formatAturan({ frekuensi: "bulanan", interval_ulang: 1 })).toBe("Setiap bulan pada tanggal tertentu");

    expect(formatAturan({ frekuensi: "tahunan", interval_ulang: 1 })).toBe("Setiap tahun pada tanggal tertentu");
  });

  it("harus format batas akhir dengan benar", () => {
    expect(
      formatAturan({
        frekuensi: "harian",
        interval_ulang: 1,
        berakhir_pada: "2024-12-31",
      })
    ).toContain("sampai 31 Des 2024");

    expect(
      formatAturan({
        frekuensi: "harian",
        interval_ulang: 1,
        jumlah_kejadian: 10,
      })
    ).toContain("10 kali");
  });
});

describe("Edge Cases", () => {
  it("harus handle tanggal sebelum jangkar", () => {
    const aturan = { frekuensi: "harian" as const, interval_ulang: 1 };

    // Tidak ada kejadian sebelum tanggal mulai
    expect(hitungKejadianBerikutnya(aturan, "2024-01-10", "2024-01-05")).toBe("2024-01-10");
  });

  it("harus handle pergantian tahun", () => {
    const aturan = { frekuensi: "harian" as const, interval_ulang: 1 };

    // Setelah 31 Des, berikutnya 1 Jan
    expect(hitungKejadianBerikutnya(aturan, "2024-12-30", "2024-12-30")).toBe("2024-12-31");
    expect(hitungKejadianBerikutnya(aturan, "2024-12-30", "2024-12-31")).toBe("2025-01-01");
  });

  it("harus handle jangkar tidak sama dengan tanggal pertama", () => {
    // Jangkar 15-Jan, tapi hitung setelah 1-Jan
    const aturan = { frekuensi: "bulanan" as const, interval_ulang: 1 };

    // Setelah 2024-01-01, berikutnya adalah 2024-01-15
    expect(hitungKejadianBerikutnya(aturan, "2024-01-15", "2024-01-01")).toBe("2024-01-15");
  });
});