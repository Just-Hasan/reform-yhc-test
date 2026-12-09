/**
 * Unit tests untuk skema modul sesi satu-satu dan helper eNPS/rekap.
 *
 * Payload yang dikirim form harus persis cocok dengan skema, karena
 * skema memakai `strictObject`: kunci yang tidak dikenal akan ditolak
 * dan isi tidak tersimpan.
 */

import { describe, it, expect } from "vitest";

import {
  skemaFilterRekap,
  skemaHapusBanyakSesi,
  skemaLangkah4,
} from "@/lib/schemas/sesi-satu-satu";
import {
  LEVEL_MASUKAN,
  PERTANYAAN_PERCAKAPAN,
  buildRecapNarrative,
  interpretasiEnps,
  kategoriEnps,
  kodeSesiDeskriptif,
  type RecapResult,
} from "@/lib/sesi-satu-satu";

/** Bentuk payload yang dikirim `step-percakapan.tsx`. */
function susunPayload() {
  const isian: Record<string, string> = {};

  for (const { kolom } of PERTANYAAN_PERCAKAPAN) {
    isian[kolom] = "";
  }

  for (const level of LEVEL_MASUKAN) {
    isian[`masukan_${level.code}_baik`] = "";
    isian[`masukan_${level.code}_perbaiki`] = "";
  }

  return isian;
}

describe("skemaLangkah4", () => {
  it("menerima payload form yang lengkap", () => {
    const hasil = skemaLangkah4.safeParse(susunPayload());
    expect(hasil.success).toBe(true);
  });

  it("menolak kunci masukan tanpa awalan `masukan_`", () => {
    const isian = susunPayload();
    isian.yhc_baik = "terisi";

    const hasil = skemaLangkah4.safeParse(isian);
    expect(hasil.success).toBe(false);
  });

  it("menyimpan isi masukan pada kolom yang sesuai", () => {
    const isian = susunPayload();
    isian.masukan_yhc_baik = "Komunikasi antar unit sudah baik";
    isian.masukan_atasan_perbaiki = "Balasan umpan balik masih terlambat";

    const hasil = skemaLangkah4.safeParse(isian);
    expect(hasil.success).toBe(true);
    if (!hasil.success) return;

    expect(hasil.data.masukan_yhc_baik).toBe(
      "Komunikasi antar unit sudah baik"
    );
    expect(hasil.data.masukan_atasan_perbaiki).toBe(
      "Balasan umpan balik masih terlambat"
    );
  });
});

describe("skemaFilterRekap", () => {
  it("menerima filter kelompok unit dan unit_id opsional", () => {
    const hasil = skemaFilterRekap.safeParse({
      kelompok: "Sekretariat YHC · Digitaliz · PBB",
      unit_id: 3,
    });
    expect(hasil.success).toBe(true);
  });
});

describe("helper eNPS dan narasi rekap", () => {
  it("mengelompokkan skor E5 menjadi Promotor, Pasif, atau Detraktor", () => {
    expect(kategoriEnps(10)).toBe("promotor");
    expect(kategoriEnps(9)).toBe("promotor");
    expect(kategoriEnps(8)).toBe("pasif");
    expect(kategoriEnps(7)).toBe("pasif");
    expect(kategoriEnps(6)).toBe("detraktor");
    expect(kategoriEnps(0)).toBe("detraktor");
    expect(kategoriEnps(null)).toBeNull();
  });

  it("membentuk kode sesi deskriptif berdasarkan skor eNPS", () => {
    expect(kodeSesiDeskriptif("S-001", 9)).toBe("S-001 · Promotor (9)");
    expect(kodeSesiDeskriptif("S-002", 7)).toBe("S-002 · Pasif (7)");
    expect(kodeSesiDeskriptif("S-003", 4)).toBe("S-003 · Detraktor (4)");
    expect(kodeSesiDeskriptif("S-004", null)).toBe("S-004");
  });

  it("menginterpretasikan rentang skor eNPS", () => {
    expect(interpretasiEnps(-10)).toBe("Perlu perbaikan segera");
    expect(interpretasiEnps(15)).toBe("Membangun loyalitas");
    expect(interpretasiEnps(40)).toBe("Lingkungan kerja baik");
    expect(interpretasiEnps(65)).toBe("Budaya kuat & loyalitas tinggi");
  });

  it("menyertakan rincian Promotor, Pasif, Detraktor, sesi, dan unit pada narasi", () => {
    const recap: RecapResult = {
      ambang: 5,
      total_sesi: 4,
      total_unit_berpartisipasi: 3,
      tersedia: true,
      enps: {
        total_responden: 4,
        promotor: 2,
        pasif: 1,
        detraktor: 1,
        persen_promotor: 50,
        persen_pasif: 25,
        persen_detraktor: 25,
        skor_enps: 25,
      },
      ringkasan: {
        rata_kepuasan: 7.5,
        rata_keterlibatan: 8.0,
        rata_aspek_kerja: 7.8,
        jumlah_isu_u1: 0,
        jumlah_sesi_dengan_isu: 1,
      },
    };

    const narasi = buildRecapNarrative(recap, undefined, "Semua unit kerja");
    expect(narasi).toContain("4 dari 3 unit kerja berpartisipasi");
    expect(narasi).toContain("skor +25 (Membangun loyalitas)");
    expect(narasi).toContain("2 Promotor (50%)");
    expect(narasi).toContain("1 Pasif (25%)");
    expect(narasi).toContain("1 Detraktor (25%)");
  });
});

describe("skemaHapusBanyakSesi", () => {
  it("menerima array id sesi positif", () => {
    expect(skemaHapusBanyakSesi.safeParse([1, 2, 3]).success).toBe(true);
  });

  it("menolak array kosong atau id tidak valid", () => {
    expect(skemaHapusBanyakSesi.safeParse([]).success).toBe(false);
    expect(skemaHapusBanyakSesi.safeParse([0, -1]).success).toBe(false);
  });
});
