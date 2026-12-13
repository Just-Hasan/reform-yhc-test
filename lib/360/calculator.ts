/**
 * Mesin perhitungan murni (pure server-side engine) Modul Penilaian 360°.
 *
 * Bekerja 100% adaptif terhadap snapshot_instrumen_json, bobot_kelompok_json,
 * kebijakan_json, dan daftar penugasan terkirim.
 *
 * Menyediakan 3 DTO terpisah untuk menegakkan anonimitas di server:
 * - buildHcReportDTO
 * - buildParticipantReportDTO
 * - buildNamedRaterReportDTO
 * serta buildSlideSummaryDTO & hitungAnalisisButirSiklus.
 */

import {
  KELOMPOK_ORANG_LAIN,
  type BobotKelompokMap,
  type JawabanMap,
  type Kebijakan360,
  type KelompokOrangLain,
  type KelompokPenilai,
  type SnapshotButir,
  type SnapshotDimensi,
  type SnapshotInstrumen360,
  type StatusPenugasan360,
  type TerbukaMap,
} from "./types";

// ----------------------------------------------------------------------------
// INPUT TYPES
// ----------------------------------------------------------------------------

export interface InputPesertaHitung {
  id: string;
  nama: string;
  email: string | null;
  jabatan: string | null;
  unit_nama: string | null;
}

export interface InputPenugasanHitung {
  id: string;
  peserta_id: string;
  penilai_id: string;
  penilai_nama?: string;
  penilai_email?: string;
  kelompok: KelompokPenilai;
  status: StatusPenugasan360;
  jawaban_json: JawabanMap;
  terbuka_json: TerbukaMap;
  dikirim_pada: string | null;
}

// ----------------------------------------------------------------------------
// STATUS SEL & OUTPUT TYPES
// ----------------------------------------------------------------------------

export type StatusSelMatriks =
  | "dinilai"
  | "tidak_ditanyakan"
  | "semua_no"
  | "opsional_kosong"
  | "belum_mengisi";

export type StatusSelPeserta = StatusSelMatriks | "disamarkan";

export interface SelDimensiKelompok {
  kelompok: KelompokOrangLain;
  status: StatusSelMatriks;
  skor: number | null;
  jumlah_penilai: number;
  jumlah_ragu: number;
  jumlah_no: number;
}

export interface BarisDimensiHc {
  dimensi_id: string;
  kode: string;
  nama: string;
  skor_360: number | null;
  skor_diri: number | null;
  selisih: number | null; // diri - skor_360
  sel: Record<KelompokOrangLain, SelDimensiKelompok>;
}

export interface ItemGapDimensi {
  dimensi_id: string;
  kode: string;
  nama: string;
  skor_diri: number;
  skor_360: number;
  selisih: number;
}

export interface SinyalPenilaiHc {
  penugasan_id: string;
  kelompok: KelompokPenilai;
  rata_rata: number | null;
  standar_deviasi: number | null;
  jumlah_butir: number;
  jumlah_ragu: number;
  persen_ragu: number;
  jumlah_no: number;
  straight_lining: boolean;
  ekstrem: boolean;
  ragu_tinggi: boolean;
}

export interface JawabanEsaiAnonim {
  terbuka_id: string;
  kode: string;
  judul: string;
  daftar: Array<{
    kelompok: KelompokPenilai;
    label_kelompok: string;
    teks: string;
  }>;
}

export interface HcReportDTO {
  versi: "hc";
  peserta: InputPesertaHitung;
  skala_min: number;
  skala_max: number;
  skor_360: number | null;
  skor_median_orang_lain: number | null;
  skor_diri: number | null;
  selisih_total: number | null;
  progres: {
    terkirim: number;
    draf: number;
    belum: number;
    total: number;
    orang_lain_terkirim: number;
    orang_lain_total: number;
    per_kelompok: Record<
      KelompokPenilai,
      { terkirim: number; total: number; skor: number | null }
    >;
  };
  dimensi: BarisDimensiHc[];
  titik_buta: ItemGapDimensi[];
  kekuatan_tersembunyi: ItemGapDimensi[];
  kualitas_data: {
    total_ragu: number;
    total_no: number;
    persen_ragu_total: number;
    peringatan_anonimitas: string[];
    sinyal_penilai: SinyalPenilaiHc[];
  };
  esai: JawabanEsaiAnonim[];
}

export interface KolomKelompokPeserta {
  kunci: string;
  label: string;
  terlebur: boolean;
  disamarkan: boolean;
  jumlah_penilai_terkirim: number;
  skor: number | null;
}

export interface BarisDimensiPeserta {
  dimensi_id: string;
  kode: string;
  nama: string;
  skor_360: number | null;
  skor_diri: number | null;
  selisih: number | null;
  sel: Record<
    string,
    {
      status: StatusSelPeserta;
      skor: number | null;
    }
  >;
}

/**
 * DTO ketat untuk peserta:
 * - Tidak mengandung esai, identitas penilai, atau sinyal per penilai.
 * - Kelompok `lebur_peserta = true` dilebur menjadi `atasan_pengurus`.
 * - Kelompok non-lebur dengan pengirim < min_anonimitas disamarkan di server.
 */
export interface ParticipantReportDTO {
  versi: "peserta";
  peserta: InputPesertaHitung;
  skala_min: number;
  skala_max: number;
  min_anonimitas: number;
  skor_360: number | null;
  skor_diri: number | null;
  selisih_total: number | null;
  jumlah_pengisi_orang_lain: number;
  kolom_kelompok: KolomKelompokPeserta[];
  dimensi: BarisDimensiPeserta[];
  titik_buta: ItemGapDimensi[];
  kekuatan_tersembunyi: ItemGapDimensi[];
}

