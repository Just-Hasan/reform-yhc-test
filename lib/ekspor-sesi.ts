/**
 * Pembentuk workbook multi-sheet untuk export Sesi Satu-Satu.
 *
 * Excel (.xlsx) dibagi menjadi 5 sheet agar rapi dan mudah dianalisis:
 *   1. Ringkasan & eNPS     : metrik keseluruhan, eNPS, rekap per unit & kelompok
 *   2. Daftar Sesi          : 1 baris per sesi (identitas, eNPS, rata skor, nilai YHC, ringkasan isu)
 *   3. Skor & Alasan        : 15 butir skor dan alasan S1-S4 per sesi
 *   4. Percakapan & Masukan : 6 jawaban percakapan & 6 masukan per sesi
 *   5. Isu & Tindak Lanjut  : 1 baris per isu lengkap dengan status & penanggung jawab
 *
 * Untuk CSV dan salin clipboard (yang hanya 1 tabel), dipakai sheet "Daftar Sesi".
 */

import {
  BUTIR_ASPEK_KERJA,
  BUTIR_KEPUASAN,
  BUTIR_KETERLIBATAN,
  BUTIR_SKOR,
  LABEL_KATEGORI_ENPS,
  LABEL_STATUS_SESI,
  LABEL_STATUS_TINDAK_LANJUT,
  PERTANYAAN_PERCAKAPAN,
  formatPersentase,
  interpretasiEnps,
  kategoriEnps,
  kodeSesiDeskriptif,
  labelKlaster,
  labelSubIsu,
} from "./sesi-satu-satu";

export interface IsuEkspor {
  klaster?: string;
  sub_isu: string;
  urgensi: string;
  jalur?: string;
  izin_eskalasi?: string;
  ringkasan: string | null;
  status_tindak_lanjut?: string;
  penanggung_jawab?: string | null;
  tenggat?: string | null;
  catatan_tindak_lanjut?: string | null;
}

/** Data satu sesi yang sudah dirangkai, siap disusun menjadi beberapa sheet. */
export interface DataEksporSesi {
  kode: string;
  status?: string;
  tanggal: string;
  pembuat?: string | null;
  nama: string | null;
  unit: string | null;
  kelompok_unit: string | null;
  masa_kerja: string | null;
  status_kerja: string | null;
  kanal: string | null;
  skor: Record<string, { nilai: number | null; alasan: string | null }>;
  nilai_n1: string | null;
  nilai_n2: string | null;
  nilai_n3: string | null;
  nilai_n4: string | null;
  alasan_n3: string | null;
  alasan_n4: string | null;
  percakapan_1: string | null;
  percakapan_2: string | null;
  percakapan_3: string | null;
  percakapan_4: string | null;
  percakapan_5: string | null;
  percakapan_6: string | null;
  masukan_yhc_baik: string | null;
  masukan_yhc_perbaiki: string | null;
  masukan_unit_baik: string | null;
  masukan_unit_perbaiki: string | null;
  masukan_atasan_baik: string | null;
  masukan_atasan_perbaiki: string | null;
  isu_menyangkut_atasan: boolean;
  isu: IsuEkspor[];
}

export interface LembarEkspor {
  nama: string;
  baris: (string | number)[][];
  lebarKolom: number[];
}

export interface HasilEksporSesi {
  jumlahSesi: number;
  lembar: LembarEkspor[];
}

/**
 * Ringkas daftar isu menjadi satu sel.
 *
 * Bentuk: `K3.2/U2 — inti keluhan`. Bila lebih dari satu, dipisah ` | `.
 */
export function formatIsuEkspor(isu: IsuEkspor[]): string {
  return isu
    .map((item) => {
      const ringkasan = item.ringkasan?.trim();
      return ringkasan
        ? `${item.sub_isu}/${item.urgensi} — ${ringkasan}`
        : `${item.sub_isu}/${item.urgensi}`;
    })
    .join(" | ");
}

function rataGrup(
  skor: DataEksporSesi["skor"],
  daftarButir: readonly string[]
): number | "" {
  const nilai = daftarButir
    .map((kode) => skor[kode]?.nilai)
    .filter((v): v is number => v !== null && v !== undefined);
  if (nilai.length === 0) return "";
  const rata = nilai.reduce((a, b) => a + b, 0) / nilai.length;
  return Number(rata.toFixed(2));
}

