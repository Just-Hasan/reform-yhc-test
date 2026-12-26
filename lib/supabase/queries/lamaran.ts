/**
 * Query functions untuk data pelamar (lamaran lowongan kerja).
 *
 * Tabel `lamaran` memakai RLS tanpa policy sehingga hanya bisa diakses
 * lewat service key. Karena itu setiap query di sini wajib diawali
 * pengecekan peran (super_admin / hcm) memakai klien server biasa.
 */

import { cache } from "react";
import { createClientAdmin } from "../admin";
import { ambilProfilSaya } from "./pengguna";
import {
  bagianWITA,
  geserBulan,
  kunciBulanSekarang,
} from "@/lib/periode-tren";
import type { PrioritasKandidat } from "@/lib/status";
import {
  normalisasiStatusRekrutmen,
  STATUS_REKRUTMEN,
  type DokumenTambahanItem,
  type ModeTesTertulis,
  type StatusRekrutmen,
  type SubStatusTes,
} from "@/lib/rekrutmen/tahapan";
import type { StatusEkstrakCv } from "@/lib/rekrutmen/cv-matcher";

export const STATUS_LAMARAN = STATUS_REKRUTMEN;
export type StatusLamaran = StatusRekrutmen;

export const LABEL_STATUS_LAMARAN: Record<string, string> = {
  baru: "Apply",
  ditinjau: "Ditinjau",
  tes_tertulis: "Tes Tertulis",
  wawancara: "Wawancara Tahap 1",
  wawancara_1: "Wawancara Tahap 1",
  wawancara_2: "Wawancara Tahap 2",
  psikotest: "Psikotest",
  wawancara_manajemen: "Wawancara Manajemen",
  ditawarkan: "Offering",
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
  prioritas: PrioritasKandidat;
  dilamar_di: string;
  dikecualikan_metrik: boolean;
  lowongan_id: number;
  judulLowongan: string;
  unitLowongan: string | null;
  slugLowongan: string | null;
  mode_tes_tertulis: ModeTesTertulis | null;
  sub_status_tes: SubStatusTes | null;
  ada_cover_letter: boolean;
  jumlah_dokumen_tambahan: number;
  ada_hasil_tes: boolean;
  status_ekstrak_cv: StatusEkstrakCv;
  skor_kecocokan: number | null;
  kata_kunci_cocok: string[];
};

export type DetailLamaranLengkap = BarisLamaran & {
  path_cv: string;
  persetujuan_data_di: string;
  cover_letter_teks: string | null;
  path_cover_letter: string | null;
  dokumen_tambahan: DokumenTambahanItem[];
  instruksi_tes: string | null;
  path_hasil_tes: string | null;
  nama_hasil_tes: string | null;
  hasil_tes_diunggah_di: string | null;
  status_sebelum_ditolak: string | null;
  tahapanLowongan: StatusRekrutmen[];
};

export type HitunganPerTahap = {
  semua: number;
  perStatus: Record<StatusRekrutmen, number>;
};

export type UrutanLamaran =
  | "terbaru"
  | "terlama"
  | "prioritas_desc"
  | "skor_desc"
  | "nama_asc"
  | "nama_desc";

function normalisasiPrioritas(v: unknown): PrioritasKandidat {
  if (v === "tinggi" || v === "rendah") return v;
  return "normal";
}

function normalisasiStatusEkstrak(v: unknown): StatusEkstrakCv {
  if (
    v === "teks" ||
    v === "scan_non_ats" ||
    v === "ocr" ||
    v === "gagal"
  ) {
    return v;
  }
  return "belum";
}

function sanitasiKataPencarian(raw: string): string {
  return raw.replace(/[,()%*\\]/g, " ").trim().slice(0, 120);
}

export type StatistikLamaran = {
  total: number;
  bulanIni: number;
  bulanLalu: number;
  perStatus: { status: string; label: string; jumlah: number }[];
  funnel: { status: string; label: string; jumlah: number }[];
  perLowongan: { judul: string; jumlah: number }[];
  tren: { bulan: string; label: string; jumlah: number }[];
  /** Rata-rata hari dari melamar (dilamar_di) hingga diterima (diterima_di). */
  timeToHireHari: number | null;
  /** Rata-rata hari dari requisisi disetujui / terbit hingga diterima. */
  timeToFillHari: number | null;
  /** Jumlah kandidat diterima yang valid untuk metrik. */
  jumlahDiterima: number;
};