export interface BarisPenilaiRinci {
  penugasan_id: string;
  penilai_id: string;
  nama: string;
  email: string;
  kelompok: KelompokPenilai;
  label_kelompok: string;
  dikirim_pada: string | null;
  skor_keseluruhan: number | null;
  skor_per_dimensi: Record<string, number | null>;
  jumlah_ragu: number;
  persen_ragu: number;
  jumlah_no: number;
  straight_lining: boolean;
  terbuka: Record<string, string>;
}

export interface NamedRaterReportDTO {
  versi: "rinci_penilai";
  peserta: InputPesertaHitung;
  skala_min: number;
  skala_max: number;
  dimensi: Array<{ id: string; kode: string; nama: string }>;
  terbuka: Array<{ id: string; kode: string; judul: string }>;
  penilai: BarisPenilaiRinci[];
}

export interface AnalisisButirItem {
  butir_id: string;
  kode: string;
  dimensi_kode: string;
  dimensi_nama: string;
  teks: string;
  total_responden: number;
  jumlah_ragu: number;
  persen_ragu: number;
  jumlah_no: number;
  persen_no: number;
  rata_rata: number | null;
}

export interface NarasiPesertaSlide {
  peserta_id: string;
  nama: string;
  jabatan: string | null;
  unit_nama: string | null;
  skor_360: number | null;
  skor_diri: number | null;
  selisih: number | null;
  cukup_data: boolean;
  kekuatan_relatif: Array<{ kode: string; nama: string; skor: number }>;
  prioritas_pengembangan: Array<{ kode: string; nama: string; skor: number }>;
  catatan_selisih: string;
}

export interface SlideSummaryDTO {
  skala_min: number;
  skala_max: number;
  peserta: Array<{
    id: string;
    nama: string;
    jabatan: string | null;
    unit_nama: string | null;
    skor_360: number | null;
    skor_diri: number | null;
    selisih: number | null;
    pengisi_selesai: number;
    pengisi_total: number;
    skor_per_dimensi: Record<string, number | null>;
  }>;
  dimensi: Array<{ id: string; kode: string; nama: string }>;
  tiga_dimensi_terendah_kelompok: Array<{
    dimensi_id: string;
    kode: string;
    nama: string;
    rata_rata: number;
    jumlah_dibawah_4: number;
  }>;
  dimensi_rentang_terlebar: {
    dimensi_id: string;
    kode: string;
    nama: string;
    min: number;
    max: number;
    rentang: number;
  } | null;
  narasi_peserta: NarasiPesertaSlide[];
}

// ----------------------------------------------------------------------------
// HELPER MATEMATIKA & RESOLUSI BUTIR
// ----------------------------------------------------------------------------

export function bulatkan2(nilai: number | null): number | null {
  if (nilai === null || Number.isNaN(nilai)) return null;
  return Math.round(nilai * 100) / 100;
}

function rataRata(angka: number[]): number | null {
  if (angka.length === 0) return null;
  return angka.reduce((acc, n) => acc + n, 0) / angka.length;
}

function median(angka: number[]): number | null {
  if (angka.length === 0) return null;
  const urut = [...angka].sort((a, b) => a - b);
  const tengah = Math.floor(urut.length / 2);
  if (urut.length % 2 === 1) return urut[tengah];
  return (urut[tengah - 1] + urut[tengah]) / 2;
}

function standarDeviasiPopulasi(angka: number[]): number | null {
  if (angka.length === 0) return null;
  const mean = rataRata(angka)!;
  const varians =
    angka.reduce((acc, n) => acc + (n - mean) ** 2, 0) / angka.length;
  return Math.sqrt(varians);
}

/**
 * Ambil seluruh butir aktif dari snapshot yang relevan untuk suatu kelompok penilai.
 */
export function resolusiButirKelompok(
  snapshot: SnapshotInstrumen360,
  kelompok: KelompokPenilai
): Array<SnapshotButir & { dimensi_id: string; dimensi_kode: string; dimensi_nama: string; dimensi_prolog: string | null }> {
  const hasil: Array<
    SnapshotButir & {
      dimensi_id: string;
      dimensi_kode: string;
      dimensi_nama: string;
      dimensi_prolog: string | null;
    }
  > = [];

  for (const dim of snapshot.dimensi) {
    for (const btr of dim.butir) {
      if (btr.kelompok_sasaran.includes(kelompok)) {
        hasil.push({
          ...btr,
          dimensi_id: dim.id,
          dimensi_kode: dim.kode,
          dimensi_nama: dim.nama,
          dimensi_prolog: dim.prolog,
        });
      }
    }
  }

  return hasil;
}

function butirDimensiUntukKelompok(
  dimensi: SnapshotDimensi,
  kelompok: KelompokPenilai
): SnapshotButir[] {
  return dimensi.butir.filter((b) => b.kelompok_sasaran.includes(kelompok));
}

interface SkorPenilaiDimensiResult {
  skor: number | null;
  jumlahNumerik: number;
  jumlahRagu: number;
  jumlahNo: number;
}

/**
 * Tahap 1: Hitung S_{p,d} untuk satu penugasan terkirim pada satu dimensi.
 */
function hitungSkorPenilaiPadaDimensi(
  penugasan: InputPenugasanHitung,
  dimensi: SnapshotDimensi,
  skalaMin: number,
  skalaMax: number
): SkorPenilaiDimensiResult {
  const butirRelevan = butirDimensiUntukKelompok(dimensi, penugasan.kelompok);
  const nilaiNumerik: number[] = [];
  let jumlahRagu = 0;
  let jumlahNo = 0;

  for (const btr of butirRelevan) {
    const jwb = penugasan.jawaban_json?.[btr.id];
    if (!jwb) continue;

    if (jwb.nilai === "NO") {
      jumlahNo += 1;
      continue;
    }

    if (
      typeof jwb.nilai === "number" &&
      jwb.nilai >= skalaMin &&
      jwb.nilai <= skalaMax
    ) {
      nilaiNumerik.push(jwb.nilai);
      if (jwb.ragu) {
        jumlahRagu += 1;
      }
    }
  }

  return {
    skor: rataRata(nilaiNumerik),
    jumlahNumerik: nilaiNumerik.length,
    jumlahRagu,
    jumlahNo,
  };
}