function rataDaftarSesi(
  daftar: DataEksporSesi[],
  daftarButir: readonly string[]
): number | string {
  const nilai = daftar.flatMap((s) =>
    daftarButir
      .map((kode) => s.skor[kode]?.nilai)
      .filter((v): v is number => v !== null && v !== undefined)
  );
  if (nilai.length === 0) return "";
  return Number((nilai.reduce((a, b) => a + b, 0) / nilai.length).toFixed(2));
}

function hitungStatEnps(daftar: DataEksporSesi[]) {
  let responden = 0;
  let promotor = 0;
  let pasif = 0;
  let detraktor = 0;

  for (const s of daftar) {
    const e5 = s.skor.E5?.nilai;
    const kat = kategoriEnps(e5);
    if (!kat) continue;
    responden += 1;
    if (kat === "promotor") promotor += 1;
    else if (kat === "pasif") pasif += 1;
    else detraktor += 1;
  }

  if (responden === 0) {
    return {
      responden: 0,
      promotor: 0,
      pasif: 0,
      detraktor: 0,
      persenPromotor: "" as string | number,
      persenPasif: "" as string | number,
      persenDetraktor: "" as string | number,
      skorEnps: "" as string | number,
      interpretasi: "Belum ada data eNPS",
    };
  }

  const pPromotor = Number(((100 * promotor) / responden).toFixed(1));
  const pPasif = Number(((100 * pasif) / responden).toFixed(1));
  const pDetraktor = Number(((100 * detraktor) / responden).toFixed(1));
  const skorEnps = Number(
    ((100 * (promotor - detraktor)) / responden).toFixed(1)
  );

  return {
    responden,
    promotor,
    pasif,
    detraktor,
    persenPromotor: pPromotor,
    persenPasif: pPasif,
    persenDetraktor: pDetraktor,
    skorEnps,
    interpretasi: interpretasiEnps(skorEnps),
  };
}

