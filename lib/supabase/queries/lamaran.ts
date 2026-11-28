/**
 * Query functions untuk data pelamar (lamaran lowongan kerja).
 *
 * Tabel `lamaran` memakai RLS tanpa policy sehingga hanya bisa diakses
 * lewat service key. Karena itu setiap query di sini wajib diawali
 * pengecekan peran (super_admin / hcm) memakai klien server biasa.
 */

import { cache } from "react";
import { createClient } from "../server";
import { createClientAdmin } from "../admin";
import {
  bagianWITA,
  geserBulan,
  kunciBulanSekarang,
} from "@/lib/periode-tren";

export const STATUS_LAMARAN = [
  "baru",
  "ditinjau",
  "wawancara",
  "ditawarkan",
  "diterima",
  "ditolak",
] as const;

export type StatusLamaran = (typeof STATUS_LAMARAN)[number];

export const LABEL_STATUS_LAMARAN: Record<string, string> = {
  baru: "Baru",
  ditinjau: "Sudah Ditinjau",
  wawancara: "Wawancara",
  ditawarkan: "Ditawarkan",
  diterima: "Diterima",
  ditolak: "Ditolak",
};

const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export type BarisLamaran = {
  id: number;
  nama: string;
  email: string;
  telepon: string;
  status: string;
  dilamar_di: string;
  dikecualikan_metrik: boolean;
  lowongan_id: number;
  judulLowongan: string;
  unitLowongan: string | null;
  slugLowongan: string | null;
};

export type StatistikLamaran = {
  total: number;
  bulanIni: number;
  bulanLalu: number;
  perStatus: { status: string; label: string; jumlah: number }[];
  perLowongan: { judul: string; jumlah: number }[];
  tren: { bulan: string; label: string; jumlah: number }[];
};

/**
 * Cek apakah pengguna saat ini berhak mengakses data pelamar.
 */
export async function cekAksesPelamar(): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", user.id)
    .maybeSingle();

  return profil?.peran === "super_admin" || profil?.peran === "hcm";
}

/**
 * Ambil daftar pelamar dengan filter, pencarian, dan paginasi.
 */
export const ambilDaftarLamaran = cache(
  async (filter?: {
    lowonganId?: number;
    status?: string;
    pencarian?: string;
    halaman?: number;
    ukuranHalaman?: number;
  }): Promise<{
    lamaran: BarisLamaran[];
    total: number;
    halaman: number;
    ukuranHalaman: number;
    totalHalaman: number;
  }> => {
    const halaman = filter?.halaman ?? 1;
    const ukuranHalaman = filter?.ukuranHalaman ?? 10;
    const dari = (halaman - 1) * ukuranHalaman;

    const admin = createClientAdmin();

    let query = admin
      .from("lamaran")
      .select(
        `
        id, nama, email, telepon, status, dilamar_di, dikecualikan_metrik,
        lowongan_id,
        lowongan:lowongan_id(id, judul, unit, slug)
      `,
        { count: "exact" }
      )
      .order("dilamar_di", { ascending: false });

    if (filter?.lowonganId) {
      query = query.eq("lowongan_id", filter.lowonganId);
    }

    if (filter?.status) {
      query = query.eq("status", filter.status);
    }

    if (filter?.pencarian) {
      query = query.or(
        `nama.ilike.%${filter.pencarian}%,email.ilike.%${filter.pencarian}%`
      );
    }

    const { data, count, error } = await query.range(
      dari,
      dari + ukuranHalaman - 1
    );

    if (error) {
      throw new Error(`Gagal mengambil daftar pelamar: ${error.message}`);
    }

    const lamaran: BarisLamaran[] = (data ?? []).map((baris) => {
      const lowongan = baris.lowongan as unknown as
        | { id: number; judul: string; unit: string | null; slug: string | null }
        | null;
      return {
        id: baris.id,
        nama: baris.nama,
        email: baris.email,
        telepon: baris.telepon,
        status: baris.status,
        dilamar_di: baris.dilamar_di,
        dikecualikan_metrik: baris.dikecualikan_metrik,
        lowongan_id: baris.lowongan_id,
        judulLowongan: lowongan?.judul ?? "Lowongan dihapus",
        unitLowongan: lowongan?.unit ?? null,
        slugLowongan: lowongan?.slug ?? null,
      };
    });

    return {
      lamaran,
      total: count ?? 0,
      halaman,
      ukuranHalaman,
      totalHalaman: Math.ceil((count ?? 0) / ukuranHalaman),
    };
  }
);

/**
 * Ambil satu lamaran beserta detail lowongannya.
 */