/**
 * Cek apakah pengguna saat ini berhak mengakses data pelamar (ter-cache per request).
 */
export async function cekAksesPelamar(): Promise<boolean> {
  const profil = await ambilProfilSaya();
  return profil?.peran === "super_admin" || profil?.peran === "hcm";
}

/**
 * Ambil daftar pelamar dengan filter, pencarian Postgres (pg_trgm), pengurutan, dan paginasi range(from, to).
 */
export const ambilDaftarLamaran = cache(
  async (filter?: {
    lowonganId?: number;
    status?: string;
    prioritas?: PrioritasKandidat;
    pencarian?: string;
    urut?: UrutanLamaran;
    halaman?: number;
    ukuranHalaman?: number;
  }): Promise<{
    lamaran: BarisLamaran[];
    total: number;
    halaman: number;
    ukuranHalaman: number;
    totalHalaman: number;
  }> => {
    const halaman = Math.max(1, filter?.halaman ?? 1);
    const ukuranHalaman = Math.min(100, Math.max(1, filter?.ukuranHalaman ?? 12));
    const dari = (halaman - 1) * ukuranHalaman;
    const sampai = dari + ukuranHalaman - 1;
    const urut: UrutanLamaran = filter?.urut ?? "terbaru";
    const kata = filter?.pencarian ? sanitasiKataPencarian(filter.pencarian) : "";

    const admin = createClientAdmin();

    const bangunQuery = (mode: "penuh" | "prioritas_saja" | "dasar") => {
      const kolom =
        mode === "penuh"
          ? `id, nama, email, telepon, status, prioritas, dilamar_di, dikecualikan_metrik,
             mode_tes_tertulis, sub_status_tes, cover_letter_teks, path_cover_letter,
             dokumen_tambahan_json, path_hasil_tes, status_ekstrak_cv, skor_kecocokan, kata_kunci_cocok_json,
             lowongan_id, lowongan:lowongan_id(id, judul, unit, slug)`
          : mode === "prioritas_saja"
            ? `id, nama, email, telepon, status, prioritas, dilamar_di, dikecualikan_metrik, lowongan_id, lowongan:lowongan_id(id, judul, unit, slug)`
            : `id, nama, email, telepon, status, dilamar_di, dikecualikan_metrik, lowongan_id, lowongan:lowongan_id(id, judul, unit, slug)`;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q = (admin as any).from("lamaran").select(kolom, { count: "exact" });

      if (filter?.lowonganId) {
        q = q.eq("lowongan_id", filter.lowonganId);
      }

      if (filter?.status) {
        if (filter.status === "wawancara_1") {
          q = q.in("status", ["wawancara_1", "wawancara"]);
        } else {
          q = q.eq("status", filter.status);
        }
      }

      if (mode !== "dasar" && filter?.prioritas) {
        q = q.eq("prioritas", filter.prioritas);
      }

      if (kata) {
        q = q.or(
          `nama.ilike.%${kata}%,email.ilike.%${kata}%,telepon.ilike.%${kata}%`
        );
      }

      switch (urut) {
        case "terlama":
          q = q
            .order("dilamar_di", { ascending: true })
            .order("id", { ascending: true });
          break;
        case "nama_asc":
          q = q
            .order("nama", { ascending: true })
            .order("id", { ascending: false });
          break;
        case "nama_desc":
          q = q
            .order("nama", { ascending: false })
            .order("id", { ascending: false });
          break;
        case "skor_desc":
          if (mode === "penuh") {
            q = q
              .order("skor_kecocokan", { ascending: false, nullsFirst: false })
              .order("dilamar_di", { ascending: false });
          } else {
            q = q
              .order("dilamar_di", { ascending: false })
              .order("id", { ascending: false });
          }
          break;
        case "prioritas_desc":
          if (mode !== "dasar") {
            q = q
              .order("prioritas", { ascending: false })
              .order("dilamar_di", { ascending: false })
              .order("id", { ascending: false });
          } else {
            q = q
              .order("dilamar_di", { ascending: false })
              .order("id", { ascending: false });
          }
          break;
        case "terbaru":
        default:
          q = q
            .order("dilamar_di", { ascending: false })
            .order("id", { ascending: false });
          break;
      }

      return q.range(dari, sampai);
    };

    let hasil = await bangunQuery("penuh");
    if (hasil.error && hasil.error.code === "42703") {
      hasil = await bangunQuery("prioritas_saja");
    }
    if (hasil.error && hasil.error.code === "42703") {
      hasil = await bangunQuery("dasar");
    }

    if (hasil.error) {
      throw new Error(`Gagal mengambil daftar pelamar: ${hasil.error.message}`);
    }

    const rows = (hasil.data ?? []) as Array<{
      id: number;
      nama: string;
      email: string;
      telepon: string;
      status: string;
      prioritas?: string | null;
      dilamar_di: string;
      dikecualikan_metrik: boolean;
      mode_tes_tertulis?: ModeTesTertulis | null;
      sub_status_tes?: SubStatusTes | null;
      cover_letter_teks?: string | null;
      path_cover_letter?: string | null;
      dokumen_tambahan_json?: DokumenTambahanItem[] | null;
      path_hasil_tes?: string | null;
      status_ekstrak_cv?: string | null;
      skor_kecocokan?: number | string | null;
      kata_kunci_cocok_json?: string[] | null;
      lowongan_id: number;
      lowongan:
        | { id: number; judul: string; unit: string | null; slug: string | null }
        | null;
    }>;

    const lamaran: BarisLamaran[] = rows.map((baris) => {
      const lowongan = Array.isArray(baris.lowongan)
        ? baris.lowongan[0]
        : baris.lowongan;
      const skorAngka =
        baris.skor_kecocokan !== null && baris.skor_kecocokan !== undefined
          ? Number(baris.skor_kecocokan)
          : null;
      return {
        id: baris.id,
        nama: baris.nama,
        email: baris.email,
        telepon: baris.telepon,
        status: normalisasiStatusRekrutmen(baris.status),
        prioritas: normalisasiPrioritas(baris.prioritas),
        dilamar_di: baris.dilamar_di,
        dikecualikan_metrik: baris.dikecualikan_metrik,
        lowongan_id: baris.lowongan_id,
        judulLowongan: lowongan?.judul ?? "Lowongan dihapus",
        unitLowongan: lowongan?.unit ?? null,
        slugLowongan: lowongan?.slug ?? null,
        mode_tes_tertulis: baris.mode_tes_tertulis ?? null,
        sub_status_tes: baris.sub_status_tes ?? null,
        ada_cover_letter: Boolean(
          baris.path_cover_letter || baris.cover_letter_teks?.trim()
        ),
        jumlah_dokumen_tambahan: Array.isArray(baris.dokumen_tambahan_json)
          ? baris.dokumen_tambahan_json.length
          : 0,
        ada_hasil_tes: Boolean(baris.path_hasil_tes),
        status_ekstrak_cv: normalisasiStatusEkstrak(baris.status_ekstrak_cv),
        skor_kecocokan:
          skorAngka !== null && Number.isFinite(skorAngka) ? skorAngka : null,
        kata_kunci_cocok: Array.isArray(baris.kata_kunci_cocok_json)
          ? baris.kata_kunci_cocok_json
          : [],
      };
    });

    const total = hasil.count ?? 0;
    return {
      lamaran,
      total,
      halaman,
      ukuranHalaman,
      totalHalaman: Math.max(1, Math.ceil(total / ukuranHalaman)),
    };
  }
);

