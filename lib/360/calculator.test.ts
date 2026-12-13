import { describe, expect, it } from "vitest";
import {
  buildHcReportDTO,
  buildNamedRaterReportDTO,
  buildParticipantReportDTO,
  buildSlideSummaryDTO,
  hitungAnalisisButirSiklus,
  type InputPenugasanHitung,
  type InputPesertaHitung,
} from "./calculator";
import {
  DEFAULT_BOBOT_KELOMPOK,
  DEFAULT_JANGKAR_6,
  DEFAULT_KEBIJAKAN_360,
  type SnapshotInstrumen360,
} from "./types";

const SNAPSHOT_CONTOH: SnapshotInstrumen360 = {
  instrumen_id: "inst-1",
  nama: "Instrumen Uji 360",
  skala_min: 1,
  skala_max: 6,
  jangkar: DEFAULT_JANGKAR_6,
  dimensi: [
    {
      id: "d1",
      kode: "D1",
      nama: "Arah Strategis",
      prolog: null,
      urutan: 1,
      butir: [
        {
          id: "b1",
          kode: "D1.1",
          teks: "menyampaikan arah kerja",
          kelompok_sasaran: ["advisor", "bawahan", "peer", "hcm", "sekum", "diri"],
          urutan: 1,
        },
        {
          id: "b2",
          kode: "D1.2",
          teks: "menyelaraskan tujuan",
          kelompok_sasaran: ["advisor", "bawahan", "peer", "hcm", "diri"],
          urutan: 2,
        },
      ],
    },
    {
      id: "d2",
      kode: "D2",
      nama: "Pengembangan Tim",
      prolog: null,
      urutan: 2,
      butir: [
        {
          id: "b3",
          kode: "D2.1",
          teks: "memberi umpan balik",
          kelompok_sasaran: ["advisor", "bawahan", "diri"],
          urutan: 1,
        },
        {
          id: "b4",
          kode: "D2.2",
          teks: "mendelegasikan tugas",
          kelompok_sasaran: ["advisor", "bawahan", "diri"],
          urutan: 2,
        },
      ],
    },
    {
      id: "d3",
      kode: "D3",
      nama: "Integritas",
      prolog: null,
      urutan: 3,
      butir: [
        {
          id: "b5",
          kode: "D3.1",
          teks: "konsisten ucapan dan tindakan",
          kelompok_sasaran: ["advisor", "bawahan", "peer", "hcm", "sekum", "diri"],
          urutan: 1,
        },
      ],
    },
  ],
  terbuka: [
    {
      id: "t1",
      kode: "T1",
      judul: "Kekuatan",
      placeholder: "",
      wajib: true,
      urutan: 1,
    },
  ],
};

const PESERTA_A: InputPesertaHitung = {
  id: "peserta-a",
  nama: "Budi Santoso",
  email: "budi@yhc.org",
  jabatan: "Kepala Unit",
  unit_nama: "Unit Operasional",
};