function bangunSheetRingkasan(daftarSesi: DataEksporSesi[]): LembarEkspor {
  const sesiSelesai = daftarSesi.filter(
    (s) => (s.status ?? "selesai") === "selesai"
  );
  const jumlahDraf = daftarSesi.length - sesiSelesai.length;
  const unitAktif = new Set(
    sesiSelesai.map((s) => s.unit).filter((u): u is string => Boolean(u))
  );
  const statSemua = hitungStatEnps(sesiSelesai);

  const baris: (string | number)[][] = [
    ["REKAP SESI SATU-SATU HUMAN CAPITAL"],
    [],
    ["Ringkasan Keseluruhan (Sesi Selesai)", "Nilai", "Keterangan"],
    ["Total sesi selesai", sesiSelesai.length, `${jumlahDraf} sesi masih draf`],
    ["Unit kerja berpartisipasi", unitAktif.size, ""],
    ["Responden eNPS (butir E5)", statSemua.responden, ""],
    [
      "Promotor (Skor 9–10)",
      statSemua.promotor,
      statSemua.persenPromotor === ""
        ? ""
        : `${formatPersentase(Number(statSemua.persenPromotor))}%`,
    ],
    [
      "Pasif (Skor 7–8)",
      statSemua.pasif,
      statSemua.persenPasif === ""
        ? ""
        : `${formatPersentase(Number(statSemua.persenPasif))}%`,
    ],
    [
      "Detraktor (Skor 0–6)",
      statSemua.detraktor,
      statSemua.persenDetraktor === ""
        ? ""
        : `${formatPersentase(Number(statSemua.persenDetraktor))}%`,
    ],
    ["Skor eNPS", statSemua.skorEnps, statSemua.interpretasi],
    [
      "Rata-rata Kepuasan (S1–S4)",
      rataDaftarSesi(sesiSelesai, BUTIR_KEPUASAN),
      "",
    ],
    [
      "Rata-rata Keterlibatan (E1–E4)",
      rataDaftarSesi(sesiSelesai, BUTIR_KETERLIBATAN),
      "",
    ],
    [
      "Rata-rata Aspek Kerja (A1–A6)",
      rataDaftarSesi(sesiSelesai, BUTIR_ASPEK_KERJA),
      "",
    ],
    [],
    [
      "Rekap per Unit Kerja (Sesi Selesai)",
      "Kelompok Unit",
      "Jumlah Sesi",
      "Responden E5",
      "Promotor (9–10)",
      "Pasif (7–8)",
      "Detraktor (0–6)",
      "Skor eNPS",
      "Kategori eNPS",
      "Rata Kepuasan",
      "Rata Keterlibatan",
      "Rata Aspek Kerja",
    ],
  ];

  // Kelompokkan per unit
  const perUnit = new Map<string, { kelompok: string; sesi: DataEksporSesi[] }>();
  for (const s of sesiSelesai) {
    const namaUnit = s.unit ?? "(Belum pilih unit)";
    const saatIni = perUnit.get(namaUnit) ?? {
      kelompok: s.kelompok_unit ?? "-",
      sesi: [],
    };
    saatIni.sesi.push(s);
    perUnit.set(namaUnit, saatIni);
  }

  const unitTerurut = Array.from(perUnit.entries()).sort(([, a], [, b]) =>
    a.kelompok.localeCompare(b.kelompok, "id")
  );

  for (const [namaUnit, info] of unitTerurut) {
    const st = hitungStatEnps(info.sesi);
    baris.push([
      namaUnit,
      info.kelompok,
      info.sesi.length,
      st.responden,
      st.promotor,
      st.pasif,
      st.detraktor,
      st.skorEnps,
      st.interpretasi,
      rataDaftarSesi(info.sesi, BUTIR_KEPUASAN),
      rataDaftarSesi(info.sesi, BUTIR_KETERLIBATAN),
      rataDaftarSesi(info.sesi, BUTIR_ASPEK_KERJA),
    ]);
  }

  baris.push([]);
  baris.push([
    "Rekap per Kelompok Unit (Sesi Selesai)",
    "Jumlah Sesi",
    "Responden E5",
    "Promotor (9–10)",
    "Pasif (7–8)",
    "Detraktor (0–6)",
    "Skor eNPS",
    "Kategori eNPS",
    "Rata Kepuasan",
    "Rata Keterlibatan",
    "Rata Aspek Kerja",
  ]);

  const perKelompok = new Map<string, DataEksporSesi[]>();
  for (const s of sesiSelesai) {
    const kel = s.kelompok_unit ?? "(Belum pilih kelompok)";
    const list = perKelompok.get(kel) ?? [];
    list.push(s);
    perKelompok.set(kel, list);
  }

  for (const [kel, list] of Array.from(perKelompok.entries()).sort(([a], [b]) =>
    a.localeCompare(b, "id")
  )) {
    const st = hitungStatEnps(list);
    baris.push([
      kel,
      list.length,
      st.responden,
      st.promotor,
      st.pasif,
      st.detraktor,
      st.skorEnps,
      st.interpretasi,
      rataDaftarSesi(list, BUTIR_KEPUASAN),
      rataDaftarSesi(list, BUTIR_KETERLIBATAN),
      rataDaftarSesi(list, BUTIR_ASPEK_KERJA),
    ]);
  }

  return {
    nama: "Ringkasan & eNPS",
    baris,
    lebarKolom: [32, 28, 24, 14, 15, 12, 15, 12, 26, 15, 16, 16],
  };
}