export const ambilDetailLamaran = cache(
  async (id: number): Promise<BarisLamaran & { path_cv: string; persetujuan_data_di: string } | null> => {
    const admin = createClientAdmin();

    const { data, error } = await admin
      .from("lamaran")
      .select(
        `
        id, nama, email, telepon, status, dilamar_di, dikecualikan_metrik,
        path_cv, persetujuan_data_di, lowongan_id,
        lowongan:lowongan_id(id, judul, unit, slug)
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;

    const lowongan = data.lowongan as unknown as
      | { id: number; judul: string; unit: string | null; slug: string | null }
      | null;

    return {
      id: data.id,
      nama: data.nama,
      email: data.email,
      telepon: data.telepon,
      status: data.status,
      dilamar_di: data.dilamar_di,
      dikecualikan_metrik: data.dikecualikan_metrik,
      path_cv: data.path_cv,
      persetujuan_data_di: data.persetujuan_data_di,
      lowongan_id: data.lowongan_id,
      judulLowongan: lowongan?.judul ?? "Lowongan dihapus",
      unitLowongan: lowongan?.unit ?? null,
      slugLowongan: lowongan?.slug ?? null,
    };
  }
);

/**
 * Buat tautan sementara (signed URL) untuk mengunduh CV pelamar.
 * Bucket bersifat privat sehingga wajib memakai service key.
 */
export async function buatTautanCv(pathCv: string): Promise<string | null> {
  const admin = createClientAdmin();

  const { data, error } = await admin.storage
    .from("cv-pelamar")
    .createSignedUrl(pathCv, 300);

  if (error) {
    console.error("Gagal membuat tautan CV:", error.message);
    return null;
  }

  return data?.signedUrl ?? null;
}

/**
 * Statistik pelamar untuk dashboard beranda: total, tren bulanan, sebaran
 * status, dan sebaran per lowongan.
 */
export const ambilStatistikLamaran = cache(async (): Promise<StatistikLamaran> => {
  const admin = createClientAdmin();

  const { data, error } = await admin
    .from("lamaran")
    .select(
      `
      id, status, dilamar_di, dikecualikan_metrik, lowongan_id,
      lowongan:lowongan_id(id, judul)
    `
    );

  if (error) {
    console.error("Gagal mengambil statistik pelamar:", error.message);
    return {
      total: 0,
      bulanIni: 0,
      bulanLalu: 0,
      perStatus: [],
      perLowongan: [],
      tren: [],
    };
  }

  const baris = data ?? [];
  const bulanBerjalan = kunciBulanSekarang();
  const bulanSebelumnya = geserBulan(bulanBerjalan, -1);

  const penghitungStatus = new Map<string, number>();
  const penghitungLowongan = new Map<string, number>();
  const penghitungBulan = new Map<string, number>();

  let total = 0;
  let bulanIni = 0;
  let bulanLalu = 0;

  for (const item of baris) {
    // Lamaran yang dikecualikan tidak masuk hitungan metrik
    if (item.dikecualikan_metrik) continue;

    total += 1;

    penghitungStatus.set(
      item.status,
      (penghitungStatus.get(item.status) ?? 0) + 1
    );

    const lowongan = item.lowongan as unknown as { judul: string } | null;
    const judul = lowongan?.judul ?? "Lowongan dihapus";
    penghitungLowongan.set(judul, (penghitungLowongan.get(judul) ?? 0) + 1);

    const bulan = bagianWITA(item.dilamar_di).bulan;
    penghitungBulan.set(bulan, (penghitungBulan.get(bulan) ?? 0) + 1);
    if (bulan === bulanBerjalan) bulanIni += 1;
    if (bulan === bulanSebelumnya) bulanLalu += 1;
  }

  const kunciTren = Array.from({ length: 6 }, (_, i) =>
    geserBulan(bulanBerjalan, i - 5)
  );

  return {
    total,
    bulanIni,
    bulanLalu,
    perStatus: [...penghitungStatus.entries()]
      .map(([status, jumlah]) => ({
        status,
        label: LABEL_STATUS_LAMARAN[status] ?? status,
        jumlah,
      }))
      .sort((a, b) => b.jumlah - a.jumlah),
    perLowongan: [...penghitungLowongan.entries()]
      .map(([judul, jumlah]) => ({ judul, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6),
    tren: kunciTren.map((bulan) => ({
      bulan,
      label: NAMA_BULAN[Number(bulan.slice(5, 7)) - 1] ?? bulan,
      jumlah: penghitungBulan.get(bulan) ?? 0,
    })),
  };
});
