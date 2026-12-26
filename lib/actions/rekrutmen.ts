"use server";

/**
 * Server Actions untuk fitur Rekrutmen / Lowongan
 * CRUD lowongan kerja
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  jobPostingInputSchema,
  jobPostingPublishSchema,
  jobPostingFilterSchema,
  idLowonganSchema,
} from "@/lib/schemas/rekrutmen";
import {
  dbRowToDomain,
  domainToDbInsert,
  domainToDbUpdate,
  type JobPostingDomain,
  type JobPostingDbRow,
} from "@/lib/mappers/job-posting.mapper";

// =====================================================
// Types
// =====================================================

/**
 * Tipe hasil operasi
 */
export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string; detail?: Record<string, string> };

/**
 * Pesan galat generik untuk keamanan
 */
const GALAT_GENERIK = "Terjadi kesalahan. Silakan coba lagi.";

/**
 * Pesan galat tidak punya akses
 */
const GALAT_TIDAK_BERHAK = "Anda tidak memiliki akses ke lowongan ini.";

/**
 * Max size JSON (~200KB)
 */
const MAX_JSON_SIZE = 200 * 1024;

// =====================================================
// Helpers
// =====================================================

/**
 * Ubah issue Zod menjadi map { "path.field": "pesan" }
 */
function formatIssueZod(
  issues: ReadonlyArray<{
    path: ReadonlyArray<PropertyKey>;
    message: string;
  }>
): Record<string, string> {
  return issues.reduce<Record<string, string>>(
    (acc, issue) => ({
      ...acc,
      [issue.path.map(String).join(".")]: issue.message,
    }),
    {}
  );
}

/**
 * Cek apakah user adalah super_admin atau hcm (ter-cache per request).
 */
async function cekAksesRekrutmen(): Promise<{
  punyaAkses: boolean;
  userId: string | null;
}> {
  const profil = await ambilProfilSaya();

  if (!profil) {
    return { punyaAkses: false, userId: null };
  }

  const punyaAkses =
    profil.peran === "super_admin" || profil.peran === "hcm";

  return { punyaAkses, userId: profil.id };
}

/**
 * Ambil opsi ringkas lowongan (hanya id & judul) untuk dropdown filter pelamar.
 * Mengecualikan draft agar draft kosong seperti "Lowongan Baru" tidak mengotori filter.
 */
export async function ambilOpsiLowongan(): Promise<
  { id: number; judul: string }[]