function bangunSheetDaftarSesi(daftarSesi: DataEksporSesi[]): LembarEkspor {
  const header = [
    "Kode Sesi",
    "Kode Deskriptif (eNPS)",
    "Status",
    "Tanggal",
    "Pemandu",
    "Nama Penutur",
    "Unit Kerja",
    "Kelompok Unit",
    "Masa Kerja",
    "Status Kerja",
    "Kanal",
    "Skor eNPS (E5)",
    "Kategori eNPS",
    "Rata Kepuasan (S1–S4)",
    "Rata Keterlibatan (E1–E4)",
    "Rata Aspek Kerja (A1–A6)",
    "N1 - Paling sesuai diri sendiri",
    "N2 - Masih perlu diperkuat",
    "N3 - Paling terlihat hidup",
    "Alasan N3",
    "N4 - Paling kurang",
    "Alasan N4",
    "Ada Isu",
    "Jumlah Isu",
    "Isu Menyangkut Atasan Langsung",
    "Ringkasan Isu",
  ];

  const rows = daftarSesi.map((sesi) => {
    const skor = sesi.skor ?? {};
    const e5 = skor.E5?.nilai ?? null;
    const kat = kategoriEnps(e5);
    const statusLabel = sesi.status
      ? (LABEL_STATUS_SESI[sesi.status] ?? sesi.status)
      : "Selesai";

    return [
      sesi.kode,
      kodeSesiDeskriptif(sesi.kode, e5),
      statusLabel,
      sesi.tanggal,
      sesi.pembuat?.trim() ? sesi.pembuat : "-",
      sesi.nama?.trim() ? sesi.nama : "Anonim",
      sesi.unit ?? "",
      sesi.kelompok_unit ?? "",
      sesi.masa_kerja ?? "",
      sesi.status_kerja ?? "",
      sesi.kanal ?? "",
      e5 ?? "",
      kat ? LABEL_KATEGORI_ENPS[kat] : "",
      rataGrup(skor, BUTIR_KEPUASAN),
      rataGrup(skor, BUTIR_KETERLIBATAN),
      rataGrup(skor, BUTIR_ASPEK_KERJA),
      sesi.nilai_n1 ?? "",
      sesi.nilai_n2 ?? "",
      sesi.nilai_n3 ?? "",
      sesi.alasan_n3 ?? "",
      sesi.nilai_n4 ?? "",
      sesi.alasan_n4 ?? "",
      sesi.isu.length > 0 ? "Ya" : "Tidak",
      sesi.isu.length,
      sesi.isu_menyangkut_atasan ? "Ya" : "Tidak",
      formatIsuEkspor(sesi.isu),
    ];
  });

  return {
    nama: "Daftar Sesi",
    baris: [header, ...rows],
    lebarKolom: [
      12, 26, 10, 13, 20, 22, 20, 28, 12, 12, 12, 14, 14, 18, 20, 20, 20, 20,
      20, 30, 20, 30, 10, 12, 24, 42,
    ],
  };
}

function bangunSheetSkor(daftarSesi: DataEksporSesi[]): LembarEkspor {
  const butirAlasan = BUTIR_SKOR.filter((b) => b.needsReason);
  const header = [
    "Kode Sesi",
    "Status",
    "Tanggal",
    "Unit Kerja",
    "Kategori eNPS",
    ...BUTIR_SKOR.map((butir) => `${butir.code} - ${butir.label}`),
    ...butirAlasan.map((butir) => `Alasan ${butir.code}`),
  ];

  const rows = daftarSesi.map((sesi) => {
    const skor = sesi.skor ?? {};
    const kat = kategoriEnps(skor.E5?.nilai ?? null);
    const statusLabel = sesi.status
      ? (LABEL_STATUS_SESI[sesi.status] ?? sesi.status)
      : "Selesai";

    return [
      sesi.kode,
      statusLabel,
      sesi.tanggal,
      sesi.unit ?? "",
      kat ? LABEL_KATEGORI_ENPS[kat] : "",
      ...BUTIR_SKOR.map((butir) => skor[butir.code]?.nilai ?? ""),
      ...butirAlasan.map((butir) => skor[butir.code]?.alasan ?? ""),
    ];
  });

  return {
    nama: "Skor & Alasan",
    baris: [header, ...rows],
    lebarKolom: [
      12,
      10,
      13,
      20,
      14,
      ...BUTIR_SKOR.map(() => 11),
      ...butirAlasan.map(() => 36),
    ],
  };
}