function hitungStatistikPenilaiUtuh(
  penugasan: InputPenugasanHitung,
  snapshot: SnapshotInstrumen360
): {
  rataRata: number | null;
  stdDev: number | null;
  jumlahNumerik: number;
  jumlahRagu: number;
  persenRagu: number;
  jumlahNo: number;
  straightLining: boolean;
  ekstrem: boolean;
  raguTinggi: boolean;
  skorPerDimensi: Record<string, number | null>;
} {
  const semuaAngka: number[] = [];
  let jumlahRagu = 0;
  let jumlahNo = 0;
  const skorPerDimensi: Record<string, number | null> = {};

  for (const dim of snapshot.dimensi) {
    const res = hitungSkorPenilaiPadaDimensi(
      penugasan,
      dim,
      snapshot.skala_min,
      snapshot.skala_max
    );
    skorPerDimensi[dim.id] = bulatkan2(res.skor);

    const butirRelevan = butirDimensiUntukKelompok(dim, penugasan.kelompok);
    for (const btr of butirRelevan) {
      const jwb = penugasan.jawaban_json?.[btr.id];
      if (!jwb) continue;
      if (jwb.nilai === "NO") {
        jumlahNo += 1;
      } else if (
        typeof jwb.nilai === "number" &&
        jwb.nilai >= snapshot.skala_min &&
        jwb.nilai <= snapshot.skala_max
      ) {
        semuaAngka.push(jwb.nilai);
        if (jwb.ragu) jumlahRagu += 1;
      }
    }
  }

  const mean = rataRata(semuaAngka);
  const std = standarDeviasiPopulasi(semuaAngka);
  const persenRagu =
    semuaAngka.length > 0 ? Math.round((jumlahRagu / semuaAngka.length) * 100) : 0;

  const straightLining =
    semuaAngka.length >= 4 && std !== null && std <= 0.15;
  const ekstrem =
    mean !== null &&
    (mean <= snapshot.skala_min + 0.35 || mean >= snapshot.skala_max - 0.35);
  const raguTinggi = persenRagu >= 30;

  return {
    rataRata: bulatkan2(mean),
    stdDev: bulatkan2(std),
    jumlahNumerik: semuaAngka.length,
    jumlahRagu,
    persenRagu,
    jumlahNo,
    straightLining,
    ekstrem,
    raguTinggi,
    skorPerDimensi,
  };
}

// ----------------------------------------------------------------------------
// MESIN INTI INTERNAL (SHARED OLEH HC & PESERTA)
// ----------------------------------------------------------------------------

interface HasilIntiPeserta {
  dimensiHc: BarisDimensiHc[];
  skor360: number | null;
  skorMedianOrangLain: number | null;
  skorDiri: number | null;
  selisihTotal: number | null;
  skorPerKelompok: Record<KelompokPenilai, number | null>;
  terkirimPerKelompok: Record<KelompokPenilai, number>;
  totalPerKelompok: Record<KelompokPenilai, number>;
  terkirimList: InputPenugasanHitung[];
  semuaPenugasan: InputPenugasanHitung[];
}

