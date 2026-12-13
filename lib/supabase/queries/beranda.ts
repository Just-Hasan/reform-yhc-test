/**
 * Query functions untuk dashboard Beranda.
 *
 * Semua query memakai klien server sehingga RLS tetap berlaku: pengguna
 * hanya melihat pekerjaan yang memang berhak ia lihat (privat/non-privat).
 */

import { cache } from "react";
import { createClient } from "../server";
import {
  bagianWITA,
  kunciBulanSekarang,
  type BarisTren,
} from "@/lib/periode-tren";

// =====================================================
// Types
// =====================================================

export type RingkasanPekerjaan = {
  total: number;
  /** Pekerjaan disetujui yang belum selesai (masih berjalan). */
  aktif: number;
  /** Jumlah pekerjaan yang sudah beres. */
  selesai: number;
  /** Jumlah pekerjaan yang dibuat bulan berjalan. */
  bulanIni: number;
  /** Persentase rata-rata penyelesaian seluruh pekerjaan terlihat. */
  rataPersentase: number;
  /** Jumlah pekerjaan per jenis pekerjaan. */
  jenis: { harian: number; proyek: number; kolaborasi: number };
};

export type BarisPekerjaanRingkas = {
  id: number;
  nama: string;
  jenis: string;
  status_persetujuan: string;
  hasil: string | null;
  tanggal: string;
  privat: boolean;
  persentase: number | null;
  penanggung_jawab: string | null;
};

// =====================================================
// Query Functions
// =====================================================

/**
 * Ambil seluruh pekerjaan yang terlihat oleh pengguna beserta persentase
 * penyelesaiannya, lalu agregasi menjadi ringkasan dashboard.
 */
export const ambilRingkasanPekerjaan = cache(async (): Promise<RingkasanPekerjaan> => {
  const supabase = await createClient();

  const [pekerjaanResult, persentaseResult] = await Promise.all([
    supabase
      .from("pekerjaan")
      .select(
        "id, jenis, status_persetujuan, hasil, dibuat_di, tanggal, privat, penanggung_jawab_id"
      )
      .is("dihapus_di", null),
    supabase
      .from("view_persentase_pekerjaan")
      .select("pekerjaan_id, persentase"),
  ]);

  const pekerjaan = pekerjaanResult.data ?? [];
  const persentase = new Map<number, number>();
  for (const baris of persentaseResult.data ?? []) {
    if (baris.pekerjaan_id != null) {
      persentase.set(baris.pekerjaan_id, baris.persentase ?? 0);
    }
  }

  const bulanBerjalan = kunciBulanSekarang();

  const ringkasan: RingkasanPekerjaan = {
    total: pekerjaan.length,
    aktif: 0,
    selesai: 0,
    bulanIni: 0,
    rataPersentase: 0,
    jenis: { harian: 0, proyek: 0, kolaborasi: 0 },
  };

  let jumlahPersentase = 0;

  for (const p of pekerjaan) {
    if (p.hasil === "selesai") {
      ringkasan.selesai += 1;
    }

    // Aktif = sudah disetujui dan belum selesai/dibatalkan
    if (
      p.status_persetujuan === "disetujui" &&
      p.hasil !== "selesai" &&
      p.hasil !== "dibatalkan"
    ) {
      ringkasan.aktif += 1;
    }

    if (p.jenis in ringkasan.jenis) {
      ringkasan.jenis[p.jenis as keyof typeof ringkasan.jenis] += 1;
    }

    if (bagianWITA(p.dibuat_di).bulan === bulanBerjalan) {
      ringkasan.bulanIni += 1;
    }

    const nilaiPersentase = persentase.get(p.id);
    if (typeof nilaiPersentase === "number") {
      jumlahPersentase += nilaiPersentase;
    }
  }

  ringkasan.rataPersentase =
    pekerjaan.length > 0 ? Math.round(jumlahPersentase / pekerjaan.length) : 0;

  return ringkasan;
});

/**
 * Data mentah pekerjaan untuk perhitungan grafik tren.
 *
 * Penghitungan tren dilakukan di sisi klien (lihat `lib/periode-tren.ts`)
 * supaya mengganti periode tidak perlu memanggil server lagi.
 */
export const ambilDataTrenPekerjaan = cache(async (): Promise<BarisTren[]> => {
  const supabase = await createClient();

  const { data } = await supabase
    .from("pekerjaan")
    .select("dibuat_di, hasil")
    .is("dihapus_di", null);

  return data ?? [];
});


/**
 * Daftar pekerjaan terbaru yang terlihat oleh pengguna.
 */
export const ambilPekerjaanTerbaru = cache(
  async (limit = 6): Promise<BarisPekerjaanRingkas[]> => {
    const supabase = await createClient();

    const { data } = await supabase
      .from("pekerjaan")
      .select(
        `
        id, nama, jenis, status_persetujuan, hasil, tanggal, privat,
        penanggung_jawab:penanggung_jawab_id(id, nama)
      `
      )
      .is("dihapus_di", null)
      .order("dibuat_di", { ascending: false })
      .limit(limit);

    const pekerjaan = data ?? [];
    const ids = pekerjaan.map((p) => p.id);

    const { data: persentase } = await supabase
      .from("view_persentase_pekerjaan")
      .select("pekerjaan_id, persentase")
      .in(
        "pekerjaan_id",
        ids.length > 0 ? ids : [0]
      );

    const petaPersentase = new Map<number, number>();
    for (const baris of persentase ?? []) {
      if (baris.pekerjaan_id != null) {
        petaPersentase.set(baris.pekerjaan_id, baris.persentase ?? 0);
      }
    }

    return pekerjaan.map((p) => {
      const penanggungJawab = p.penanggung_jawab as unknown as
        | { id: string; nama: string }
        | null;
      return {
        id: p.id,
        nama: p.nama,
        jenis: p.jenis,
        status_persetujuan: p.status_persetujuan,
        hasil: p.hasil,
        tanggal: p.tanggal,
        privat: p.privat,
        persentase: petaPersentase.get(p.id) ?? null,
        penanggung_jawab: penanggungJawab?.nama ?? null,
      };
    });
  }
);

/**
 * Antrean persetujuan yang menunggu tindakan HCM.
 */
export const ambilAntreanPersetujuanRingkas = cache(
  async (limit = 5): Promise<BarisPekerjaanRingkas[]> => {
    const supabase = await createClient();

    const { data } = await supabase
      .from("pekerjaan")
      .select(
        `
        id, nama, jenis, status_persetujuan, hasil, tanggal, privat,
        penanggung_jawab:penanggung_jawab_id(id, nama)
      `
      )
      .eq("status_persetujuan", "menunggu_persetujuan")
      .is("dihapus_di", null)
      .order("dibuat_di", { ascending: false })
      .limit(limit);

    return (data ?? []).map((p) => {
      const penanggungJawab = p.penanggung_jawab as unknown as
        | { id: string; nama: string }
        | null;
      return {
        id: p.id,
        nama: p.nama,
        jenis: p.jenis,
        status_persetujuan: p.status_persetujuan,
        hasil: p.hasil,
        tanggal: p.tanggal,
        privat: p.privat,
        persentase: null,
        penanggung_jawab: penanggungJawab?.nama ?? null,
      };
    });
  }
);
