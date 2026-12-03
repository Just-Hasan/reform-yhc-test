/**
 * Unit tests untuk pembentuk workbook multi-sheet export sesi.
 */

import { describe, it, expect } from "vitest";

import {
  formatIsuEkspor,
  lembarEksporSesi,
  type DataEksporSesi,
} from "@/lib/ekspor-sesi";
import { BUTIR_SKOR } from "@/lib/sesi-satu-satu";

const sesiPromotor: DataEksporSesi = {
  kode: "S-004",
  status: "selesai",
  tanggal: "2026-10-23",
  pembuat: "Admin HC",
  nama: null,
  unit: "Digitaliz",
  kelompok_unit: "Sekretariat YHC · Digitaliz · PBB",
  masa_kerja: "1-2 tahun",
  status_kerja: "PKWT",
  kanal: "Tatap muka",
  skor: {
    S1: { nilai: 8, alasan: "alasan S1" },
    S2: { nilai: 6, alasan: "alasan S2" },
    E1: { nilai: 8, alasan: null },
    E5: { nilai: 9, alasan: null },
    A1: { nilai: 8, alasan: null },
  },
  nilai_n1: "Jujur",
  nilai_n2: "Disiplin",
  nilai_n3: "Peduli",
  nilai_n4: "Adil",
  alasan_n3: "alasan N3",
  alasan_n4: "alasan N4",
  percakapan_1: "jawaban 1",
  percakapan_2: "jawaban 2",
  percakapan_3: "jawaban 3",
  percakapan_4: "jawaban 4",
  percakapan_5: "jawaban 5",
  percakapan_6: "jawaban 6",
  masukan_yhc_baik: "YHC baik",
  masukan_yhc_perbaiki: "YHC perbaiki",
  masukan_unit_baik: "unit baik",
  masukan_unit_perbaiki: "unit perbaiki",
  masukan_atasan_baik: "atasan baik",
  masukan_atasan_perbaiki: "atasan perbaiki",
  isu_menyangkut_atasan: false,
  isu: [
    {
      klaster: "K3",
      sub_isu: "K3.2",
      urgensi: "U2",
      jalur: "Sistemik",
      izin_eskalasi: "Ya",
      ringkasan: "beban menumpuk pada orang yang sama",
      status_tindak_lanjut: "diproses",
      penanggung_jawab: "Budi",
      tenggat: "2026-11-15",
      catatan_tindak_lanjut: "Sedang evaluasi tugas",
    },
  ],
};

const sesiDetraktor: DataEksporSesi = {
  ...sesiPromotor,
  kode: "S-005",
  nama: "Sari",
  unit: "BCTI",
  kelompok_unit: "BCTI · Hafecs · Compre.id",
  skor: {
    S1: { nilai: 5, alasan: "alasan S1" },
    E5: { nilai: 4, alasan: null },
  },
  isu: [],
};

describe("lembarEksporSesi", () => {
  const lembar = lembarEksporSesi([sesiPromotor, sesiDetraktor]);

  it("membagi export menjadi 5 sheet dengan nama valid Excel (<=31 karakter)", () => {
    expect(lembar.map((l) => l.nama)).toEqual([
      "Ringkasan & eNPS",
      "Daftar Sesi",
      "Skor & Alasan",
      "Percakapan & Masukan",
      "Isu & Tindak Lanjut",
    ]);
    for (const l of lembar) {
      expect(l.nama.length).toBeLessThanOrEqual(31);
    }
  });

  it("menghitung ringkasan eNPS dan rekap per unit di sheet Ringkasan & eNPS", () => {
    const ringkasan = lembar[0].baris;
    const barisTotal = ringkasan.find((r) => r[0] === "Total sesi selesai");
    const barisEnps = ringkasan.find((r) => r[0] === "Skor eNPS");
    const barisDigitaliz = ringkasan.find((r) => r[0] === "Digitaliz");

    expect(barisTotal?.[1]).toBe(2);
    // 1 Promotor (50%) - 1 Detraktor (50%) = 0
    expect(barisEnps?.[1]).toBe(0);
    expect(barisDigitaliz?.[7]).toBe(100);
  });

  it("menyertakan kode deskriptif, status, eNPS, dan rata-rata di Daftar Sesi", () => {
    const daftar = lembar[1].baris;
    const baris1 = daftar[1];
    const baris2 = daftar[2];

    expect(baris1[0]).toBe("S-004");
    expect(baris1[1]).toBe("S-004 · Promotor (9)");
    expect(baris1[2]).toBe("Selesai");
    expect(baris1[5]).toBe("Anonim");
    expect(baris1[11]).toBe(9);
    expect(baris1[12]).toBe("Promotor");
    expect(baris1[13]).toBe(7); // rata S1=8, S2=6

    expect(baris2[1]).toBe("S-005 · Detraktor (4)");
    expect(baris2[5]).toBe("Sari");
  });

  it("memetakan seluruh 15 butir skor dan 4 alasan di sheet Skor & Alasan", () => {
    const skorSheet = lembar[2].baris;
    const header = skorSheet[0];
    const baris1 = skorSheet[1];

    expect(header).toHaveLength(5 + BUTIR_SKOR.length + 4);
    expect(baris1[5]).toBe(8); // S1
    expect(baris1[7]).toBe(""); // S3 kosong
    expect(baris1[5 + 8]).toBe(9); // E5
    expect(baris1[5 + BUTIR_SKOR.length]).toBe("alasan S1");
  });

  it("memecah setiap isu ke baris tersendiri di sheet Isu & Tindak Lanjut", () => {
    const isuSheet = lembar[4].baris;
    expect(isuSheet).toHaveLength(2); // 1 header + 1 isu
    expect(isuSheet[1][0]).toBe("S-004");
    expect(isuSheet[1][5]).toContain("K3.2");
    expect(isuSheet[1][11]).toBe("Diproses");
    expect(isuSheet[1][12]).toBe("Budi");
  });
});

describe("formatIsuEkspor", () => {
  it("pisah beberapa isu dengan tanda |", () => {
    const teks = formatIsuEkspor([
      { sub_isu: "K3.2", urgensi: "U2", ringkasan: "beban menumpuk" },
      { sub_isu: "K8.2", urgensi: "U1", ringkasan: "perlakuan tidak pantas" },
    ]);

    expect(teks).toBe(
      "K3.2/U2 — beban menumpuk | K8.2/U1 — perlakuan tidak pantas"
    );
  });

  it("tetap memformat isu bila ringkasan kosong atau null", () => {
    const teks = formatIsuEkspor([
      { sub_isu: "K3.2", urgensi: "U2", ringkasan: null },
      { sub_isu: "K4.1", urgensi: "U3", ringkasan: "   " },
    ]);

    expect(teks).toBe("K3.2/U2 | K4.1/U3");
  });
});