> {
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lowongan")
    .select("id, judul")
    .is("dihapus_di", null)
    .neq("status", "draft")
    .order("dibuat_di", { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data;
}

// =====================================================
// Query Functions
// =====================================================

/**
 * Ambil daftar lowongan (paginated, filtered)
 */
export async function getJobPostingList(params?: {
  status?: string;
  jenisKontrak?: string;
  modelKerja?: string;
  pencarian?: string;
  halaman?: number;
  ukuran?: number;
  urut?: string;
}): Promise<{
  lowongan: JobPostingDomain[];
  total: number;
  halaman: number;
  ukuran: number;
  totalHalaman: number;
}> {
  const hasilValidasi = jobPostingFilterSchema.safeParse(params ?? {});
  if (!hasilValidasi.success) {
    return {
      lowongan: [],
      total: 0,
      halaman: 1,
      ukuran: 20,
      totalHalaman: 0,
    };
  }

  const { status, jenisKontrak, modelKerja, pencarian, halaman, ukuran, urut } =
    hasilValidasi.data;

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return {
      lowongan: [],
      total: 0,
      halaman: 1,
      ukuran,
      totalHalaman: 0,
    };
  }

  // Build query - hanya data aktif (tidak dihapus)
  let query = supabase
    .from("lowongan")
    .select(
      `
      id,
      slug,
      judul,
      unit,
      jenis_kontrak,
      model_kerja,
      tingkat_pengalaman,
      lokasi,
      gaji_min,
      gaji_maks,
      tampilkan_gaji,
      deskripsi_json,
      persyaratan_json,
      status,
      tanggal_requisisi_disetujui,
      jumlah_posisi,
      tanggal_terbit,
      berakhir_pada,
      dibuat_oleh,
      dibuat_di,
      diperbarui_di,
      dihapus_di
    `,
      { count: "exact" }
    )
    .is("dihapus_di", null);

  // Filter status
  if (status) {
    query = query.eq("status", status);
  }

  // Filter jenis kontrak
  if (jenisKontrak) {
    query = query.eq("jenis_kontrak", jenisKontrak);
  }

  // Filter model kerja
  if (modelKerja) {
    query = query.eq("model_kerja", modelKerja);
  }

  // Pencarian judul
  if (pencarian) {
    query = query.ilike("judul", `%${pencarian}%`);
  }

  // Sorting
  switch (urut) {
    case "terlama":
      query = query.order("dibuat_di", { ascending: true });
      break;
    case "judul_asc":
      query = query.order("judul", { ascending: true });
      break;
    case "judul_desc":
      query = query.order("judul", { ascending: false });
      break;
    case "terbaru":
    default:
      query = query.order("diperbarui_di", { ascending: false });
      break;
  }

  // Pagination
  const dari = (halaman - 1) * ukuran;
  query = query.range(dari, dari + ukuran - 1);

  const { data, error, count } = await query;

  if (error || !data) {
    console.error("Error fetching lowongan:", error);
    return {
      lowongan: [],
      total: 0,
      halaman,
      ukuran,
      totalHalaman: 0,
    };
  }

  const lowonganData = data.map((row) =>
    dbRowToDomain(row as unknown as JobPostingDbRow)
  );

  return {
    lowongan: lowonganData,
    total: count ?? 0,
    halaman,
    ukuran,
    totalHalaman: Math.ceil((count ?? 0) / ukuran),
  };
}

/**
 * Ambil satu lowongan berdasarkan ID
 */
export async function getJobPostingById(
  id: number
): Promise<HasilOperasi<JobPostingDomain>> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Query lowongan (dengan tahapan_aktif, fallback bila migrasi belum dijalankan)
  const kolomDasar = `
      id,
      slug,
      judul,
      unit,
      jenis_kontrak,
      model_kerja,
      tingkat_pengalaman,
      lokasi,
      gaji_min,
      gaji_maks,
      tampilkan_gaji,
      deskripsi_json,
      persyaratan_json,
      status,
      tanggal_requisisi_disetujui,
      jumlah_posisi,
      tanggal_terbit,
      berakhir_pada,
      dibuat_oleh,
      dibuat_di,
      diperbarui_di,
      dihapus_di
    `;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { data, error } = await (supabase as any)
    .from("lowongan")
    .select(`${kolomDasar}, tahapan_aktif`)
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (error && error.code === "42703") {
    const fallback = await supabase
      .from("lowongan")
      .select(kolomDasar)
      .eq("id", id)
      .is("dihapus_di", null)
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return {
    berhasil: true,
    data: dbRowToDomain(data as unknown as JobPostingDbRow),
  };
}

/**
 * Ambil slug lowongan berdasarkan ID
 */
export async function getJobPostingSlugById(
  id: number
): Promise<{ slug: string | null }> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("lowongan")
    .select("slug")
    .eq("id", id)
    .single();

  return { slug: data?.slug ?? null };
}

/**
 * Ambil saran unit dari daftar lowongan yang ada
 */
export async function getUnitSuggestions(): Promise<string[]> {
  const supabase = await createClient();

  const { data: lowonganUnits } = await supabase
    .from("lowongan")
    .select("unit")
    .not("unit", "is", null)
    .not("unit", "eq", "")
    .is("dihapus_di", null)
    .limit(100);

  const allUnits: string[] = (lowonganUnits ?? [])
    .map((r) => r.unit)
    .filter((u): u is string => !!u);

  const uniqueUnits = [...new Set(allUnits.map((u) => u.toLowerCase()))].map(
    (u) => allUnits.find((x) => x.toLowerCase() === u) ?? u
  );

  return uniqueUnits.sort((a, b) => a.localeCompare(b, "id"));
}

// =====================================================
// Mutation Actions
// =====================================================

/**
 * Buat lowongan baru (selalu draft)
 */