function bangunSheetPercakapan(daftarSesi: DataEksporSesi[]): LembarEkspor {
  const header = [
    "Kode Sesi",
    "Status",
    "Tanggal",
    "Unit Kerja",
    "Nama Penutur",
    "Kategori eNPS",
    ...PERTANYAAN_PERCAKAPAN.map(
      (pertanyaan, index) => `Percakapan ${index + 1} - ${pertanyaan}`
    ),
    "Masukan YHC - Sudah baik",
    "Masukan YHC - Perlu diperbaiki",
    "Masukan Unit Kerja - Sudah baik",
    "Masukan Unit Kerja - Perlu diperbaiki",
    "Masukan Atasan Langsung - Sudah baik",
    "Masukan Atasan Langsung - Perlu diperbaiki",
  ];

  const rows = daftarSesi.map((sesi) => {
    const kat = kategoriEnps(sesi.skor?.E5?.nilai ?? null);
    const statusLabel = sesi.status
      ? (LABEL_STATUS_SESI[sesi.status] ?? sesi.status)
      : "Selesai";

    return [
      sesi.kode,
      statusLabel,
      sesi.tanggal,
      sesi.unit ?? "",
      sesi.nama?.trim() ? sesi.nama : "Anonim",
      kat ? LABEL_KATEGORI_ENPS[kat] : "",
      sesi.percakapan_1 ?? "",
      sesi.percakapan_2 ?? "",
      sesi.percakapan_3 ?? "",
      sesi.percakapan_4 ?? "",
      sesi.percakapan_5 ?? "",
      sesi.percakapan_6 ?? "",
      sesi.masukan_yhc_baik ?? "",
      sesi.masukan_yhc_perbaiki ?? "",
      sesi.masukan_unit_baik ?? "",
      sesi.masukan_unit_perbaiki ?? "",
      sesi.masukan_atasan_baik ?? "",
      sesi.masukan_atasan_perbaiki ?? "",
    ];
  });

  return {
    nama: "Percakapan & Masukan",
    baris: [header, ...rows],
    lebarKolom: [
      12,
      10,
      13,
      20,
      22,
      14,
      ...PERTANYAAN_PERCAKAPAN.map(() => 40),
      36,
      36,
      36,
      36,
      36,
      36,
    ],
  };
}

function bangunSheetIsu(daftarSesi: DataEksporSesi[]): LembarEkspor {
  const header = [
    "Kode Sesi",
    "Tanggal Sesi",
    "Unit Kerja",
    "Kelompok Unit",
    "Klaster",
    "Sub-Isu",
    "Urgensi",
    "Jalur",
    "Izin Eskalasi",
    "Inti Keluhan",
    "Menyangkut Atasan",
    "Status Tindak Lanjut",
    "Penanggung Jawab",
    "Tenggat",
    "Catatan Tindak Lanjut",
  ];

  const rows: (string | number)[][] = [];
  for (const sesi of daftarSesi) {
    for (const item of sesi.isu) {
      const klasterKode = item.klaster ?? item.sub_isu.split(".")[0];
      rows.push([
        sesi.kode,
        sesi.tanggal,
        sesi.unit ?? "",
        sesi.kelompok_unit ?? "",
        `${klasterKode} · ${labelKlaster(klasterKode)}`,
        `${item.sub_isu} · ${labelSubIsu(item.sub_isu)}`,
        item.urgensi,
        item.jalur ?? "",
        item.izin_eskalasi ?? "",
        item.ringkasan?.trim() ?? "",
        sesi.isu_menyangkut_atasan ? "Ya" : "Tidak",
        item.status_tindak_lanjut
          ? (LABEL_STATUS_TINDAK_LANJUT[item.status_tindak_lanjut] ??
              item.status_tindak_lanjut)
          : "Baru",
        item.penanggung_jawab ?? "",
        item.tenggat ?? "",
        item.catatan_tindak_lanjut ?? "",
      ]);
    }
  }

  return {
    nama: "Isu & Tindak Lanjut",
    baris: [header, ...rows],
    lebarKolom: [12, 13, 20, 26, 28, 32, 10, 12, 14, 40, 18, 18, 22, 13, 38],
  };
}

/**
 * Susun seluruh workbook multi-sheet untuk export Sesi Satu-Satu.
 */
export function lembarEksporSesi(
  daftarSesi: DataEksporSesi[]
): LembarEkspor[] {
  return [
    bangunSheetRingkasan(daftarSesi),
    bangunSheetDaftarSesi(daftarSesi),
    bangunSheetSkor(daftarSesi),
    bangunSheetPercakapan(daftarSesi),
    bangunSheetIsu(daftarSesi),
  ];
}