function hitungIntiPeserta(
  snapshot: SnapshotInstrumen360,
  bobot: BobotKelompokMap,
  penugasanPeserta: InputPenugasanHitung[]
): HasilIntiPeserta {
  const terkirimList = penugasanPeserta.filter((p) => p.status === "terkirim");

  const terkirimPerKelompok: Record<KelompokPenilai, number> = {
    advisor: 0,
    bawahan: 0,
    peer: 0,
    hcm: 0,
    sekum: 0,
    diri: 0,
  };
  const totalPerKelompok: Record<KelompokPenilai, number> = {
    advisor: 0,
    bawahan: 0,
    peer: 0,
    hcm: 0,
    sekum: 0,
    diri: 0,
  };

  for (const p of penugasanPeserta) {
    totalPerKelompok[p.kelompok] += 1;
    if (p.status === "terkirim") {
      terkirimPerKelompok[p.kelompok] += 1;
    }
  }

  // Kumpulkan skor dimensi mentah per kelompok untuk menghitung S_g
  const skorDimensiMentahPerKelompok: Record<KelompokPenilai, number[]> = {
    advisor: [],
    bawahan: [],
    peer: [],
    hcm: [],
    sekum: [],
    diri: [],
  };

  const dimensiHc: BarisDimensiHc[] = snapshot.dimensi.map((dim) => {
    const sel = {} as Record<KelompokOrangLain, SelDimensiKelompok>;

    // 1. Hitung per kelompok orang lain (5 kelompok)
    let pembilangBobot = 0;
    let penyebutBobot = 0;

    for (const g of KELOMPOK_ORANG_LAIN) {
      const butirUntukG = butirDimensiUntukKelompok(dim, g);
      const pengirimG = terkirimList.filter((p) => p.kelompok === g);

      if (butirUntukG.length === 0) {
        sel[g] = {
          kelompok: g,
          status: "tidak_ditanyakan",
          skor: null,
          jumlah_penilai: 0,
          jumlah_ragu: 0,
          jumlah_no: 0,
        };
        continue;
      }

      if (pengirimG.length === 0) {
        sel[g] = {
          kelompok: g,
          status: bobot[g]?.opsional ? "opsional_kosong" : "belum_mengisi",
          skor: null,
          jumlah_penilai: 0,
          jumlah_ragu: 0,
          jumlah_no: 0,
        };
        continue;
      }

      const skorPenilaiList: number[] = [];
      let totalRagu = 0;
      let totalNo = 0;

      for (const p of pengirimG) {
        const res = hitungSkorPenilaiPadaDimensi(
          p,
          dim,
          snapshot.skala_min,
          snapshot.skala_max
        );
        totalRagu += res.jumlahRagu;
        totalNo += res.jumlahNo;
        if (res.skor !== null) {
          skorPenilaiList.push(res.skor);
        }
      }

      const skorG = rataRata(skorPenilaiList);
      if (skorG === null) {
        sel[g] = {
          kelompok: g,
          status: "semua_no",
          skor: null,
          jumlah_penilai: pengirimG.length,
          jumlah_ragu: totalRagu,
          jumlah_no: totalNo,
        };
      } else {
        skorDimensiMentahPerKelompok[g].push(skorG);
        sel[g] = {
          kelompok: g,
          status: "dinilai",
          skor: bulatkan2(skorG),
          jumlah_penilai: skorPenilaiList.length,
          jumlah_ragu: totalRagu,
          jumlah_no: totalNo,
        };

        const w = bobot[g]?.bobot ?? 0;
        if (w > 0) {
          pembilangBobot += w * skorG;
          penyebutBobot += w;
        }
      }
    }

    // 2. Hitung penilaian diri pada dimensi ini
    const pengirimDiri = terkirimList.filter((p) => p.kelompok === "diri");
    const skorDiriList: number[] = [];
    for (const p of pengirimDiri) {
      const res = hitungSkorPenilaiPadaDimensi(
        p,
        dim,
        snapshot.skala_min,
        snapshot.skala_max
      );
      if (res.skor !== null) skorDiriList.push(res.skor);
    }
    const skorDiriMentah = rataRata(skorDiriList);
    if (skorDiriMentah !== null) {
      skorDimensiMentahPerKelompok.diri.push(skorDiriMentah);
    }

    // 3. Normalisasi bobot S_d
    const skor360Dim = penyebutBobot > 0 ? pembilangBobot / penyebutBobot : null;
    const selisihDim =
      skorDiriMentah !== null && skor360Dim !== null
        ? skorDiriMentah - skor360Dim
        : null;

    return {
      dimensi_id: dim.id,
      kode: dim.kode,
      nama: dim.nama,
      skor_360: bulatkan2(skor360Dim),
      skor_diri: bulatkan2(skorDiriMentah),
      selisih: bulatkan2(selisihDim),
      sel,
    };
  });

  // Hitung skor keseluruhan tiap kelompok (S_g) dan skor keseluruhan 360° (S_total)
  const skorPerKelompok: Record<KelompokPenilai, number | null> = {
    advisor: null,
    bawahan: null,
    peer: null,
    hcm: null,
    sekum: null,
    diri: null,
  };

  let pembilangTotal = 0;
  let penyebutTotal = 0;

  for (const g of KELOMPOK_ORANG_LAIN) {
    const avgG = rataRata(skorDimensiMentahPerKelompok[g]);
    skorPerKelompok[g] = bulatkan2(avgG);
    const w = bobot[g]?.bobot ?? 0;
    if (avgG !== null && w > 0) {
      pembilangTotal += w * avgG;
      penyebutTotal += w;
    }
  }

  const skorDiriTotalMentah = rataRata(skorDimensiMentahPerKelompok.diri);
  skorPerKelompok.diri = bulatkan2(skorDiriTotalMentah);

  const skor360Mentah =
    penyebutTotal > 0 ? pembilangTotal / penyebutTotal : null;
  const selisihTotalMentah =
    skorDiriTotalMentah !== null && skor360Mentah !== null
      ? skorDiriTotalMentah - skor360Mentah
      : null;

  // Median seluruh penilai orang lain (berbasis rata-rata individu tiap penilai)
  const skorIndividuOrangLain: number[] = [];
  for (const p of terkirimList) {
    if (p.kelompok === "diri") continue;
    const stat = hitungStatistikPenilaiUtuh(p, snapshot);
    if (stat.rataRata !== null) {
      skorIndividuOrangLain.push(stat.rataRata);
    }
  }

  return {
    dimensiHc,
    skor360: bulatkan2(skor360Mentah),
    skorMedianOrangLain: bulatkan2(median(skorIndividuOrangLain)),
    skorDiri: bulatkan2(skorDiriTotalMentah),
    selisihTotal: bulatkan2(selisihTotalMentah),
    skorPerKelompok,
    terkirimPerKelompok,
    totalPerKelompok,
    terkirimList,
    semuaPenugasan: penugasanPeserta,
  };
}

function hitungGapDimensi(dimensi: BarisDimensiHc[]): {
  titikButa: ItemGapDimensi[];
  kekuatanTersembunyi: ItemGapDimensi[];
} {
  const kandidat: ItemGapDimensi[] = dimensi
    .filter(
      (d): d is BarisDimensiHc & { skor_diri: number; skor_360: number; selisih: number } =>
        d.skor_diri !== null && d.skor_360 !== null && d.selisih !== null
    )
    .map((d) => ({
      dimensi_id: d.dimensi_id,
      kode: d.kode,
      nama: d.nama,
      skor_diri: d.skor_diri,
      skor_360: d.skor_360,
      selisih: d.selisih,
    }));

  const titikButa = kandidat
    .filter((k) => k.selisih > 0)
    .sort((a, b) => b.selisih - a.selisih)
    .slice(0, 3);

  const kekuatanTersembunyi = kandidat
    .filter((k) => k.selisih < 0)
    .sort((a, b) => a.selisih - b.selisih)
    .slice(0, 3);

  return { titikButa, kekuatanTersembunyi };
}

