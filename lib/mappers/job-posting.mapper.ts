/**
 * Mapper untuk konversi antara database row (nama Indonesia)
 * dan domain types (nama Inggris)
 */

import type {
  JenisKontrak,
  ModelKerja,
  TingkatPengalaman,
  StatusLowongan,
  JobPostingInput,
} from "@/lib/schemas/rekrutmen";
import { STATUS_REKRUTMEN } from "@/lib/rekrutmen/tahapan";

// =====================================================
// Domain Types
// =====================================================

export interface JobPostingDomain {
  id: number;
  slug: string;
  judul: string;
  unit: string | null;
  jenisKontrak: JenisKontrak | null;
  modelKerja: ModelKerja | null;
  tingkatPengalaman: TingkatPengalaman | null;
  lokasi: string | null;
  gajiMin: number | null;
  gajiMaks: number | null;
  tampilkanGaji: boolean;
  deskripsiJson: string | null;
  persyaratanJson: string | null;
  status: StatusLowongan;
  tanggalRequisisiDisetujui: string | null;
  jumlahPosisi: number;
  tanggalTerbit: string | null;
  berakhirPada: string | null;
  tahapanAktif: string[];
  dibuatOleh: string | null;
  dibuatDi: string;
  diperbaruiDi: string;
  dihapusDi: string | null;
}

// =====================================================
// Database Row Type (dari Supabase)
// =====================================================

export interface JobPostingDbRow {
  id: number;
  slug: string;
  judul: string;
  unit: string | null;
  jenis_kontrak: string | null;
  model_kerja: string | null;
  tingkat_pengalaman: string | null;
  lokasi: string | null;
  gaji_min: number | null;
  gaji_maks: number | null;
  tampilkan_gaji: boolean;
  deskripsi_json: string | null;
  persyaratan_json: string | null;
  status: string;
  tanggal_requisisi_disetujui: string | null;
  jumlah_posisi: number;
  tanggal_terbit: string | null;
  berakhir_pada: string | null;
  tahapan_aktif?: string[] | null;
  dibuat_oleh: string | null;
  dibuat_di: string;
  diperbarui_di: string;
  dihapus_di: string | null;
}

// =====================================================
// Mapping Functions
// =====================================================

/**
 * Konversi database row ke domain type
 */
export function dbRowToDomain(row: JobPostingDbRow): JobPostingDomain {
  return {
    id: row.id,
    slug: row.slug,
    judul: row.judul,
    unit: row.unit,
    jenisKontrak: row.jenis_kontrak as JenisKontrak | null,
    modelKerja: row.model_kerja as ModelKerja | null,
    tingkatPengalaman: row.tingkat_pengalaman as TingkatPengalaman | null,
    lokasi: row.lokasi,
    gajiMin: row.gaji_min,
    gajiMaks: row.gaji_maks,
    tampilkanGaji: row.tampilkan_gaji,
    deskripsiJson: row.deskripsi_json,
    persyaratanJson: row.persyaratan_json,
    status: row.status as StatusLowongan,
    tanggalRequisisiDisetujui: row.tanggal_requisisi_disetujui,
    jumlahPosisi: row.jumlah_posisi,
    tanggalTerbit: row.tanggal_terbit,
    berakhirPada: row.berakhir_pada,
    tahapanAktif:
      Array.isArray(row.tahapan_aktif) && row.tahapan_aktif.length > 0
        ? row.tahapan_aktif
        : [...STATUS_REKRUTMEN],
    dibuatOleh: row.dibuat_oleh,
    dibuatDi: row.dibuat_di,
    diperbaruiDi: row.diperbarui_di,
    dihapusDi: row.dihapus_di,
  };
}

/**
 * Konversi domain type ke database row (untuk insert/update)
 */
export function domainToDbInsert(
  domain: Partial<JobPostingInput>,
  slug: string,
  dibuatOleh: string
): Omit<JobPostingDbRow, "id" | "dibuat_di" | "diperbarui_di" | "tanggal_terbit" | "dihapus_di"> {
  return {
    slug,
    judul: domain.judul ?? "",
    unit: domain.unit ?? null,
    jenis_kontrak: domain.jenisKontrak ?? null,
    model_kerja: domain.modelKerja ?? null,
    tingkat_pengalaman: domain.tingkatPengalaman ?? null,
    lokasi: domain.lokasi ?? null,
    gaji_min: domain.gajiMin ?? null,
    gaji_maks: domain.gajiMaks ?? null,
    tampilkan_gaji: domain.tampilkanGaji ?? false,
    deskripsi_json: domain.deskripsiJson ?? null,
    persyaratan_json: domain.persyaratanJson ?? null,
    status: "draft",
    tanggal_requisisi_disetujui: domain.tanggalRequisisiDisetujui ?? null,
    jumlah_posisi: domain.jumlahPosisi ?? 1,
    berakhir_pada: domain.berakhirPada ?? null,
    tahapan_aktif:
      domain.tahapanAktif && domain.tahapanAktif.length > 0
        ? domain.tahapanAktif
        : [...STATUS_REKRUTMEN],
    dibuat_oleh: dibuatOleh,
  };
}