export async function createJobPosting(
  input: unknown
): Promise<HasilOperasi<{ id: number; slug: string }>> {
  // Validasi input
  const hasilValidasi = jobPostingInputSchema.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: formatIssueZod(hasilValidasi.error.issues),
    };
  }

  const data = hasilValidasi.data;

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses, userId } = await cekAksesRekrutmen();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Generate slug
  const { data: slugData, error: slugError } = await supabase.rpc(
    "generate_lowongan_slug",
    { p_judul: data.judul }
  );

  if (slugError || !slugData) {
    console.error("Error generating slug:", slugError);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const slug = slugData as string;

  // Insert lowongan (fallback tanpa tahapan_aktif bila kolom belum dimigrasi)
  const dbData = domainToDbInsert(data, slug, userId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { data: insertData, error: insertError } = await (supabase as any)
    .from("lowongan")
    .insert(dbData)
    .select("id, slug")
    .single();

  if (insertError && insertError.code === "42703") {
    const { tahapan_aktif: _abaikan, ...dbDataLama } = dbData;
    void _abaikan;
    const retry = await supabase
      .from("lowongan")
      .insert(dbDataLama)
      .select("id, slug")
      .single();
    insertData = retry.data;
    insertError = retry.error;
  }

  if (insertError || !insertData) {
    console.error("Error creating lowongan:", insertError);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");

  return {
    berhasil: true,
    data: { id: insertData.id, slug: insertData.slug },
    pesan: "Lowongan berhasil dibuat",
  };
}

/**
 * Update lowongan (draft atau update umum)
 */
export async function updateJobPosting(
  id: number,
  input: unknown
): Promise<HasilOperasi> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Validasi input
  const hasilValidasi = jobPostingInputSchema.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: formatIssueZod(hasilValidasi.error.issues),
    };
  }

  const data = hasilValidasi.data;

  // Validasi ukuran JSON jika ada
  if (data.deskripsiJson) {
    const jsonSize = JSON.stringify(data.deskripsiJson).length;
    if (jsonSize > MAX_JSON_SIZE) {
      return {
        berhasil: false,
        galat: "Ukuran deskripsi terlalu besar (maksimal 200KB)",
      };
    }
  }

  if (data.persyaratanJson) {
    const jsonSize = JSON.stringify(data.persyaratanJson).length;
    if (jsonSize > MAX_JSON_SIZE) {
      return {
        berhasil: false,
        galat: "Ukuran persyaratan terlalu besar (maksimal 200KB)",
      };
    }
  }

  // Trim unit
  if (data.unit !== undefined) {
    data.unit = data.unit?.trim() || null;
    // Rapikan spasi ganda
    data.unit = data.unit?.replace(/\s+/g, " ") || null;
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Cek apakah lowongan ada
  const { count } = await supabase
    .from("lowongan")
    .select("*", { count: "exact", head: true })
    .eq("id", id)
    .is("dihapus_di", null);

  if (!count || count === 0) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Update (fallback tanpa tahapan_aktif bila kolom belum dimigrasi)
  const dbData = domainToDbUpdate(data);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { error } = await (supabase as any)
    .from("lowongan")
    .update(dbData)
    .eq("id", id)
    .is("dihapus_di", null);

  if (error && error.code === "42703") {
    const { tahapan_aktif: _abaikan, ...dbDataLama } = dbData;
    void _abaikan;
    const retry = await supabase
      .from("lowongan")
      .update(dbDataLama)
      .eq("id", id)
      .is("dihapus_di", null);
    error = retry.error;
  }

  if (error) {
    console.error("Error updating lowongan:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");
  revalidatePath(`/rekrutmen/lowongan/${id}`);

  return { berhasil: true, pesan: "Lowongan berhasil diperbarui" };
}

/**
 * Terbitkan lowongan
 */
export async function publishJobPosting(
  id: number,
  input: unknown
): Promise<HasilOperasi> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Validasi input (validasi lengkap untuk terbit)
  const hasilValidasi = jobPostingPublishSchema.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: "Data belum lengkap untuk diterbitkan",
      detail: formatIssueZod(hasilValidasi.error.issues),
    };
  }

  const data = hasilValidasi.data;

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Cek apakah lowongan ada dan berstatus draft
  const { data: existing } = await supabase
    .from("lowongan")
    .select("id, status")
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (!existing) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  if (existing.status !== "draft") {
    return {
      berhasil: false,
      galat: "Hanya lowongan berstatus draft yang dapat diterbitkan",
    };
  }

  // Update dengan status terbit
  // tanggal_terbit akan di-set otomatis oleh trigger
  const dbData = {
    ...domainToDbUpdate(data),
    status: "terbit" as const,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { error } = await (supabase as any)
    .from("lowongan")
    .update(dbData)
    .eq("id", id);

  if (error && error.code === "42703") {
    const { tahapan_aktif: _abaikan, ...dbDataLama } = dbData;
    void _abaikan;
    const retry = await supabase
      .from("lowongan")
      .update(dbDataLama)
      .eq("id", id);
    error = retry.error;
  }

  if (error) {
    console.error("Error publishing lowongan:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");
  revalidatePath(`/rekrutmen/lowongan/${id}`);

  return { berhasil: true, pesan: "Lowongan berhasil diterbitkan" };
}

/**
 * Tutup lowongan
 */
export async function closeJobPosting(id: number): Promise<HasilOperasi> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Cek apakah lowongan ada dan berstatus terbit
  const { data: existing } = await supabase
    .from("lowongan")
    .select("id, status")
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (!existing) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  if (existing.status !== "terbit") {
    return {
      berhasil: false,
      galat: "Hanya lowongan berstatus terbit yang dapat ditutup",
    };
  }

  // Update status
  const { error } = await supabase
    .from("lowongan")
    .update({ status: "ditutup" })
    .eq("id", id);

  if (error) {
    console.error("Error closing lowongan:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");
  revalidatePath(`/rekrutmen/lowongan/${id}`);

  return { berhasil: true, pesan: "Lowongan berhasil ditutup" };
}

/**
 * Buka kembali lowongan (ditutup -> draft atau terbit)
 */
export async function reopenJobPosting(
  id: number,
  input?: unknown
): Promise<HasilOperasi> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Cek apakah lowongan ada dan berstatus ditutup
  const { data: existing } = await supabase
    .from("lowongan")
    .select("id, status")
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (!existing) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  if (existing.status !== "ditutup") {
    return {
      berhasil: false,
      galat: "Hanya lowongan berstatus ditutup yang dapat dibuka kembali",
    };
  }

  // Jika ada input, validasi lengkap lalu terbitkan langsung
  if (input) {
    const hasilValidasi = jobPostingPublishSchema.safeParse(input);
    if (!hasilValidasi.success) {
      // Validasi gagal, kembalikan galat (tidak otomatis dibuka sebagai draft)
      return {
        berhasil: false,
        galat: "Data belum lengkap untuk diterbitkan langsung",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }

    // Validasi ukuran JSON
    const data = hasilValidasi.data;
    if (JSON.stringify(data.deskripsiJson).length > MAX_JSON_SIZE) {
      return {
        berhasil: false,
        galat: "Ukuran deskripsi terlalu besar",
        detail: { deskripsiJson: "Ukuran terlalu besar" },
      };
    }

    if (JSON.stringify(data.persyaratanJson).length > MAX_JSON_SIZE) {
      return {
        berhasil: false,
        galat: "Ukuran persyaratan terlalu besar",
        detail: { persyaratanJson: "Ukuran terlalu besar" },
      };
    }

    // Update dengan data baru dan status terbit
    const dbData = {
      ...domainToDbUpdate(data),
      status: "terbit" as const,
      // Reset tanggal_terbit agar trigger meng-set yang baru
      tanggal_terbit: null,
    };

    const { error } = await supabase
      .from("lowongan")
      .update(dbData)
      .eq("id", id);

    if (error) {
      console.error("Error reopening lowongan:", error);
      return { berhasil: false, galat: GALAT_GENERIK };
    }

    revalidatePath("/rekrutmen/lowongan");
    revalidatePath(`/rekrutmen/lowongan/${id}`);

    return {
      berhasil: true,
      pesan: "Lowongan berhasil dibuka kembali dan diterbitkan",
    };
  }

  // Buka sebagai draft
  const { error } = await supabase
    .from("lowongan")
    .update({ status: "draft" })
    .eq("id", id);

  if (error) {
    console.error("Error reopening lowongan:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");
  revalidatePath(`/rekrutmen/lowongan/${id}`);

  return {
    berhasil: true,
    pesan: "Lowongan berhasil dibuka kembali sebagai draft",
  };
}

/**
 * Duplikat lowongan
 */
export async function duplicateJobPosting(
  id: number
): Promise<HasilOperasi<{ id: number; slug: string }>> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses, userId } = await cekAksesRekrutmen();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Ambil data lowongan asli
  const { data: existing } = await supabase
    .from("lowongan")
    .select(
      `
      judul,
      unit,
      jenis_kontrak,
      model_kerja,
      tingkat_pengalaman,
      lokasi,
      gaji_min,
      gaji_maks,
      tampilkan_gaji,
      deskripsi_json,
      persyaratan_json,
      jumlah_posisi
    `
    )
    .eq("id", id)
    .is("dihapus_di", null)
    .single();

  if (!existing) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Generate slug baru
  const { data: slugData, error: slugError } = await supabase.rpc(
    "generate_lowongan_slug",
    { p_judul: `${existing.judul} (salinan)` }
  );

  if (slugError || !slugData) {
    console.error("Error generating slug:", slugError);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const slug = slugData as string;

  // Insert duplikat (selalu sebagai draft, tanpa tanggal_terbit, tanggal_requisisi, berakhir_pada)
  const { data: insertData, error: insertError } = await supabase
    .from("lowongan")
    .insert({
      slug,
      judul: `${existing.judul} (salinan)`,
      unit: existing.unit,
      jenis_kontrak: existing.jenis_kontrak,
      model_kerja: existing.model_kerja,
      tingkat_pengalaman: existing.tingkat_pengalaman,
      lokasi: existing.lokasi,
      gaji_min: existing.gaji_min,
      gaji_maks: existing.gaji_maks,
      tampilkan_gaji: existing.tampilkan_gaji,
      deskripsi_json: existing.deskripsi_json,
      persyaratan_json: existing.persyaratan_json,
      status: "draft",
      jumlah_posisi: existing.jumlah_posisi,
      dibuat_oleh: userId,
    })
    .select("id, slug")
    .single();

  if (insertError || !insertData) {
    console.error("Error duplicating lowongan:", insertError);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");

  return {
    berhasil: true,
    data: { id: insertData.id, slug: insertData.slug },
    pesan: "Lowongan berhasil diduplikat",
  };
}

/**
 * Hapus lowongan (soft delete)
 */
export async function deleteJobPosting(id: number): Promise<HasilOperasi> {
  // Validasi ID
  const hasilId = idLowonganSchema.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  // Verifikasi akses
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Cek apakah lowongan ada
  const { count } = await supabase
    .from("lowongan")
    .select("*", { count: "exact", head: true })
    .eq("id", id)
    .is("dihapus_di", null);

  if (!count || count === 0) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Soft delete
  const { error } = await supabase
    .from("lowongan")
    .update({ dihapus_di: new Date().toISOString() })
    .eq("id", id)
    .is("dihapus_di", null);

  if (error) {
    console.error("Error deleting lowongan:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/rekrutmen/lowongan");

  return { berhasil: true, pesan: "Lowongan berhasil dihapus" };
}

// =====================================================
// Validation Helpers
// =====================================================

/**
 * Validasi struktur Tiptap JSON
 */
export async function validasiTiptapJson(
  json: unknown
): Promise<{ valid: boolean; error?: string }> {
  if (!json || typeof json !== "object") {
    return { valid: false, error: "Format JSON tidak valid" };
  }

  const doc = json as { type?: string; content?: unknown };

  if (doc.type !== "doc") {
    return { valid: false, error: "Root harus berupa objek dengan type 'doc'" };
  }

  if (!Array.isArray(doc.content)) {
    return { valid: false, error: "Content harus berupa array" };
  }

  // Cek ukuran
  const jsonString = JSON.stringify(json);
  if (jsonString.length > MAX_JSON_SIZE) {
    return {
      valid: false,
      error: "Ukuran konten terlalu besar (maksimal 200KB)",
    };
  }

  return { valid: true };
}

/**
 * Cek apakah lowongan bisa dihapus
 * (fungsi placeholder untuk tahap berikutnya - belum ada lamaran)
 */
export async function canDeleteJobPosting(
  id: number
): Promise<{ canDelete: boolean; reason?: string }> {
  void id;
  return { canDelete: true };
}

/**
 * Hapus banyak lowongan sekaligus (soft delete).
 */
export async function deleteManyJobPostings(
  ids: number[]
): Promise<HasilOperasi<{ jumlah: number }>> {
  const { punyaAkses } = await cekAksesRekrutmen();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const validIds = ids.filter((id) => Number.isInteger(id) && id > 0);
  if (validIds.length === 0 || validIds.length > 100) {
    return {
      berhasil: false,
      galat: "Pilih antara 1 hingga 100 lowongan untuk dihapus",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("lowongan")
    .update({ dihapus_di: new Date().toISOString() })
    .in("id", validIds)
    .is("dihapus_di", null);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menghapus lowongan: ${error.message}`,
    };
  }

  revalidatePath("/rekrutmen/lowongan");
  revalidatePath("/rekrutmen/pelamar");
  revalidatePath("/karir");

  return {
    berhasil: true,
    data: { jumlah: validIds.length },
    pesan: `${validIds.length} lowongan berhasil dihapus`,
  };
}