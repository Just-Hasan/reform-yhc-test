/**
 * Fungsi pengambilan data untuk pekerjaan Re:Track
 * Mengikuti pola Next.js: Server Components fetch langsung
 * Menggunakan React.cache untuk memoization
 */

import { cache } from "react";
import { buatKlienServer } from "../server";
import type { FilterPekerjaan, UrutPekerjaan } from "../../schemas/pekerjaan";

/**
 * Ambil daftar pekerjaan dengan filter, sort, dan pagination.
 * Di-cache per-request untuk menghindari duplicate calls.
 */
export const ambilDaftarPekerjaan = cache(async (filters?: FilterPekerjaan) => {
  const supabase = await buatKlienServer();

  // Dapatkan total count terlebih dahulu
  let countQuery = supabase
    .from("pekerjaan")
    .select("*", { count: "exact", head: true })
    .is("dihapus_di", null);

  // Apply count filters
  if (filters?.jenis) {
    countQuery = countQuery.eq("jenis", filters.jenis);
  }
  if (filters?.status) {
    countQuery = countQuery.eq("status_persetujuan", filters.status);
  }
  if (filters?.pencarian) {
    countQuery = countQuery.ilike("nama", `%${filters.pencarian}%`);
  }

  const { count } = await countQuery;

  // Query utama dengan pagination
  let query = supabase
    .from("pekerjaan")
    .select(
      `
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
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
    case "terbaru":
    default:
      query = query.order("dibuat_di", { ascending: false });
      break;
  }

  // Apply pagination
  const halaman = filters?.halaman ?? 1;
  const ukuranHalaman = filters?.ukuranHalaman ?? 10;
  const dari = (halaman - 1) * ukuranHalaman;
  query = query.range(dari, dari + ukuranHalaman - 1);

  const { data, error, count: totalCount } = await query;

  if (error) {
    throw new Error(`Gagal mengambil daftar pekerjaan: ${error.message}`);
  }

  // Ambil data persentase untuk setiap pekerjaan
  const pekerjaanIds = data?.map((p) => p.id) ?? [];
  let persentaseData: Record<number, { persentase: number | null; tahap_selesai: number | null; total_tahap: number | null }> = {};

  if (pekerjaanIds.length > 0) {
    const { data: viewData } = await supabase
      .from("view_persentase_pekerjaan")
      .select("pekerjaan_id, persentase, tahap_selesai, total_tahap")
      .in("pekerjaan_id", pekerjaanIds);

    if (viewData) {
      viewData.forEach((v) => {
        if (v.pekerjaan_id) {
          persentaseData[v.pekerjaan_id] = {
            persentase: v.persentase,
            tahap_selesai: v.tahap_selesai,
            total_tahap: v.total_tahap,
          };
        }
      });
    }
  }

  // Gabungkan data pekerjaan dengan persentase
  const pekerjaanDenganPersentase = (data ?? []).map((p) => ({
    ...p,
    persentase: persentaseData[p.id]?.persentase ?? null,
    tahap_selesai: persentaseData[p.id]?.tahap_selesai ?? null,
    total_tahap: persentaseData[p.id]?.total_tahap ?? null,
  }));

  return {
    pekerjaan: pekerjaanDenganPersentase,
    total: totalCount ?? count ?? 0,
    halaman,
    ukuranHalaman,
    totalHalaman: Math.ceil((totalCount ?? count ?? 0) / ukuranHalaman),
  };
});

/**
 * Ambil detail satu pekerjaan termasuk tahap dan kolaborator.
 */
export const ambilDetailPekerjaan = cache(async (id: number) => {
  const supabase = await buatKlienServer();

  // Ambil pekerjaan
  const { data: pekerjaan, error: pekerjaanError } = await supabase
    .from("pekerjaan")
    .select(
      `
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
    `
    )
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (pekerjaanError) {
    throw new Error(`Gagal mengambil detail pekerjaan: ${pekerjaanError.message}`);
  }

  // Ambil tahap (jika proyek/kolaborasi)
  const { data: tahap } = await supabase
    .from("tahap")
    .select("*")
    .eq("pekerjaan_id", id)
    .order("urutan", { ascending: true });

  // Ambil kolaborator
  const { data: kolaborator } = await supabase
    .from("pekerjaan_kolaborator")
    .select(`*, profil:profil_id(id, nama)`)
    .eq("pekerjaan_id", id);

  // Ambil kategori
  const { data: kategori } = await supabase
    .from("pekerjaan_kategori")
    .select(`*, kategori:kategori_id(id, nama)`)
    .eq("pekerjaan_id", id);

  return {
    ...pekerjaan,
    tahap: tahap ?? [],
    kolaborator: kolaborator ?? [],
    kategori: kategori ?? [],
  };
});

/**
 * Ambil daftar pekerjaan yang menunggu persetujuan HCM.
 */
export const ambilAntreanPersetujuan = cache(async () => {
  const supabase = await buatKlienServer();

  const { data, error } = await supabase
    .from("pekerjaan")
    .select(
      `
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
    `
    )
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
  const supabase = await buatKlienServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("pekerjaan")
    .select(
      `
      *,
      profil:pembuat_id(id, nama),
      penanggung_jawab:penanggung_jawab_id(id, nama)
    `
    )
    .or(`pembuat_id.eq.${user.id},penanggung_jawab_id.eq.${user.id}`)
    .is("dihapus_di", null)
    .order("dibuat_di", { ascending: false });

  if (error) {
    throw new Error(`Gagal mengambil pekerjaan saya: ${error.message}`);
  }

  return data ?? [];
});