/**
 * Konversi domain type ke database row (untuk update)
 */
export function domainToDbUpdate(
  domain: Partial<JobPostingInput>
): Partial<JobPostingDbRow> {
  const result: Record<string, unknown> = {};

  if (domain.judul !== undefined) result.judul = domain.judul;
  if (domain.unit !== undefined) result.unit = domain.unit;
  if (domain.jenisKontrak !== undefined) result.jenis_kontrak = domain.jenisKontrak;
  if (domain.modelKerja !== undefined) result.model_kerja = domain.modelKerja;
  if (domain.tingkatPengalaman !== undefined) result.tingkat_pengalaman = domain.tingkatPengalaman;
  if (domain.lokasi !== undefined) result.lokasi = domain.lokasi;
  if (domain.gajiMin !== undefined) result.gaji_min = domain.gajiMin;
  if (domain.gajiMaks !== undefined) result.gaji_maks = domain.gajiMaks;
  if (domain.tampilkanGaji !== undefined) result.tampilkan_gaji = domain.tampilkanGaji;
  if (domain.deskripsiJson !== undefined) result.deskripsi_json = domain.deskripsiJson;
  if (domain.persyaratanJson !== undefined) result.persyaratan_json = domain.persyaratanJson;
  if (domain.tanggalRequisisiDisetujui !== undefined) result.tanggal_requisisi_disetujui = domain.tanggalRequisisiDisetujui;
  if (domain.jumlahPosisi !== undefined) result.jumlah_posisi = domain.jumlahPosisi;
  if (domain.berakhirPada !== undefined) result.berakhir_pada = domain.berakhirPada;
  if (domain.tahapanAktif !== undefined) result.tahapan_aktif = domain.tahapanAktif;

  return result as Partial<JobPostingDbRow>;
}

/**
 * Konversi input form ke domain type (untuk validasi)
 */
export function inputToDomain(input: JobPostingInput): Omit<JobPostingDomain, "id" | "slug" | "dibuatOleh" | "dibuatDi" | "diperbaruiDi" | "dihapusDi" | "tanggalTerbit"> {
  return {
    judul: input.judul,
    unit: input.unit ?? null,
    jenisKontrak: input.jenisKontrak ?? null,
    modelKerja: input.modelKerja ?? null,
    tingkatPengalaman: input.tingkatPengalaman ?? null,
    lokasi: input.lokasi ?? null,
    gajiMin: input.gajiMin ?? null,
    gajiMaks: input.gajiMaks ?? null,
    tampilkanGaji: input.tampilkanGaji ?? false,
    deskripsiJson: input.deskripsiJson ?? null,
    persyaratanJson: input.persyaratanJson ?? null,
    status: "draft" as StatusLowongan,
    tanggalRequisisiDisetujui: input.tanggalRequisisiDisetujui ?? null,
    jumlahPosisi: input.jumlahPosisi ?? 1,
    berakhirPada: input.berakhirPada ?? null,
    tahapanAktif:
      input.tahapanAktif && input.tahapanAktif.length > 0
        ? input.tahapanAktif
        : [...STATUS_REKRUTMEN],
  };
}

// =====================================================
// Utility Functions
// =====================================================

/**
 * Cek apakah lowongan sudah expired
 * (status terbit DAN berakhir_pada sebelum hari ini di WITA)
 */
export function isExpired(lowongan: JobPostingDomain): boolean {
  if (lowongan.status !== "terbit") return false;
  if (!lowongan.berakhirPada) return false;

  // Ambil tanggal hari ini di WITA (UTC+8)
  const now = new Date();
  const witaOffset = 8 * 60; // UTC+8 in minutes
  const localTime = new Date(now.getTime() + (witaOffset - now.getTimezoneOffset()) * 60000);
  const today = localTime.toISOString().split("T")[0]; // Format YYYY-MM-DD

  return lowongan.berakhirPada < today;
}

/**
 * Cek apakah lowongan siap terbit
 */
export function isReadyToPublish(lowongan: Partial<JobPostingDomain>): boolean {
  return !!(
    lowongan.judul &&
    lowongan.jenisKontrak &&
    lowongan.modelKerja &&
    lowongan.tingkatPengalaman &&
    lowongan.lokasi &&
    lowongan.deskripsiJson &&
    lowongan.persyaratanJson &&
    lowongan.tanggalRequisisiDisetujui
  );
}

/**
 * Format label untuk enum (Indonesia)
 */
export const labelJenisKontrak: Record<JenisKontrak, string> = {
  full_time: "Penuh Waktu",
  part_time: "Paruh Waktu",
  kontrak: "Kontrak",
  magang: "Magang",
};

export const labelModelKerja: Record<ModelKerja, string> = {
  wfo: "WFO",
  wfh: "WFH",
  hybrid: "Hybrid",
};

export const labelTingkatPengalaman: Record<TingkatPengalaman, string> = {
  entry: "Entry Level",
  associate: "Associate",
  mid_senior: "Mid-Senior",
  direktur: "Direktur",
};

export const labelStatusLowongan: Record<StatusLowongan, string> = {
  draft: "Draft",
  terbit: "Terbit",
  ditutup: "Ditutup",
};