// ----------------------------------------------------------------------------
// 1. DTO VERSI HC (LENGKAP, TANPA NAMA PENILAI PADA ESAI)
// ----------------------------------------------------------------------------

export function buildHcReportDTO(args: {
  peserta: InputPesertaHitung;
  snapshot: SnapshotInstrumen360;
  bobot: BobotKelompokMap;
  kebijakan: Kebijakan360;
  penugasan: InputPenugasanHitung[];
}): HcReportDTO {
  const { peserta, snapshot, bobot, kebijakan, penugasan } = args;
  const inti = hitungIntiPeserta(snapshot, bobot, penugasan);
  const { titikButa, kekuatanTersembunyi } = hitungGapDimensi(inti.dimensiHc);

  let draf = 0;
  let belum = 0;
  let terkirim = 0;
  let orangLainTerkirim = 0;
  let orangLainTotal = 0;

  for (const p of penugasan) {
    if (p.status === "terkirim") terkirim += 1;
    else if (p.status === "draf") draf += 1;
    else belum += 1;

    if (p.kelompok !== "diri") {
      orangLainTotal += 1;
      if (p.status === "terkirim") orangLainTerkirim += 1;
    }
  }

  // Sinyal kualitas data HC
  let totalRagu = 0;
  let totalNo = 0;
  let totalButirNumerik = 0;
  const sinyalPenilai: SinyalPenilaiHc[] = [];

  for (const p of inti.terkirimList) {
    const stat = hitungStatistikPenilaiUtuh(p, snapshot);
    totalRagu += stat.jumlahRagu;
    totalNo += stat.jumlahNo;
    totalButirNumerik += stat.jumlahNumerik;

    sinyalPenilai.push({
      penugasan_id: p.id,
      kelompok: p.kelompok,
      rata_rata: stat.rataRata,
      standar_deviasi: stat.stdDev,
      jumlah_butir: stat.jumlahNumerik,
      jumlah_ragu: stat.jumlahRagu,
      persen_ragu: stat.persenRagu,
      jumlah_no: stat.jumlahNo,
      straight_lining: stat.straightLining,
      ekstrem: stat.ekstrem,
      ragu_tinggi: stat.raguTinggi,
    });
  }

  const peringatanAnonimitas: string[] = [];
  for (const g of KELOMPOK_ORANG_LAIN) {
    const cfg = bobot[g];
    if (!cfg || cfg.lebur_peserta) continue;
    const jml = inti.terkirimPerKelompok[g];
    if (jml > 0 && jml < kebijakan.min_anonimitas) {
      peringatanAnonimitas.push(
        `Kelompok ${cfg.label} baru memiliki ${jml} pengisi (< ambang anonimitas ${kebijakan.min_anonimitas}); skornya akan disamarkan pada Laporan Versi Peserta.`
      );
    }
  }

  // Jawaban esai anonim (hanya label kelompok, tanpa nama)
  const esai: JawabanEsaiAnonim[] = snapshot.terbuka.map((t) => {
    const daftar: JawabanEsaiAnonim["daftar"] = [];
    for (const p of inti.terkirimList) {
      const teks = p.terbuka_json?.[t.id]?.trim();
      if (teks) {
        daftar.push({
          kelompok: p.kelompok,
          label_kelompok: bobot[p.kelompok]?.label ?? p.kelompok,
          teks,
        });
      }
    }
    return {
      terbuka_id: t.id,
      kode: t.kode,
      judul: t.judul,
      daftar,
    };
  });

  return {
    versi: "hc",
    peserta,
    skala_min: snapshot.skala_min,
    skala_max: snapshot.skala_max,
    skor_360: inti.skor360,
    skor_median_orang_lain: inti.skorMedianOrangLain,
    skor_diri: inti.skorDiri,
    selisih_total: inti.selisihTotal,
    progres: {
      terkirim,
      draf,
      belum,
      total: penugasan.length,
      orang_lain_terkirim: orangLainTerkirim,
      orang_lain_total: orangLainTotal,
      per_kelompok: {
        advisor: {
          terkirim: inti.terkirimPerKelompok.advisor,
          total: inti.totalPerKelompok.advisor,
          skor: inti.skorPerKelompok.advisor,
        },
        bawahan: {
          terkirim: inti.terkirimPerKelompok.bawahan,
          total: inti.totalPerKelompok.bawahan,
          skor: inti.skorPerKelompok.bawahan,
        },
        peer: {
          terkirim: inti.terkirimPerKelompok.peer,
          total: inti.totalPerKelompok.peer,
          skor: inti.skorPerKelompok.peer,
        },
        hcm: {
          terkirim: inti.terkirimPerKelompok.hcm,
          total: inti.totalPerKelompok.hcm,
          skor: inti.skorPerKelompok.hcm,
        },
        sekum: {
          terkirim: inti.terkirimPerKelompok.sekum,
          total: inti.totalPerKelompok.sekum,
          skor: inti.skorPerKelompok.sekum,
        },
        diri: {
          terkirim: inti.terkirimPerKelompok.diri,
          total: inti.totalPerKelompok.diri,
          skor: inti.skorPerKelompok.diri,
        },
      },
    },
    dimensi: inti.dimensiHc,
    titik_buta: titikButa,
    kekuatan_tersembunyi: kekuatanTersembunyi,
    kualitas_data: {
      total_ragu: totalRagu,
      total_no: totalNo,
      persen_ragu_total:
        totalButirNumerik > 0
          ? Math.round((totalRagu / totalButirNumerik) * 100)
          : 0,
      peringatan_anonimitas: peringatanAnonimitas,
      sinyal_penilai: sinyalPenilai,
    },
    esai,
  };
}

