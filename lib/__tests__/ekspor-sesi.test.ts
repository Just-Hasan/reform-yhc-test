/**
 * Unit tests untuk pembentuk data export sesi.
 *
 * Yang dijaga: jumlah dan urutan kolom tetap 48, pemetaan skor ke butir
 * benar, dan format daftar isu sesuai ketentuan.
 */

import { describe, it, expect } from "vitest";

import {
  JUMLAH_KOLOM_EKSPOR,
  barisEksporSesi,
  formatIsuEkspor,
  headerEksporSesi,
  type DataEksporSesi,
} from "@/lib/ekspor-sesi";
import { BUTIR_SKOR } from "@/lib/sesi-satu-satu";

const sesiContoh: DataEksporSesi = {
  kode: "S-004",
  tanggal: "2026-10-23",
  nama: null,
  unit: "Digitaliz",
  kelompok_unit: "Sekretariat YHC · Digitaliz · PBB",
  masa_kerja: "1-2 tahun",
  status_kerja: "PKWT",
  kanal: "Tatap muka",
  skor: {
    S1: { nilai: 7, alasan: "alasan S1" },
    S2: { nilai: 6, alasan: "alasan S2" },
    E5: { nilai: 0, alasan: null },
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
    { sub_isu: "K3.2", urgensi: "U2", ringkasan: "beban menumpuk pada orang yang sama" },
  ],
};

describe("headerEksporSesi", () => {
  it("memuat 48 kolom", () => {
    expect(headerEksporSesi()).toHaveLength(JUMLAH_KOLOM_EKSPOR);
  });

  it("menyertakan seluruh butir skor", () => {
    const header = headerEksporSesi();
    for (const butir of BUTIR_SKOR) {
      expect(header.some((judul) => judul.startsWith(`${butir.code} - `))).toBe(
        true
      );
    }
  });
});

describe("barisEksporSesi", () => {
  const isi = barisEksporSesi([sesiContoh]);

  it("menghasilkan satu baris header dan satu baris per sesi", () => {
    expect(isi).toHaveLength(2);
    expect(isi[1]).toHaveLength(JUMLAH_KOLOM_EKSPOR);
  });

  it("menulis identitas sesi di kolom awal", () => {
    const baris = isi[1];
    expect(baris.slice(0, 8)).toEqual([
      "S-004",
      "2026-10-23",
      "Anonim",
      "Digitaliz",
      "Sekretariat YHC · Digitaliz · PBB",
      "1-2 tahun",
      "PKWT",
      "Tatap muka",
    ]);
  });

  it("menaruh skor sesuai butirnya", () => {
    const baris = isi[1];
    const mulaiSkor = 8;
    const skor = BUTIR_SKOR.map(
      (butir, index) => baris[mulaiSkor + index] as number | string
    );

    expect(skor[0]).toBe(7);
    expect(skor[1]).toBe(6);
    // Butir tanpa jawaban ditulis kosong, bukan nol.
    expect(skor[2]).toBe("");
    // E5 boleh bernilai 0.
    expect(skor[8]).toBe(0);
  });

  it("menulis alasan skor S1-S4 setelah kolom skor", () => {
    const baris = isi[1];
    const mulaiAlasan = 8 + BUTIR_SKOR.length;
    expect(baris[mulaiAlasan]).toBe("alasan S1");
    expect(baris[mulaiAlasan + 1]).toBe("alasan S2");
    expect(baris[mulaiAlasan + 2]).toBe("");
    expect(baris[mulaiAlasan + 3]).toBe("");
  });

  it("menulis kolom isu di bagian akhir", () => {
    const baris = isi[1];
    const tigaTerakhir = baris.slice(-3);
    expect(tigaTerakhir[0]).toBe("Ya");
    expect(tigaTerakhir[1]).toBe(
      "K3.2/U2 — beban menumpuk pada orang yang sama"
    );
    expect(tigaTerakhir[2]).toBe("Tidak");
  });

  it("menandai sesi tanpa isu sebagai tidak ada isu", () => {
    const isiTanpaIsu = barisEksporSesi([{ ...sesiContoh, isu: [] }]);
    const tigaTerakhir = isiTanpaIsu[1].slice(-3);
    expect(tigaTerakhir[0]).toBe("Tidak");
    expect(tigaTerakhir[1]).toBe("");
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