describe("Mesin Hitung 360° (calculator.ts)", () => {
  it("menormalisasi bobot saat kelompok opsional kosong & mengabaikan kelompok diri dari skor 360", () => {
    const penugasan: InputPenugasanHitung[] = [
      {
        id: "p-adv",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-adv",
        penilai_nama: "Advisor Satu",
        penilai_email: "adv@yhc.org",
        kelompok: "advisor",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: 6 },
          b2: { nilai: 4 }, // D1 = 5.0
          b3: { nilai: 4 },
          b4: { nilai: 4 }, // D2 = 4.0
          b5: { nilai: 6 }, // D3 = 6.0
        },
        terbuka_json: { t1: "Sangat strategis" },
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      {
        id: "p-baw1",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-baw1",
        penilai_nama: "Bawahan 1",
        penilai_email: "baw1@yhc.org",
        kelompok: "bawahan",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: 3 },
          b2: { nilai: 3 }, // D1 = 3.0
          b3: { nilai: 2 },
          b4: { nilai: 2 }, // D2 = 2.0
          b5: { nilai: 4 }, // D3 = 4.0
        },
        terbuka_json: { t1: "Perlu lebih sering coaching" },
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      {
        id: "p-diri",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-diri",
        penilai_nama: "Budi Santoso",
        penilai_email: "budi@yhc.org",
        kelompok: "diri",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: 6 },
          b2: { nilai: 6 }, // D1 = 6.0
          b3: { nilai: 6 },
          b4: { nilai: 6 }, // D2 = 6.0
          b5: { nilai: 6 }, // D3 = 6.0
        },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
    ];

    const hc = buildHcReportDTO({
      peserta: PESERTA_A,
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      kebijakan: DEFAULT_KEBIJAKAN_360,
      penugasan,
    });

    // Hanya advisor (bobot 20) dan bawahan (bobot 20) yang terisi -> bobot ternormalisasi 50/50
    // D1: (5 + 3) / 2 = 4.0
    expect(hc.dimensi[0].skor_360).toBe(4);
    expect(hc.dimensi[0].sel.sekum.status).toBe("opsional_kosong");
    expect(hc.dimensi[0].sel.peer.status).toBe("belum_mengisi");

    // D2: peer & hcm & sekum tidak ditanyakan di D2!
    expect(hc.dimensi[1].sel.peer.status).toBe("tidak_ditanyakan");
    expect(hc.dimensi[1].sel.hcm.status).toBe("tidak_ditanyakan");
    expect(hc.dimensi[1].sel.sekum.status).toBe("tidak_ditanyakan");
    expect(hc.dimensi[1].skor_360).toBe(3); // (4 + 2) / 2

    // Skor keseluruhan: Advisor avg = (5+4+6)/3 = 5.0, Bawahan avg = (3+2+4)/3 = 3.0 -> total 4.0
    // Skor Diri = 6.0 tidak boleh ikut mempengaruhi skor_360
    expect(hc.skor_360).toBe(4);
    expect(hc.skor_diri).toBe(6);
    expect(hc.selisih_total).toBe(2);
    expect(hc.titik_buta[0].kode).toBe("D2"); // selisih +3.0 terbesar
  });

  it("mengeluarkan jawaban N/O dari penyebut dan tetap menghitung skor ragu secara terpisah", () => {
    const penugasan: InputPenugasanHitung[] = [
      {
        id: "p-peer",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-peer",
        kelompok: "peer",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: "NO" },
          b2: { nilai: 5, ragu: true },
          b5: { nilai: "NO" },
        },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
    ];

    const hc = buildHcReportDTO({
      peserta: PESERTA_A,
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      kebijakan: DEFAULT_KEBIJAKAN_360,
      penugasan,
    });

    // D1: b1 adalah NO (dikeluarkan), b2 = 5 (ragu: true tetap dihitung) -> skor 5.0 (bukan 2.5!)
    expect(hc.dimensi[0].sel.peer.status).toBe("dinilai");
    expect(hc.dimensi[0].sel.peer.skor).toBe(5);
    expect(hc.dimensi[0].sel.peer.jumlah_no).toBe(1);
    expect(hc.dimensi[0].sel.peer.jumlah_ragu).toBe(1);

    // D3: satu-satunya butir b5 dijawab NO -> status semua_no, skor null
    expect(hc.dimensi[2].sel.peer.status).toBe("semua_no");
    expect(hc.dimensi[2].sel.peer.skor).toBeNull();
    expect(hc.kualitas_data.total_no).toBe(2);
    expect(hc.kualitas_data.total_ragu).toBe(1);
    expect(hc.kualitas_data.persen_ragu_total).toBe(100);
  });

  it("menegakkan anonimitas ketat pada buildParticipantReportDTO (lebur Atasan & Pengurus, samarkan < 3, hapus esai & nama)", () => {
    const penugasan: InputPenugasanHitung[] = [
      // Advisor (bobot 20, lebur_peserta = true)
      {
        id: "p-adv",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-adv",
        penilai_nama: "Rahasia Advisor",
        kelompok: "advisor",
        status: "terkirim",
        jawaban_json: { b1: { nilai: 6 }, b2: { nilai: 6 }, b3: { nilai: 6 }, b4: { nilai: 6 }, b5: { nilai: 6 } },
        terbuka_json: { t1: "Catatan rahasia advisor" },
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      // HCM (bobot 20, lebur_peserta = true)
      {
        id: "p-hcm",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-hcm",
        penilai_nama: "Rahasia HCM",
        kelompok: "hcm",
        status: "terkirim",
        jawaban_json: { b1: { nilai: 4 }, b2: { nilai: 4 }, b5: { nilai: 4 } },
        terbuka_json: { t1: "Catatan rahasia HCM" },
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      // Bawahan hanya 2 orang (< min_anonimitas 3) -> WAJIB disamarkan!
      {
        id: "p-baw1",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-baw1",
        penilai_nama: "Bawahan Rahasia 1",
        kelompok: "bawahan",
        status: "terkirim",
        jawaban_json: { b1: { nilai: 2 }, b2: { nilai: 2 }, b3: { nilai: 2 }, b4: { nilai: 2 }, b5: { nilai: 2 } },
        terbuka_json: { t1: "Esai rahasia bawahan" },
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      {
        id: "p-baw2",
        peserta_id: PESERTA_A.id,
        penilai_id: "r-baw2",
        penilai_nama: "Bawahan Rahasia 2",
        kelompok: "bawahan",
        status: "terkirim",
        jawaban_json: { b1: { nilai: 4 }, b2: { nilai: 4 }, b3: { nilai: 4 }, b4: { nilai: 4 }, b5: { nilai: 4 } },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      // Peer 3 orang (>= min_anonimitas 3) -> TAMPIL!
      ...([1, 2, 3] as const).map((i) => ({
        id: `p-peer-${i}`,
        peserta_id: PESERTA_A.id,
        penilai_id: `r-peer-${i}`,
        penilai_nama: `Peer ${i}`,
        kelompok: "peer" as const,
        status: "terkirim" as const,
        jawaban_json: { b1: { nilai: 5 }, b2: { nilai: 5 }, b5: { nilai: 5 } },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      })),
    ];

    const dto = buildParticipantReportDTO({
      peserta: PESERTA_A,
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      kebijakan: DEFAULT_KEBIJAKAN_360,
      penugasan,
    });

    // Atasan & Pengurus: rata-rata tertimbang Advisor (6, w=20) & HCM (4, w=20) -> 5.0
    const kolomAtasan = dto.kolom_kelompok.find((k) => k.kunci === "atasan_pengurus");
    expect(kolomAtasan?.terlebur).toBe(true);
    expect(kolomAtasan?.skor).toBe(5);

    // Bawahan (< 3 orang) disamarkan di level server (skor = null, status = 'disamarkan')
    const kolomBawahan = dto.kolom_kelompok.find((k) => k.kunci === "bawahan");
    expect(kolomBawahan?.disamarkan).toBe(true);
    expect(kolomBawahan?.skor).toBeNull();
    expect(dto.dimensi[0].sel.bawahan.status).toBe("disamarkan");
    expect(dto.dimensi[0].sel.bawahan.skor).toBeNull();

    // Peer (3 orang) tetap tampil
    const kolomPeer = dto.kolom_kelompok.find((k) => k.kunci === "peer");
    expect(kolomPeer?.disamarkan).toBe(false);
    expect(kolomPeer?.skor).toBe(5);

    // Verifikasi tidak ada kebocoran esai atau nama penilai di seluruh payload JSON
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain("Catatan rahasia");
    expect(serialized).not.toContain("Esai rahasia");
    expect(serialized).not.toContain("Rahasia Advisor");
    expect(serialized).not.toContain("Bawahan Rahasia");
    expect("esai" in dto).toBe(false);
  });

  it("mendeteksi straight-lining, peringkat butir ragu, dan menghasilkan Slide 16:9 terurut alfabetis", () => {
    const pesertaB: InputPesertaHitung = {
      id: "peserta-b",
      nama: "Andi Pratama",
      email: "andi@yhc.org",
      jabatan: "Manajer",
      unit_nama: "Unit Keuangan",
    };

    const penugasan: InputPenugasanHitung[] = [
      {
        id: "p-sl",
        peserta_id: PESERTA_A.id,
        penilai_id: "r1",
        penilai_nama: "Penilai Datar",
        penilai_email: "datar@yhc.org",
        kelompok: "bawahan",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: 3, ragu: true },
          b2: { nilai: 3, ragu: true },
          b3: { nilai: 3 },
          b4: { nilai: 3 },
          b5: { nilai: 3 },
        },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
      {
        id: "p-andi",
        peserta_id: pesertaB.id,
        penilai_id: "r2",
        penilai_nama: "Penilai Andi",
        penilai_email: "pa@yhc.org",
        kelompok: "bawahan",
        status: "terkirim",
        jawaban_json: {
          b1: { nilai: 3 },
          b2: { nilai: 3 },
          b3: { nilai: 5 },
          b4: { nilai: 5 },
          b5: { nilai: 6 },
        },
        terbuka_json: {},
        dikirim_pada: "2026-12-14T00:00:00Z",
      },
    ];

    const hcA = buildHcReportDTO({
      peserta: PESERTA_A,
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      kebijakan: DEFAULT_KEBIJAKAN_360,
      penugasan: penugasan.filter((p) => p.peserta_id === PESERTA_A.id),
    });

    expect(hcA.kualitas_data.sinyal_penilai[0].straight_lining).toBe(true);
    expect(hcA.kualitas_data.sinyal_penilai[0].ragu_tinggi).toBe(true); // 2/5 = 40% >= 30%

    const rinci = buildNamedRaterReportDTO({
      peserta: PESERTA_A,
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      penugasan: penugasan.filter((p) => p.peserta_id === PESERTA_A.id),
    });
    expect(rinci.penilai[0].nama).toBe("Penilai Datar");
    expect(rinci.penilai[0].straight_lining).toBe(true);

    const analisisButir = hitungAnalisisButirSiklus(SNAPSHOT_CONTOH, penugasan);
    expect(analisisButir[0].jumlah_ragu).toBe(1);

    const slide = buildSlideSummaryDTO({
      pesertaList: [PESERTA_A, pesertaB], // sengaja Budi dulu lalu Andi
      snapshot: SNAPSHOT_CONTOH,
      bobot: DEFAULT_BOBOT_KELOMPOK,
      kebijakan: DEFAULT_KEBIJAKAN_360,
      semuaPenugasan: penugasan,
    });

    // Slide 1 wajib urut alfabetis nama (Andi Pratama sebelum Budi Santoso)
    expect(slide.peserta.map((p) => p.nama)).toEqual([
      "Andi Pratama",
      "Budi Santoso",
    ]);
    // D1 keduanya 3.0 (< 4.00 untuk 2 orang) -> masuk dimensi terendah sistemik
    expect(slide.tiga_dimensi_terendah_kelompok[0].kode).toBe("D1");
    // D3 rentang 6.0 - 3.0 = 3.0 terlebar
    expect(slide.dimensi_rentang_terlebar?.kode).toBe("D3");
    expect(slide.dimensi_rentang_terlebar?.rentang).toBe(3);
    // Narasi memiliki 3 dimensi terukur -> cukup_data true
    expect(slide.narasi_peserta[0].cukup_data).toBe(true);
    expect(slide.narasi_peserta[0].kekuatan_relatif).toHaveLength(2);
  });
});