// ----------------------------------------------------------------------------
// 2. DTO VERSI PESERTA (PENEGAKAN ANONIMITAS KETAT DI SERVER)
// ----------------------------------------------------------------------------

export function buildParticipantReportDTO(args: {
  peserta: InputPesertaHitung;
  snapshot: SnapshotInstrumen360;
  bobot: BobotKelompokMap;
  kebijakan: Kebijakan360;
  penugasan: InputPenugasanHitung[];
}): ParticipantReportDTO {
  const { peserta, snapshot, bobot, kebijakan, penugasan } = args;
  const inti = hitungIntiPeserta(snapshot, bobot, penugasan);
  const { titikButa, kekuatanTersembunyi } = hitungGapDimensi(inti.dimensiHc);

  const kelompokLebur = KELOMPOK_ORANG_LAIN.filter(
    (g) => bobot[g]?.lebur_peserta
  );
  const kelompokTerpisah = KELOMPOK_ORANG_LAIN.filter(
    (g) => !bobot[g]?.lebur_peserta
  );

  // Bangun kolom peserta: Atasan & Pengurus (hasil lebur) + kelompok terpisah (Bawahan, Peer, dll)
  const kolomKelompok: KolomKelompokPeserta[] = [];

  if (kelompokLebur.length > 0) {
    let pembilang = 0;
    let penyebut = 0;
    let totalPenilai = 0;

    for (const g of kelompokLebur) {
      totalPenilai += inti.terkirimPerKelompok[g];
      const s = inti.skorPerKelompok[g];
      const w = bobot[g]?.bobot ?? 0;
      if (s !== null && w > 0) {
        pembilang += w * s;
        penyebut += w;
      }
    }

    kolomKelompok.push({
      kunci: "atasan_pengurus",
      label: "Atasan & Pengurus",
      terlebur: true,
      disamarkan: false,
      jumlah_penilai_terkirim: totalPenilai,
      skor: bulatkan2(penyebut > 0 ? pembilang / penyebut : null),
    });
  }

  for (const g of kelompokTerpisah) {
    const jml = inti.terkirimPerKelompok[g];
    const disamarkan = jml > 0 && jml < kebijakan.min_anonimitas;
    kolomKelompok.push({
      kunci: g,
      label: bobot[g]?.label ?? g,
      terlebur: false,
      disamarkan,
      jumlah_penilai_terkirim: jml,
      skor: disamarkan ? null : inti.skorPerKelompok[g],
    });
  }

  const dimensiPeserta: BarisDimensiPeserta[] = inti.dimensiHc.map((dim) => {
    const sel: BarisDimensiPeserta["sel"] = {};

    if (kelompokLebur.length > 0) {
      let pembilang = 0;
      let penyebut = 0;
      let adaDitanyakan = false;
      let adaSemuaNo = false;
      let semuaOpsional = true;

      for (const g of kelompokLebur) {
        const s = dim.sel[g];
        if (s.status !== "tidak_ditanyakan") adaDitanyakan = true;
        if (s.status === "semua_no") adaSemuaNo = true;
        if (!bobot[g]?.opsional) semuaOpsional = false;
        const w = bobot[g]?.bobot ?? 0;
        if (s.status === "dinilai" && s.skor !== null && w > 0) {
          pembilang += w * s.skor;
          penyebut += w;
        }
      }

      if (penyebut > 0) {
        sel["atasan_pengurus"] = {
          status: "dinilai",
          skor: bulatkan2(pembilang / penyebut),
        };
      } else if (!adaDitanyakan) {
        sel["atasan_pengurus"] = { status: "tidak_ditanyakan", skor: null };
      } else if (adaSemuaNo) {
        sel["atasan_pengurus"] = { status: "semua_no", skor: null };
      } else if (semuaOpsional) {
        sel["atasan_pengurus"] = { status: "opsional_kosong", skor: null };
      } else {
        sel["atasan_pengurus"] = { status: "belum_mengisi", skor: null };
      }
    }

    for (const g of kelompokTerpisah) {
      const jml = inti.terkirimPerKelompok[g];
      const disamarkan = jml > 0 && jml < kebijakan.min_anonimitas;
      const s = dim.sel[g];

      if (disamarkan) {
        sel[g] = {
          status: s.status === "tidak_ditanyakan" ? "tidak_ditanyakan" : "disamarkan",
          skor: null,
        };
      } else {
        sel[g] = {
          status: s.status,
          skor: s.skor,
        };
      }
    }

    return {
      dimensi_id: dim.dimensi_id,
      kode: dim.kode,
      nama: dim.nama,
      skor_360: dim.skor_360,
      skor_diri: dim.skor_diri,
      selisih: dim.selisih,
      sel,
    };
  });

  const jumlahPengisiOrangLain = inti.terkirimList.filter(
    (p) => p.kelompok !== "diri"
  ).length;

  return {
    versi: "peserta",
    peserta,
    skala_min: snapshot.skala_min,
    skala_max: snapshot.skala_max,
    min_anonimitas: kebijakan.min_anonimitas,
    skor_360: inti.skor360,
    skor_diri: inti.skorDiri,
    selisih_total: inti.selisihTotal,
    jumlah_pengisi_orang_lain: jumlahPengisiOrangLain,
    kolom_kelompok: kolomKelompok,
    dimensi: dimensiPeserta,
    titik_buta: titikButa,
    kekuatan_tersembunyi: kekuatanTersembunyi,
  };
}

// ----------------------------------------------------------------------------
// 3. DTO LAPORAN RINCI PER PENILAI (KHUSUS HC + WAJIB AUDIT LOG)
// ----------------------------------------------------------------------------