/**
 * Hitung jumlah pelamar per tahap (10 status HRMS) untuk Pipeline Funnel Strip.
 */
export const ambilHitunganPerTahap = cache(
  async (filter?: {
    lowonganId?: number;
    prioritas?: PrioritasKandidat;
    pencarian?: string;
  }): Promise<HitunganPerTahap> => {
    const admin = createClientAdmin();
    const kata = filter?.pencarian ? sanitasiKataPencarian(filter.pencarian) : "";

    const buat = (pakaiPrioritas: boolean) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q = (admin as any).from("lamaran").select("status");
      if (filter?.lowonganId) q = q.eq("lowongan_id", filter.lowonganId);
      if (pakaiPrioritas && filter?.prioritas) {
        q = q.eq("prioritas", filter.prioritas);
      }
      if (kata) {
        q = q.or(
          `nama.ilike.%${kata}%,email.ilike.%${kata}%,telepon.ilike.%${kata}%`
        );
      }
      return q.limit(5000);
    };

    let res = await buat(true);
    if (res.error && res.error.code === "42703") {
      res = await buat(false);
    }

    const perStatus = Object.fromEntries(
      STATUS_REKRUTMEN.map((s) => [s, 0])
    ) as Record<StatusRekrutmen, number>;

    const rows = (res.data ?? []) as Array<{ status: string }>;
    for (const r of rows) {
      const norm = normalisasiStatusRekrutmen(r.status);
      perStatus[norm] = (perStatus[norm] ?? 0) + 1;
    }

    return {
      semua: rows.length,
      perStatus,
    };
  }
);

