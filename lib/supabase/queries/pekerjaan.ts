/**
 * Fungsi pengambilan data untuk pekerjaan Re:Track
 * OPTIMIZED untuk Next.js 16.3 Instant Navigations
 *
 * Teknik Optimasi:
 * 1. Parallel data fetching
 * 2. React.cache untuk memoization
 * 3. Granular data fetching
 */

import { cache } from "react";
import { ambilUserIdTerverifikasi, createClient } from "../server";
import type { FilterPekerjaan } from "../../schemas/pekerjaan";

/**
 * Ambil persentase untuk multiple pekerjaan (batch)
 * OPTIMIZED: Single query untuk semua pekerjaan
 */
export const ambilBatchPersentase = cache(async (pekerjaanIds: number[]) => {
  if (pekerjaanIds.length === 0) return {};

  const supabase = await createClient();
  const { data } = await supabase
    .from("view_persentase_pekerjaan")
    .select("pekerjaan_id, persentase, tahap_selesai, total_tahap")
    .in("pekerjaan_id", pekerjaanIds);

  const result: Record<number, { persentase: number | null; tahap_selesai: number | null; total_tahap: number | null }> = {};

  if (data) {
    for (const v of data) {
      if (v.pekerjaan_id) {
        result[v.pekerjaan_id] = {
          persentase: v.persentase,
          tahap_selesai: v.tahap_selesai,
          total_tahap: v.total_tahap,
        };
      }
    }
  }

  return result;
});

/**
 * Ambil daftar pekerjaan dengan filter, sort, dan pagination.
 * OPTIMIZED: Parallel fetch + batch persentase
 */
export const ambilDaftarPekerjaan = cache(async (filters?: FilterPekerjaan) => {
  const supabase = await createClient();

  const halaman = filters?.halaman ?? 1;
  const ukuranHalaman = filters?.ukuranHalaman ?? 10;
  const dari = (halaman - 1) * ukuranHalaman;

  // OPTIMIZED: Single query dengan semua relasi
  let query = supabase
    .from("pekerjaan")
    .select(
      `
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama),
      seri:seri_id(id, aktif, tanggal_berikutnya, frekuensi, interval_ulang, hari_minggu, berakhir_pada, jumlah_kejadian)
    `,
      { count: "exact" }
    )
    .is("dihapus_di", null);

  // Apply filters
  if (filters?.jenis) {
    query = query.eq("jenis", filters.jenis);
  }

  if (filters?.status) {
    query = query.eq("status_persetujuan", filters.status);
  }

  if (filters?.hasil) {
    query = query.eq("hasil", filters.hasil);
  }

  if (filters?.berulang === true) {
    query = query.not("seri_id", "is", null);
  }

  if (filters?.privat === true) {
    query = query.eq("privat", true);
  }

  if (filters?.pencarian) {
    query = query.ilike("nama", `%${filters.pencarian}%`);
  }

  // Apply sorting
  const urut = filters?.urut ?? "terbaru";
  switch (urut) {
    case "terlama":
      query = query.order("dibuat_di", { ascending: true });
      break;
    case "nama_asc":
      query = query.order("nama", { ascending: true });
      break;
    case "nama_desc":
      query = query.order("nama", { ascending: false });
      break;
    case "berulang":
      query = query
        .order("seri_id", { ascending: false, nullsFirst: false })
        .order("tanggal", { ascending: false });
      break;
    case "terbaru":
    default:
      query = query.order("dibuat_di", { ascending: false });
      break;
  }

  // Apply pagination
  query = query.range(dari, dari + ukuranHalaman - 1);

  const { data, error, count } = await query;

  if (error) {
    throw new Error(`Gagal mengambil daftar pekerjaan: ${error.message}`);
  }

  // OPTIMIZED: Batch fetch persentase
  const pekerjaanIds = data?.map((p) => p.id) ?? [];
  const persentaseData = await ambilBatchPersentase(pekerjaanIds);

  // Gabungkan data dengan persentase
  const pekerjaan = (data ?? []).map((p) => ({
    ...p,
    persentase: persentaseData[p.id]?.persentase ?? null,
    tahap_selesai: persentaseData[p.id]?.tahap_selesai ?? null,
    total_tahap: persentaseData[p.id]?.total_tahap ?? null,
  }));

  return {
    pekerjaan,
    total: count ?? 0,
    halaman,
    ukuranHalaman,
    totalHalaman: Math.ceil((count ?? 0) / ukuranHalaman),
  };
});

/**
 * Ambil detail satu pekerjaan termasuk tahap dan kolaborator.
 * OPTIMIZED: Parallel data fetching dengan Promise.all
 */
export const ambilDetailPekerjaan = cache(async (id: number) => {
  const supabase = await createClient();

  // OPTIMIZED: Fetch semua data secara parallel
  const [
    pekerjaanResult,
    tahapResult,
    kolaboratorResult,
    kategoriResult,
    persentaseResult,
  ] = await Promise.all([
    supabase
      .from("pekerjaan")
      .select(`
        *,
        profil:pembuat_id(id, nama),
        penanggung_jawab:penanggung_jawab_id(id, nama)
      `)
      .eq("id", id)
      .is("dihapus_di", null)
      .single(),
    supabase
      .from("tahap")
      .select("*")
      .eq("pekerjaan_id", id)
      .order("urutan", { ascending: true }),
    supabase
      .from("pekerjaan_kolaborator")
      .select("*, profil:profil_id(id, nama)")
      .eq("pekerjaan_id", id),
    supabase
      .from("pekerjaan_kategori")
      .select("*, kategori:kategori_id(id, nama)")
      .eq("pekerjaan_id", id),
    supabase
      .from("view_persentase_pekerjaan")
      .select("persentase, tahap_selesai, total_tahap")
      .eq("pekerjaan_id", id)
      .single(),
  ]);

  if (pekerjaanResult.error) {
    throw new Error(`Gagal mengambil detail pekerjaan: ${pekerjaanResult.error.message}`);
  }

  return {
    ...pekerjaanResult.data,
    tahap: tahapResult.data ?? [],
    kolaborator: kolaboratorResult.data ?? [],
    kategori: kategoriResult.data ?? [],
    persentase: persentaseResult.data?.persentase ?? null,
    tahap_selesai: persentaseResult.data?.tahap_selesai ?? null,
    total_tahap: persentaseResult.data?.total_tahap ?? null,
  };
});

/**
 * Ambil daftar pekerjaan yang menunggu persetujuan HCM.
 */
export const ambilAntreanPersetujuan = cache(async () => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("pekerjaan")
    .select(`
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
    `)
    .eq("status_persetujuan", "menunggu_persetujuan")
    .is("dihapus_di", null)
    .order("dibuat_di", { ascending: false });

  if (error) {
    throw new Error(`Gagal mengambil antrean persetujuan: ${error.message}`);
  }

  return data ?? [];
});

/**
 * Ambil pekerjaan saya (milik pengguna yang login).
 */
export const ambilPekerjaanSaya = cache(async () => {
  const userId = await ambilUserIdTerverifikasi();

  if (!userId) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pekerjaan")
    .select(`
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
    `)
    .or(`pembuat_id.eq.${userId},penanggung_jawab_id.eq.${userId}`)
    .is("dihapus_di", null)
    .order("dibuat_di", { ascending: false });

  if (error) {
    throw new Error(`Gagal mengambil pekerjaan saya: ${error.message}`);
  }

  return data ?? [];
});