export function buildNamedRaterReportDTO(args: {
  peserta: InputPesertaHitung;
  snapshot: SnapshotInstrumen360;
  bobot: BobotKelompokMap;
  penugasan: InputPenugasanHitung[];
}): NamedRaterReportDTO {
  const { peserta, snapshot, bobot, penugasan } = args;
  const urutanKelompok: Record<KelompokPenilai, number> = {
    advisor: 1,
    hcm: 2,
    sekum: 3,
    peer: 4,
    bawahan: 5,
    diri: 6,
  };

  const terkirim = penugasan
    .filter((p) => p.status === "terkirim")
    .sort((a, b) => {
      const diff = urutanKelompok[a.kelompok] - urutanKelompok[b.kelompok];
      if (diff !== 0) return diff;
      return (a.penilai_nama ?? "").localeCompare(b.penilai_nama ?? "", "id");
    });

  const penilai: BarisPenilaiRinci[] = terkirim.map((p) => {
    const stat = hitungStatistikPenilaiUtuh(p, snapshot);
    return {
      penugasan_id: p.id,
      penilai_id: p.penilai_id,
      nama: p.penilai_nama ?? "Tanpa Nama",
      email: p.penilai_email ?? "",
      kelompok: p.kelompok,
      label_kelompok: bobot[p.kelompok]?.label ?? p.kelompok,
      dikirim_pada: p.dikirim_pada,
      skor_keseluruhan: stat.rataRata,
      skor_per_dimensi: stat.skorPerDimensi,
      jumlah_ragu: stat.jumlahRagu,
      persen_ragu: stat.persenRagu,
      jumlah_no: stat.jumlahNo,
      straight_lining: stat.straightLining,
      terbuka: p.terbuka_json ?? {},
    };
  });

  return {
    versi: "rinci_penilai",
    peserta,
    skala_min: snapshot.skala_min,
    skala_max: snapshot.skala_max,
    dimensi: snapshot.dimensi.map((d) => ({
      id: d.id,
      kode: d.kode,
      nama: d.nama,
    })),
    terbuka: snapshot.terbuka.map((t) => ({
      id: t.id,
      kode: t.kode,
      judul: t.judul,
    })),
    penilai,
  };
}

// ----------------------------------------------------------------------------
// 4. ANALISIS BUTIR LINTAS SIKLUS (PERINGKAT RAGU & N/O)
// ----------------------------------------------------------------------------

export function hitungAnalisisButirSiklus(
  snapshot: SnapshotInstrumen360,
  semuaPenugasanTerkirim: InputPenugasanHitung[]
): AnalisisButirItem[] {
  const hasil: AnalisisButirItem[] = [];

  for (const dim of snapshot.dimensi) {
    for (const btr of dim.butir) {
      let totalResponden = 0;
      let jumlahRagu = 0;
      let jumlahNo = 0;
      const angka: number[] = [];

      for (const p of semuaPenugasanTerkirim) {
        if (p.status !== "terkirim") continue;
        if (!btr.kelompok_sasaran.includes(p.kelompok)) continue;

        const jwb = p.jawaban_json?.[btr.id];
        if (!jwb) continue;

        totalResponden += 1;
        if (jwb.nilai === "NO") {
          jumlahNo += 1;
        } else if (
          typeof jwb.nilai === "number" &&
          jwb.nilai >= snapshot.skala_min &&
          jwb.nilai <= snapshot.skala_max
        ) {
          angka.push(jwb.nilai);
          if (jwb.ragu) jumlahRagu += 1;
        }
      }

      const persenRagu =
        totalResponden > 0 ? Math.round((jumlahRagu / totalResponden) * 100) : 0;
      const persenNo =
        totalResponden > 0 ? Math.round((jumlahNo / totalResponden) * 100) : 0;

      hasil.push({
        butir_id: btr.id,
        kode: btr.kode,
        dimensi_kode: dim.kode,
        dimensi_nama: dim.nama,
        teks: btr.teks,
        total_responden: totalResponden,
        jumlah_ragu: jumlahRagu,
        persen_ragu: persenRagu,
        jumlah_no: jumlahNo,
        persen_no: persenNo,
        rata_rata: bulatkan2(rataRata(angka)),
      });
    }
  }

  return hasil.sort(
    (a, b) =>
      b.persen_ragu +
      b.persen_no -
      (a.persen_ragu + a.persen_no) || b.jumlah_ragu + b.jumlah_no - (a.jumlah_ragu + a.jumlah_no)
  );
}

// ----------------------------------------------------------------------------
// 5. SLIDE RINGKASAN 360° (3 HALAMAN 16:9 LANDSCAPE)
// ----------------------------------------------------------------------------