/**
 * Ambil Top 5 kandidat dengan skor kecocokan CV tertinggi untuk suatu lowongan.
 */
export const ambilTop5KandidatSesuai = cache(
  async (lowonganId: number): Promise<BarisLamaran[]> => {
    if (!Number.isInteger(lowonganId) || lowonganId <= 0) return [];
    const hasil = await ambilDaftarLamaran({
      lowonganId,
      urut: "skor_desc",
      halaman: 1,
      ukuranHalaman: 5,
    });
    return hasil.lamaran.filter((x) => x.skor_kecocokan !== null);
  }
);

/**
 * Ambil satu lamaran beserta seluruh lampiran, detail tes tertulis, & tahapan lowongan.
 */
export const ambilDetailLamaran = cache(
  async (id: number): Promise<DetailLamaranLengkap | null> => {
    const admin = createClientAdmin();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let res = await (admin as any)
      .from("lamaran")
      .select(
        `
        id, nama, email, telepon, status, prioritas, dilamar_di, dikecualikan_metrik,
        path_cv, persetujuan_data_di, lowongan_id,
        cover_letter_teks, path_cover_letter, dokumen_tambahan_json,
        mode_tes_tertulis, sub_status_tes, instruksi_tes,
        path_hasil_tes, nama_hasil_tes, hasil_tes_diunggah_di,
        status_sebelum_ditolak, status_ekstrak_cv, skor_kecocokan, kata_kunci_cocok_json,
        lowongan:lowongan_id(id, judul, unit, slug, tahapan_aktif)
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (res.error && res.error.code === "42703") {
      res = await admin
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
    }

    if (res.error || !res.data) return null;
    const data = res.data as {
      id: number;
      nama: string;
      email: string;
      telepon: string;
      status: string;
      prioritas?: string | null;
      dilamar_di: string;
      dikecualikan_metrik: boolean;
      path_cv: string;
      persetujuan_data_di: string;
      lowongan_id: number;
      cover_letter_teks?: string | null;
      path_cover_letter?: string | null;
      dokumen_tambahan_json?: DokumenTambahanItem[] | null;
      mode_tes_tertulis?: ModeTesTertulis | null;
      sub_status_tes?: SubStatusTes | null;
      instruksi_tes?: string | null;
      path_hasil_tes?: string | null;
      nama_hasil_tes?: string | null;
      hasil_tes_diunggah_di?: string | null;
      status_sebelum_ditolak?: string | null;
      status_ekstrak_cv?: string | null;
      skor_kecocokan?: number | string | null;
      kata_kunci_cocok_json?: string[] | null;
      lowongan:
        | {
            id: number;
            judul: string;
            unit: string | null;
            slug: string | null;
            tahapan_aktif?: string[] | null;
          }
        | null;
    };

    const lowongan = Array.isArray(data.lowongan)
      ? data.lowongan[0]
      : data.lowongan;
    const dokumenTambahan = Array.isArray(data.dokumen_tambahan_json)
      ? data.dokumen_tambahan_json
      : [];
    const skorAngka =
      data.skor_kecocokan !== null && data.skor_kecocokan !== undefined
        ? Number(data.skor_kecocokan)
        : null;
    const tahapanLowongan =
      Array.isArray(lowongan?.tahapan_aktif) && lowongan.tahapan_aktif.length > 0
        ? lowongan.tahapan_aktif.map(normalisasiStatusRekrutmen)
        : [...STATUS_REKRUTMEN];

    return {
      id: data.id,
      nama: data.nama,
      email: data.email,
      telepon: data.telepon,
      status: normalisasiStatusRekrutmen(data.status),
      prioritas: normalisasiPrioritas(data.prioritas),
      dilamar_di: data.dilamar_di,
      dikecualikan_metrik: data.dikecualikan_metrik,
      path_cv: data.path_cv,
      persetujuan_data_di: data.persetujuan_data_di,
      lowongan_id: data.lowongan_id,
      judulLowongan: lowongan?.judul ?? "Lowongan dihapus",
      unitLowongan: lowongan?.unit ?? null,
      slugLowongan: lowongan?.slug ?? null,
      cover_letter_teks: data.cover_letter_teks ?? null,
      path_cover_letter: data.path_cover_letter ?? null,
      dokumen_tambahan: dokumenTambahan,
      mode_tes_tertulis: data.mode_tes_tertulis ?? null,
      sub_status_tes: data.sub_status_tes ?? null,
      instruksi_tes: data.instruksi_tes ?? null,
      path_hasil_tes: data.path_hasil_tes ?? null,
      nama_hasil_tes: data.nama_hasil_tes ?? null,
      hasil_tes_diunggah_di: data.hasil_tes_diunggah_di ?? null,
      status_sebelum_ditolak: data.status_sebelum_ditolak ?? null,
      ada_cover_letter: Boolean(
        data.path_cover_letter || data.cover_letter_teks?.trim()
      ),
      jumlah_dokumen_tambahan: dokumenTambahan.length,
      ada_hasil_tes: Boolean(data.path_hasil_tes),
      status_ekstrak_cv: normalisasiStatusEkstrak(data.status_ekstrak_cv),
      skor_kecocokan:
        skorAngka !== null && Number.isFinite(skorAngka) ? skorAngka : null,
      kata_kunci_cocok: Array.isArray(data.kata_kunci_cocok_json)
        ? data.kata_kunci_cocok_json
        : [],
      tahapanLowongan,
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
 * Statistik pelamar untuk dashboard & halaman Pelamar:
 * total, tren bulanan, sebaran status/funnel, serta Time to Hire & Time to Fill.
 */
export const ambilStatistikLamaran = cache(async (): Promise<StatistikLamaran> => {
  const admin = createClientAdmin();

  // Coba ambil beserta `diterima_di` dan tanggal requisisi/terbit lowongan;
  // fallback otomatis jika kolom `diterima_di` belum dimigrasi.
  let baris: Array<{
    id: number;
    status: string;
    dilamar_di: string;
    diterima_di?: string | null;
    dikecualikan_metrik: boolean;
    lowongan_id: number;
    lowongan:
      | {
          id: number;
          judul: string;
          tanggal_requisisi_disetujui?: string | null;
          tanggal_terbit?: string | null;
        }
      | null;
  }> = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hasilLengkap = await (admin as any)
    .from("lamaran")
    .select(
      `
      id, status, dilamar_di, diterima_di, dikecualikan_metrik, lowongan_id,
      lowongan:lowongan_id(id, judul, tanggal_requisisi_disetujui, tanggal_terbit)
    `
    );

  if (hasilLengkap.error && hasilLengkap.error.code === "42703") {
    const hasilDasar = await admin
      .from("lamaran")
      .select(
        `
        id, status, dilamar_di, dikecualikan_metrik, lowongan_id,
        lowongan:lowongan_id(id, judul, tanggal_requisisi_disetujui, tanggal_terbit)
      `
      );
    baris = (hasilDasar.data ?? []) as unknown as typeof baris;
  } else if (hasilLengkap.error) {
    console.error("Gagal mengambil statistik pelamar:", hasilLengkap.error.message);
    return {
      total: 0,
      bulanIni: 0,
      bulanLalu: 0,
      perStatus: [],
      funnel: STATUS_LAMARAN.map((s) => ({
        status: s,
        label: LABEL_STATUS_LAMARAN[s] ?? s,
        jumlah: 0,
      })),
      perLowongan: [],
      tren: [],
      timeToHireHari: null,
      timeToFillHari: null,
      jumlahDiterima: 0,
    };
  } else {
    baris = (hasilLengkap.data ?? []) as unknown as typeof baris;
  }

  const bulanBerjalan = kunciBulanSekarang();
  const bulanSebelumnya = geserBulan(bulanBerjalan, -1);

  const penghitungStatus = new Map<string, number>();
  const penghitungLowongan = new Map<string, number>();
  const penghitungBulan = new Map<string, number>();

  let total = 0;
  let bulanIni = 0;
  let bulanLalu = 0;
  let jumlahDiterima = 0;
  let akumulasiHireHari = 0;
  let sampelHire = 0;
  let akumulasiFillHari = 0;
  let sampelFill = 0;

  const MS_PER_HARI = 1000 * 60 * 60 * 24;

  for (const item of baris) {
    if (item.dikecualikan_metrik) continue;

    total += 1;

    penghitungStatus.set(
      item.status,
      (penghitungStatus.get(item.status) ?? 0) + 1
    );

    const lowongan = Array.isArray(item.lowongan)
      ? item.lowongan[0]
      : item.lowongan;
    const judul = lowongan?.judul ?? "Lowongan dihapus";
    penghitungLowongan.set(judul, (penghitungLowongan.get(judul) ?? 0) + 1);

    const bulan = bagianWITA(item.dilamar_di).bulan;
    penghitungBulan.set(bulan, (penghitungBulan.get(bulan) ?? 0) + 1);
    if (bulan === bulanBerjalan) bulanIni += 1;
    if (bulan === bulanSebelumnya) bulanLalu += 1;

    // Hitung Time to Hire & Time to Fill untuk kandidat yang Diterima
    if (item.status === "diterima") {
      jumlahDiterima += 1;
      if (item.diterima_di) {
        const tDiterima = new Date(item.diterima_di).getTime();
        const tLamar = new Date(item.dilamar_di).getTime();
        if (Number.isFinite(tDiterima) && Number.isFinite(tLamar)) {
          akumulasiHireHari += Math.max(0, (tDiterima - tLamar) / MS_PER_HARI);
          sampelHire += 1;
        }

        const awalFillStr =
          lowongan?.tanggal_requisisi_disetujui ?? lowongan?.tanggal_terbit;
        if (awalFillStr) {
          const tAwalFill = new Date(awalFillStr).getTime();
          if (Number.isFinite(tDiterima) && Number.isFinite(tAwalFill)) {
            akumulasiFillHari += Math.max(
              0,
              (tDiterima - tAwalFill) / MS_PER_HARI
            );
            sampelFill += 1;
          }
        }
      }
    }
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
    funnel: STATUS_LAMARAN.map((s) => ({
      status: s,
      label: LABEL_STATUS_LAMARAN[s] ?? s,
      jumlah: penghitungStatus.get(s) ?? 0,
    })),
    perLowongan: [...penghitungLowongan.entries()]
      .map(([judul, jumlah]) => ({ judul, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6),
    tren: kunciTren.map((bulan) => ({
      bulan,
      label: NAMA_BULAN[Number(bulan.slice(5, 7)) - 1] ?? bulan,
      jumlah: penghitungBulan.get(bulan) ?? 0,
    })),
    timeToHireHari:
      sampelHire > 0
        ? Math.round((akumulasiHireHari / sampelHire) * 10) / 10
        : null,
    timeToFillHari:
      sampelFill > 0
        ? Math.round((akumulasiFillHari / sampelFill) * 10) / 10
        : null,
    jumlahDiterima,
  };
});

export type BarisMetrikPerLowongan = {
  lowonganId: number;
  judul: string;
  unit: string | null;
  status: string;
  jumlahPosisi: number;
  tanggalRequisisi: string | null;
  tanggalTerbit: string | null;
  totalPelamar: number;
  diterima: number;
  rataTimeToHire: number | null;
  rataTimeToFill: number | null;
  rataInternalDelay: number | null;
};

export type BarisDetailDiterima = {
  id: number;
  nama: string;
  email: string;
  lowonganId: number;
  judulLowongan: string;
  unit: string | null;
  tanggalRequisisi: string | null;
  tanggalTerbit: string | null;
  sumberAwalFill: "Requisisi" | "Terbit" | null;
  tanggalMelamar: string;
  tanggalDiterima: string | null;
  timeToHireHari: number | null;
  timeToFillHari: number | null;
  internalDelayHari: number | null;
};

export type DataMetrikRekrutmen = {
  ringkasan: StatistikLamaran & {
    internalDelayHari: number | null;
    rasioPenerimaan: number;
  };
  perLowongan: BarisMetrikPerLowongan[];
  detailDiterima: BarisDetailDiterima[];
};

/**
 * Ambil data lengkap analitik Time to Hire & Time to Fill untuk tab khusus
 * dan ekspor Excel (.xlsx).
 */
export const ambilMetrikRekrutmen = cache(
  async (): Promise<DataMetrikRekrutmen> => {
    const admin = createClientAdmin();
    const statistik = await ambilStatistikLamaran();

    let baris: Array<{
      id: number;
      nama: string;
      email: string;
      status: string;
      dilamar_di: string;
      diterima_di?: string | null;
      dikecualikan_metrik: boolean;
      lowongan_id: number;
      lowongan:
        | {
            id: number;
            judul: string;
            unit: string | null;
            status: string;
            jumlah_posisi: number;
            tanggal_requisisi_disetujui: string | null;
            tanggal_terbit: string | null;
          }
        | null;
    }> = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hasil = await (admin as any)
      .from("lamaran")
      .select(
        `
        id, nama, email, status, dilamar_di, diterima_di, dikecualikan_metrik, lowongan_id,
        lowongan:lowongan_id(id, judul, unit, status, jumlah_posisi, tanggal_requisisi_disetujui, tanggal_terbit)
      `
      )
      .order("dilamar_di", { ascending: false });

    if (hasil.error && hasil.error.code === "42703") {
      const fallback = await admin
        .from("lamaran")
        .select(
          `
          id, nama, email, status, dilamar_di, dikecualikan_metrik, lowongan_id,
          lowongan:lowongan_id(id, judul, unit, status, jumlah_posisi, tanggal_requisisi_disetujui, tanggal_terbit)
        `
        )
        .order("dilamar_di", { ascending: false });
      baris = (fallback.data ?? []) as unknown as typeof baris;
    } else if (!hasil.error) {
      baris = (hasil.data ?? []) as unknown as typeof baris;
    }

    const MS_PER_HARI = 1000 * 60 * 60 * 24;
    const bulat1 = (n: number) => Math.round(n * 10) / 10;

    const petaLowongan = new Map<
      number,
      {
        lowonganId: number;
        judul: string;
        unit: string | null;
        status: string;
        jumlahPosisi: number;
        tanggalRequisisi: string | null;
        tanggalTerbit: string | null;
        totalPelamar: number;
        diterima: number;
        hireList: number[];
        fillList: number[];
        delayList: number[];
      }
    >();

    const detailDiterima: BarisDetailDiterima[] = [];
    const semuaDelay: number[] = [];

    for (const item of baris) {
      if (item.dikecualikan_metrik) continue;

      const low = Array.isArray(item.lowongan)
        ? item.lowongan[0]
        : item.lowongan;
      const lid = item.lowongan_id;

      let grup = petaLowongan.get(lid);
      if (!grup) {
        grup = {
          lowonganId: lid,
          judul: low?.judul ?? "Lowongan dihapus",
          unit: low?.unit ?? null,
          status: low?.status ?? "ditutup",
          jumlahPosisi: low?.jumlah_posisi ?? 1,
          tanggalRequisisi: low?.tanggal_requisisi_disetujui ?? null,
          tanggalTerbit: low?.tanggal_terbit ?? null,
          totalPelamar: 0,
          diterima: 0,
          hireList: [],
          fillList: [],
          delayList: [],
        };
        petaLowongan.set(lid, grup);
      }

      grup.totalPelamar += 1;

      if (item.status === "diterima") {
        grup.diterima += 1;

        let hireHari: number | null = null;
        let fillHari: number | null = null;
        let delayHari: number | null = null;
        let sumberAwalFill: "Requisisi" | "Terbit" | null = null;

        const awalFillStr =
          low?.tanggal_requisisi_disetujui ?? low?.tanggal_terbit ?? null;
        if (low?.tanggal_requisisi_disetujui) sumberAwalFill = "Requisisi";
        else if (low?.tanggal_terbit) sumberAwalFill = "Terbit";

        if (item.diterima_di) {
          const tDiterima = new Date(item.diterima_di).getTime();
          const tLamar = new Date(item.dilamar_di).getTime();
          if (Number.isFinite(tDiterima) && Number.isFinite(tLamar)) {
            hireHari = bulat1(Math.max(0, (tDiterima - tLamar) / MS_PER_HARI));
            grup.hireList.push(hireHari);
          }

          if (awalFillStr) {
            const tAwal = new Date(awalFillStr).getTime();
            if (Number.isFinite(tDiterima) && Number.isFinite(tAwal)) {
              fillHari = bulat1(Math.max(0, (tDiterima - tAwal) / MS_PER_HARI));
              grup.fillList.push(fillHari);
            }
          }

          if (hireHari !== null && fillHari !== null) {
            delayHari = bulat1(Math.max(0, fillHari - hireHari));
            grup.delayList.push(delayHari);
            semuaDelay.push(delayHari);
          }
        }

        detailDiterima.push({
          id: item.id,
          nama: item.nama,
          email: item.email,
          lowonganId: lid,
          judulLowongan: grup.judul,
          unit: grup.unit,
          tanggalRequisisi: grup.tanggalRequisisi,
          tanggalTerbit: grup.tanggalTerbit,
          sumberAwalFill,
          tanggalMelamar: item.dilamar_di,
          tanggalDiterima: item.diterima_di ?? null,
          timeToHireHari: hireHari,
          timeToFillHari: fillHari,
          internalDelayHari: delayHari,
        });
      }
    }

    const rata = (arr: number[]) =>
      arr.length > 0
        ? bulat1(arr.reduce((sum, v) => sum + v, 0) / arr.length)
        : null;

    const perLowongan: BarisMetrikPerLowongan[] = [...petaLowongan.values()]
      .map((g) => ({
        lowonganId: g.lowonganId,
        judul: g.judul,
        unit: g.unit,
        status: g.status,
        jumlahPosisi: g.jumlahPosisi,
        tanggalRequisisi: g.tanggalRequisisi,
        tanggalTerbit: g.tanggalTerbit,
        totalPelamar: g.totalPelamar,
        diterima: g.diterima,
        rataTimeToHire: rata(g.hireList),
        rataTimeToFill: rata(g.fillList),
        rataInternalDelay: rata(g.delayList),
      }))
      .sort((a, b) => b.diterima - a.diterima || b.totalPelamar - a.totalPelamar);

    const internalDelayHari =
      semuaDelay.length > 0
        ? rata(semuaDelay)
        : statistik.timeToFillHari !== null && statistik.timeToHireHari !== null
          ? bulat1(
              Math.max(0, statistik.timeToFillHari - statistik.timeToHireHari)
            )
          : null;

    const rasioPenerimaan =
      statistik.total > 0
        ? bulat1((statistik.jumlahDiterima / statistik.total) * 100)
        : 0;

    return {
      ringkasan: {
        ...statistik,
        internalDelayHari,
        rasioPenerimaan,
      },
      perLowongan,
      detailDiterima,
    };
  }
);
