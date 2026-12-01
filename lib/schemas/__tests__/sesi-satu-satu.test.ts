/**
 * Unit tests untuk skema langkah 4 (percakapan & masukan).
 *
 * Payload yang dikirim form harus persis cocok dengan skema, karena
 * skema memakai `strictObject`: kunci yang tidak dikenal akan ditolak
 * dan isi tidak tersimpan.
 */

import { describe, it, expect } from "vitest";

import { skemaLangkah4, skemaLangkah5 } from "@/lib/schemas/sesi-satu-satu";
import { LEVEL_MASUKAN } from "@/lib/sesi-satu-satu";

/** Bentuk payload yang dikirim `step-percakapan.tsx`. */
function susunPayload() {
  const isian: Record<string, string> = {};

  for (let i = 1; i <= 6; i += 1) {
    isian[`percakapan_${i}`] = "";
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

describe("skemaLangkah5", () => {
  const dasarIsu = {
    klaster: "K3" as const,
    sub_isu: "K3.2" as const,
    urgensi: "U2" as const,
    jalur: "Sistemik" as const,
    izin_eskalasi: "Tidak relevan" as const,
    konfirmasi_k8_2: false,
  };

  it("menerima inti keluhan kosong, spasi saja, null, atau tidak dikirim", () => {
    for (const ringkasan of ["", "   ", null, undefined]) {
      const hasil = skemaLangkah5.safeParse({
        ada_isu: true,
        isu: [{ ...dasarIsu, ringkasan }],
        isu_menyangkut_atasan: false,
      });

      expect(hasil.success).toBe(true);
      if (hasil.success) {
        expect(hasil.data.isu[0]?.ringkasan).toBeNull();
      }
    }
  });

  it("memangkas spasi di inti keluhan jika diisi", () => {
    const hasil = skemaLangkah5.safeParse({
      ada_isu: true,
      isu: [{ ...dasarIsu, ringkasan: "  Beban kerja menumpuk  " }],
      isu_menyangkut_atasan: false,
    });

    expect(hasil.success).toBe(true);
    if (hasil.success) {
      expect(hasil.data.isu[0]?.ringkasan).toBe("Beban kerja menumpuk");
    }
  });

  it("menolak inti keluhan lebih dari 300 karakter", () => {
    const hasil = skemaLangkah5.safeParse({
      ada_isu: true,
      isu: [{ ...dasarIsu, ringkasan: "a".repeat(301) }],
      isu_menyangkut_atasan: false,
    });

    expect(hasil.success).toBe(false);
  });
});