export function buildSlideSummaryDTO(args: {
  pesertaList: InputPesertaHitung[];
  snapshot: SnapshotInstrumen360;
  bobot: BobotKelompokMap;
  kebijakan: Kebijakan360;
  semuaPenugasan: InputPenugasanHitung[];
}): SlideSummaryDTO {
  const { pesertaList, snapshot, bobot, kebijakan, semuaPenugasan } = args;

  // Slide 1: Selalu urut alfabetis nama (BUKAN peringkat)
  const pesertaUrut = [...pesertaList].sort((a, b) =>
    a.nama.localeCompare(b.nama, "id")
  );

  const ringkasanPeserta = pesertaUrut.map((peserta) => {
    const penugasanP = semuaPenugasan.filter((x) => x.peserta_id === peserta.id);
    const hc = buildHcReportDTO({
      peserta,
      snapshot,
      bobot,
      kebijakan,
      penugasan: penugasanP,
    });

    const skorPerDimensi: Record<string, number | null> = {};
    for (const d of hc.dimensi) {
      skorPerDimensi[d.dimensi_id] = d.skor_360;
    }

    return {
      hc,
      baris: {
        id: peserta.id,
        nama: peserta.nama,
        jabatan: peserta.jabatan,
        unit_nama: peserta.unit_nama,
        skor_360: hc.skor_360,
        skor_diri: hc.skor_diri,
        selisih: hc.selisih_total,
        pengisi_selesai: hc.progres.orang_lain_terkirim,
        pengisi_total: hc.progres.orang_lain_total,
        skor_per_dimensi: skorPerDimensi,
      },
    };
  });

  // Tiga Dimensi Terendah pada Kelompok Ini (sistemik jika >= 2 orang di bawah 4,00)
  const kandidatTerendah: SlideSummaryDTO["tiga_dimensi_terendah_kelompok"] = [];
  let dimensiRentangTerlebar: SlideSummaryDTO["dimensi_rentang_terlebar"] = null;

  for (const dim of snapshot.dimensi) {
    const skorDimensiSemua = ringkasanPeserta
      .map((r) => r.baris.skor_per_dimensi[dim.id])
      .filter((v): v is number => v !== null);

    if (skorDimensiSemua.length === 0) continue;

    const jumlahDibawah4 = skorDimensiSemua.filter((v) => v < 4.0).length;
    const avg = bulatkan2(rataRata(skorDimensiSemua))!;

    if (jumlahDibawah4 >= 2) {
      kandidatTerendah.push({
        dimensi_id: dim.id,
        kode: dim.kode,
        nama: dim.nama,
        rata_rata: avg,
        jumlah_dibawah_4: jumlahDibawah4,
      });
    }

    if (skorDimensiSemua.length >= 2) {
      const minVal = Math.min(...skorDimensiSemua);
      const maxVal = Math.max(...skorDimensiSemua);
      const rentang = bulatkan2(maxVal - minVal)!;
      if (
        !dimensiRentangTerlebar ||
        rentang > dimensiRentangTerlebar.rentang
      ) {
        dimensiRentangTerlebar = {
          dimensi_id: dim.id,
          kode: dim.kode,
          nama: dim.nama,
          min: minVal,
          max: maxVal,
          rentang,
        };
      }
    }
  }

  kandidatTerendah.sort(
    (a, b) => a.rata_rata - b.rata_rata || b.jumlah_dibawah_4 - a.jumlah_dibawah_4
  );

  // Slide 3: Narasi terstruktur berbasis dimensi (menolak jika dimensi terukur < 3)
  const narasiPeserta: NarasiPesertaSlide[] = ringkasanPeserta.map(
    ({ hc, baris }) => {
      const dimensiTerukur = hc.dimensi
        .filter((d): d is BarisDimensiHc & { skor_360: number } => d.skor_360 !== null)
        .map((d) => ({ kode: d.kode, nama: d.nama, skor: d.skor_360 }));

      if (dimensiTerukur.length < 3) {
        return {
          peserta_id: baris.id,
          nama: baris.nama,
          jabatan: baris.jabatan,
          unit_nama: baris.unit_nama,
          skor_360: baris.skor_360,
          skor_diri: baris.skor_diri,
          selisih: baris.selisih,
          cukup_data: false,
          kekuatan_relatif: [],
          prioritas_pengembangan: [],
          catatan_selisih:
            "Data dimensi terukur belum mencukupi (minimal 3 dimensi terisi) untuk menyusun pembacaan terstruktur.",
        };
      }

      const urutTinggi = [...dimensiTerukur].sort((a, b) => b.skor - a.skor);
      const urutRendah = [...dimensiTerukur].sort((a, b) => a.skor - b.skor);

      const kekuatanRelatif = urutTinggi.slice(0, 2);
      const prioritasPengembangan = urutRendah.slice(0, 2);

      let catatanSelisih =
        "Penilaian diri belum tersedia sehingga selisih persepsi belum dapat dibandingkan.";
      if (baris.selisih !== null) {
        const ambang = kebijakan.ambang_gap ?? 0.5;
        if (baris.selisih >= ambang) {
          catatanSelisih = `Penilaian diri lebih tinggi +${baris.selisih.toFixed(2)} dibanding persepsi rekan kerja; perlu kalibrasi ekspektasi pada dimensi prioritas.`;
        } else if (baris.selisih <= -ambang) {
          catatanSelisih = `Penilaian diri lebih rendah ${baris.selisih.toFixed(2)} dibanding persepsi rekan kerja; terdapat kekuatan yang sudah diakui lingkungan sekitar.`;
        } else {
          catatanSelisih = `Penilaian diri selaras dengan persepsi rekan kerja (selisih ${baris.selisih >= 0 ? "+" : ""}${baris.selisih.toFixed(2)}).`;
        }
      }

      return {
        peserta_id: baris.id,
        nama: baris.nama,
        jabatan: baris.jabatan,
        unit_nama: baris.unit_nama,
        skor_360: baris.skor_360,
        skor_diri: baris.skor_diri,
        selisih: baris.selisih,
        cukup_data: true,
        kekuatan_relatif: kekuatanRelatif,
        prioritas_pengembangan: prioritasPengembangan,
        catatan_selisih: catatanSelisih,
      };
    }
  );

  return {
    skala_min: snapshot.skala_min,
    skala_max: snapshot.skala_max,
    peserta: ringkasanPeserta.map((r) => r.baris),
    dimensi: snapshot.dimensi.map((d) => ({
      id: d.id,
      kode: d.kode,
      nama: d.nama,
    })),
    tiga_dimensi_terendah_kelompok: kandidatTerendah.slice(0, 3),
    dimensi_rentang_terlebar: dimensiRentangTerlebar,
    narasi_peserta: narasiPeserta,
  };
}
