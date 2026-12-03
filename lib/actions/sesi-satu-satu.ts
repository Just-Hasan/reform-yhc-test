"use server";

/**
 * Server Actions dan query untuk modul Sesi Satu-Satu.
 *
 * Catatan keamanan:
 * - Akses memakai getUser() (diverifikasi ke server Auth).
 * - Setiap aksi memastikan peran pengguna adalah super_admin atau hcm.
 * - Log tidak pernah memuat nama penutur, teks bebas, atau id pengguna.
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createClientAdmin } from "@/lib/supabase/admin";
import {
  lembarEksporSesi,
  type DataEksporSesi,
  type HasilEksporSesi,
  type IsuEkspor,
} from "@/lib/ekspor-sesi";
import {
  idSesi,
  skemaFilterRekap,
  skemaFilterSesi,
  skemaHapusBanyakSesi,
  skemaLangkah1,
  skemaLangkah2,
  skemaLangkah3,
  skemaLangkah4,
  skemaLangkah5,
  skemaTindakLanjut,
} from "@/lib/schemas/sesi-satu-satu";
import {
  KODE_BUTIR,
  type DataFase,
  type DetailSesi,
  type RecapResult,
  type SesiDaftarItem,
  type SesiIsuRow,
  type SesiRow,
  type SesiSkorRow,
  type UnitKerjaRow,
} from "@/lib/sesi-satu-satu";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";

/* =====================================================
 * Tipe hasil
 * ===================================================== */

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string; detail?: Record<string, string> };

const GALAT_GENERIK = "Terjadi kesalahan. Silakan coba lagi.";
const GALAT_TIDAK_BERHAK = "Anda tidak memiliki akses ke sesi ini.";

/* =====================================================
 * Logging
 *
 * Semua log memakai awalan yang sama agar mudah dicari di terminal
 * (`npm run dev`) maupun di log platform. Isi log hanya boleh berisi
 * penanda teknis: TIDAK boleh memuat nama penutur, teks bebas, atau
 * id pengguna.
 * ===================================================== */

const LOG_PREFIX = "[sesi-satu-satu]";

function logInfo(event: string, data: Record<string, unknown>): void {
  console.info(`${LOG_PREFIX} ${event}`, data);
}

function logPeringatan(event: string, data: Record<string, unknown>): void {
  console.warn(`${LOG_PREFIX} ${event}`, data);
}

/* =====================================================
 * Helpers
 * ===================================================== */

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

/** Cek peran; kembalikan id pengguna bila punya akses. */
async function cekAksesSesi(): Promise<{
  punyaAkses: boolean;
  userId: string | null;
}> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { punyaAkses: false, userId: null };
  }

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", user.id)
    .single();

  const punyaAkses =
    profil?.peran === "super_admin" || profil?.peran === "hcm";

  return { punyaAkses, userId: user.id };
}

/** Pastikan sesi ada dan belum dihapus (akses bersama super_admin & hcm). */
async function ambilSesiAktif(id: number): Promise<SesiRow | null> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("sesi_satu_satu")
    .select("*")
    .eq("id", id)
    .is("dihapus_di", null)
    .maybeSingle();

  return (data as SesiRow | null) ?? null;
}

/* =====================================================
 * Query
 * ===================================================== */

/** Daftar unit kerja aktif. */
export async function ambilUnitKerja(): Promise<UnitKerjaRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("unit_kerja")
    .select("id, nama, kelompok, urutan, aktif")
    .eq("aktif", true)
    .order("urutan", { ascending: true });

  if (error || !data) {
    console.error("Error fetching unit kerja:", error);
    return [];
  }

  return data as UnitKerjaRow[];
}

/** Daftar profil untuk pilihan penanggung jawab tindak lanjut. */
export async function ambilDaftarProfil(): Promise<
  { id: string; nama: string }[]
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profil")
    .select("id, nama")
    .order("nama", { ascending: true });

  if (error || !data) {
    console.error("Error fetching profil:", error);
    return [];
  }

  return data as { id: string; nama: string }[];
}

/** Embed sesi_identitas bisa berupa array atau objek tunggal. */
function ambilNamaPenutur(
  embed: { nama: string }[] | { nama: string } | null
): string | null {
  if (!embed) return null;
  if (Array.isArray(embed)) return embed[0]?.nama ?? null;
  return embed.nama ?? null;
}

/** Embed unit_kerja bisa berupa array atau objek tunggal. */
function ambilInfoUnit(
  embed:
    | { nama: string; kelompok: string }[]
    | { nama: string; kelompok: string }
    | null
): { nama: string | null; kelompok: string | null } {
  if (!embed) return { nama: null, kelompok: null };
  const row = Array.isArray(embed) ? embed[0] : embed;
  return {
    nama: row?.nama ?? null,
    kelompok: row?.kelompok ?? null,
  };
}

/** Daftar seluruh sesi (akses bersama super_admin & hcm). */
export async function ambilDaftarSesi(filter: unknown): Promise<{
  sesi: SesiDaftarItem[];
  total: number;
  halaman: number;
  ukuran: number;
  totalHalaman: number;
}> {
  const hasilValidasi = skemaFilterSesi.safeParse(filter ?? {});
  if (!hasilValidasi.success) {
    return { sesi: [], total: 0, halaman: 1, ukuran: 20, totalHalaman: 0 };
  }

  const { status, pencarian, halaman, ukuran } = hasilValidasi.data;

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { sesi: [], total: 0, halaman, ukuran, totalHalaman: 0 };
  }

  const supabase = await createClient();

  let query = supabase
    .from("sesi_satu_satu")
    .select(
      `
      id, kode, tanggal, unit_id, masa_kerja, status_kerja, kanal,
      skrip_dibacakan, isu_menyangkut_atasan, langkah_terakhir, status,
      selesai_di, dibuat_oleh, dibuat_di, diperbarui_di, dihapus_di,
      sesi_identitas(nama),
      sesi_isu(id, urgensi),
      unit_kerja(nama, kelompok),
      sesi_skor(butir, nilai)
    `,
      { count: "exact" }
    )
    .is("dihapus_di", null);

  if (status) {
    query = query.eq("status", status);
  }

  if (pencarian) {
    query = query.or(`kode.ilike.%${pencarian}%`);
  }

  const dari = (halaman - 1) * ukuran;
  query = query
    .order("dibuat_di", { ascending: false })
    .range(dari, dari + ukuran - 1);

  const { data, error, count } = await query;

  if (error || !data) {
    console.error("Error fetching daftar sesi:", error);
    return { sesi: [], total: 0, halaman, ukuran, totalHalaman: 0 };
  }

  const sesi = (data as unknown as Array<
    SesiRow & {
      sesi_identitas: { nama: string }[] | { nama: string } | null;
      sesi_isu: { id: number; urgensi: string }[] | null;
      unit_kerja:
        | { nama: string; kelompok: string }[]
        | { nama: string; kelompok: string }
        | null;
      sesi_skor: { butir: string; nilai: number | null }[] | null;
    }
  >).map((row) => {
    const infoUnit = ambilInfoUnit(row.unit_kerja);
    const e5 = row.sesi_skor?.find((s) => s.butir === "E5");
    return {
      ...row,
      nama_penutur: ambilNamaPenutur(row.sesi_identitas),
      unit_nama: infoUnit.nama,
      unit_kelompok: infoUnit.kelompok,
      skor_e5: e5?.nilai ?? null,
      jumlah_isu: row.sesi_isu?.length ?? 0,
      jumlah_isu_u1: row.sesi_isu?.filter((i) => i.urgensi === "U1").length ?? 0,
    };
  });

  return {
    sesi,
    total: count ?? 0,
    halaman,
    ukuran,
    totalHalaman: Math.ceil((count ?? 0) / ukuran),
  };
}

/** Detail lengkap satu sesi untuk dialog detail. */
export async function ambilDetailSesi(
  id: number
): Promise<HasilOperasi<DetailSesi>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();

  const [hasilIdentitas, hasilSkor, hasilIsu, hasilUnit] = await Promise.all([
    supabase
      .from("sesi_identitas")
      .select("nama")
      .eq("sesi_id", id)
      .maybeSingle(),
    supabase
      .from("sesi_skor")
      .select("sesi_id, butir, nilai, alasan")
      .eq("sesi_id", id),
    supabase
      .from("sesi_isu")
      .select("*")
      .eq("sesi_id", id)
      .order("id", { ascending: true }),
    sesi.unit_id
      ? supabase
          .from("unit_kerja")
          .select("nama, kelompok")
          .eq("id", sesi.unit_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    berhasil: true,
    data: {
      sesi,
      unit_nama: hasilUnit.data?.nama ?? null,
      unit_kelompok: hasilUnit.data?.kelompok ?? null,
      nama_penutur: hasilIdentitas.data?.nama ?? null,
      skor: (hasilSkor.data ?? []) as SesiSkorRow[],
      isu: (hasilIsu.data ?? []) as SesiIsuRow[],
    },
  };
}

/** Detail satu sesi. */
export async function ambilSesi(id: number): Promise<HasilOperasi<SesiRow>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  return { berhasil: true, data: sesi };
}

/** Data langkah 1 (persiapan) untuk mengisi ulang form. */
export async function ambilLangkah1(
  id: number
): Promise<
  HasilOperasi<{
    tanggal: string;
    unit_id: number | null;
    masa_kerja: string | null;
    status_kerja: string | null;
    kanal: string | null;
    skrip_dibacakan: boolean;
    identitas: "anonim" | "pakai_nama";
    nama: string | null;
  }>
> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();
  const { data: identitas } = await supabase
    .from("sesi_identitas")
    .select("nama")
    .eq("sesi_id", id)
    .maybeSingle();

  return {
    berhasil: true,
    data: {
      tanggal: sesi.tanggal,
      unit_id: sesi.unit_id,
      masa_kerja: sesi.masa_kerja,
      status_kerja: sesi.status_kerja,
      kanal: sesi.kanal,
      skrip_dibacakan: sesi.skrip_dibacakan,
      identitas: identitas ? "pakai_nama" : "anonim",
      nama: identitas?.nama ?? null,
    },
  };
}

/** Data langkah 2 (skor). */
export async function ambilLangkah2(
  id: number
): Promise<HasilOperasi<SesiSkorRow[]>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sesi_skor")
    .select("sesi_id, butir, nilai, alasan")
    .eq("sesi_id", id);

  if (error) {
    console.error("Error fetching skor sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return { berhasil: true, data: (data ?? []) as SesiSkorRow[] };
}

/** Data langkah 5 (isu). */
export async function ambilLangkah5(
  id: number
): Promise<HasilOperasi<SesiIsuRow[]>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sesi_isu")
    .select("*")
    .eq("sesi_id", id)
    .order("id", { ascending: true });

  if (error) {
    console.error("Error fetching isu sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return { berhasil: true, data: (data ?? []) as SesiIsuRow[] };
}

/** Daftar isu yang perlu ditindaklanjuti (akses bersama super_admin & hcm). */
export async function ambilDaftarTindakLanjut(filter: {
  status?: string;
  urgensi?: string;
  halaman?: number;
  ukuran?: number;
}): Promise<{
  isu: (SesiIsuRow & { kode_sesi: string; tanggal_sesi: string })[];
  total: number;
  halaman: number;
  totalHalaman: number;
}> {
  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { isu: [], total: 0, halaman: 1, totalHalaman: 0 };
  }

  const halaman = filter.halaman ?? 1;
  const ukuran = filter.ukuran ?? 20;

  const supabase = await createClient();

  let query = supabase
    .from("sesi_isu")
    .select(
      `*, sesi_satu_satu!inner(kode, tanggal, dibuat_oleh, dihapus_di)`,
      { count: "exact" }
    )
    .is("sesi_satu_satu.dihapus_di", null);

  if (filter.status) {
    query = query.eq("status_tindak_lanjut", filter.status);
  }
  if (filter.urgensi) {
    query = query.eq("urgensi", filter.urgensi);
  }

  const dari = (halaman - 1) * ukuran;
  const { data, error, count } = await query
    .order("urgensi", { ascending: true })
    .range(dari, dari + ukuran - 1);

  if (error || !data) {
    console.error("Error fetching daftar tindak lanjut:", error);
    return { isu: [], total: 0, halaman, totalHalaman: 0 };
  }

  const isu = (
    data as unknown as Array<
      SesiIsuRow & {
        sesi_satu_satu: { kode: string; tanggal: string } | null;
      }
    >
  ).map((row) => ({
    ...row,
    kode_sesi: row.sesi_satu_satu?.kode ?? "-",
    tanggal_sesi: row.sesi_satu_satu?.tanggal ?? "-",
  }));

  return {
    isu,
    total: count ?? 0,
    halaman,
    totalHalaman: Math.ceil((count ?? 0) / ukuran),
  };
}

/** Rekap anonim lintas pelaku. */
export async function ambilRekap(
  filter: unknown
): Promise<HasilOperasi<RecapResult>> {
  const hasilValidasi = skemaFilterRekap.safeParse(filter ?? {});
  if (!hasilValidasi.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses } = await cekAksesSesi();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("rekap_sesi_satu_satu", {
    p_dari: hasilValidasi.data.dari ?? null,
    p_sampai: hasilValidasi.data.sampai ?? null,
    p_kelompok: hasilValidasi.data.kelompok || null,
    p_unit_id: hasilValidasi.data.unit_id ?? null,
  });

  if (error || !data) {
    console.error("Error fetching rekap:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  return { berhasil: true, data: data as RecapResult };
}

/** Muat data satu fase sesi. */
export async function ambilDataFase(
  id: number,
  fase: "persiapan" | "karyawan" | "pelaksana"
): Promise<HasilOperasi<DataFase>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();

  if (fase === "persiapan") {
    const { data: identitas } = await supabase
      .from("sesi_identitas")
      .select("nama")
      .eq("sesi_id", id)
      .maybeSingle();

    return {
      berhasil: true,
      data: {
        persiapan: {
          tanggal: sesi.tanggal,
          unit_id: sesi.unit_id,
          masa_kerja: sesi.masa_kerja,
          status_kerja: sesi.status_kerja,
          kanal: sesi.kanal,
          skrip_dibacakan: sesi.skrip_dibacakan,
          identitas: identitas ? "pakai_nama" : "anonim",
          nama: identitas?.nama ?? null,
        },
      },
    };
  }

  if (fase === "karyawan") {
    const { data: skor } = await supabase
      .from("sesi_skor")
      .select("sesi_id, butir, nilai, alasan")
      .eq("sesi_id", id);

    return {
      berhasil: true,
      data: {
        karyawan: {
          skor: (skor ?? []) as SesiSkorRow[],
          nilai_n1: sesi.nilai_n1,
          nilai_n2: sesi.nilai_n2,
          nilai_n3: sesi.nilai_n3,
          nilai_n4: sesi.nilai_n4,
          alasan_n3: sesi.alasan_n3,
          alasan_n4: sesi.alasan_n4,
        },
      },
    };
  }

  const { data: isu } = await supabase
    .from("sesi_isu")
    .select("*")
    .eq("sesi_id", id)
    .order("id", { ascending: true });

  return {
    berhasil: true,
    data: {
      pelaksana: {
        percakapan_1: sesi.percakapan_1,
        percakapan_2: sesi.percakapan_2,
        percakapan_3: sesi.percakapan_3,
        percakapan_4: sesi.percakapan_4,
        percakapan_5: sesi.percakapan_5,
        percakapan_6: sesi.percakapan_6,
        masukan_yhc_baik: sesi.masukan_yhc_baik,
        masukan_yhc_perbaiki: sesi.masukan_yhc_perbaiki,
        masukan_unit_baik: sesi.masukan_unit_baik,
        masukan_unit_perbaiki: sesi.masukan_unit_perbaiki,
        masukan_atasan_baik: sesi.masukan_atasan_baik,
        masukan_atasan_perbaiki: sesi.masukan_atasan_perbaiki,
        isu: (isu ?? []) as SesiIsuRow[],
        isu_menyangkut_atasan: sesi.isu_menyangkut_atasan,
      },
    },
  };
}

/* =====================================================
 * Mutasi
 * ===================================================== */

/** Buat sesi baru (draf). */
export async function createOneOnOneSession(): Promise<
  HasilOperasi<{ id: number }>
> {
  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("sesi_satu_satu")
    .insert({ tanggal: tanggalHariIniWita(), dibuat_oleh: userId })
    .select("id")
    .single();

  if (error || !data) {
    console.error("Error creating sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/sesi-satu-satu");

  return {
    berhasil: true,
    data: { id: data.id },
    pesan: "Sesi baru berhasil dibuat",
  };
}

/**
 * Simpan satu langkah ke server.
 *
 * Setiap aksi hanya menerima kolom milik langkah tersebut (skema strict).
 */
export async function saveSessionStep(
  id: number,
  step: number,
  input: unknown
): Promise<HasilOperasi> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }
  if (sesi.status === "selesai") {
    return {
      berhasil: false,
      galat: "Sesi yang sudah selesai tidak dapat diubah.",
    };
  }

  const supabase = await createClient();

  if (step === 1) {
    const hasilValidasi = skemaLangkah1.safeParse(input);
    if (!hasilValidasi.success) {
      logPeringatan(`simpan langkah ${step}: data tidak valid`, {
        id,
        step,
        issues: hasilValidasi.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`
        ),
      });
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }
    const data = hasilValidasi.data;

    const { error } = await supabase
      .from("sesi_satu_satu")
      .update({
        tanggal: data.tanggal,
        unit_id: data.unit_id,
        masa_kerja: data.masa_kerja,
        status_kerja: data.status_kerja,
        kanal: data.kanal,
        skrip_dibacakan: data.skrip_dibacakan,
      })
      .eq("id", id);

    if (error) {
      console.error("Error updating sesi langkah 1:", error);
      logPeringatan("simpan langkah 1: gagal menyimpan sesi", { id, error });
      return { berhasil: false, galat: GALAT_GENERIK };
    }

    logInfo("simpan langkah 1: sesi tersimpan", {
      id,
      unit_terisi: Boolean(data.unit_id),
      masa_kerja_terisi: Boolean(data.masa_kerja),
      status_kerja_terisi: Boolean(data.status_kerja),
      kanal_terisi: Boolean(data.kanal),
      skrip_dibacakan: data.skrip_dibacakan,
      identitas: data.identitas,
    });

    if (data.identitas === "pakai_nama") {
      const { error: errorIdentitas } = await supabase
        .from("sesi_identitas")
        .upsert(
          { sesi_id: id, nama: data.nama?.trim() ?? "" },
          { onConflict: "sesi_id" }
        );
      if (errorIdentitas) {
        console.error("Error saving identitas:", errorIdentitas);
        return { berhasil: false, galat: GALAT_GENERIK };
      }
    } else {
      const { error: errorHapus } = await supabase
        .from("sesi_identitas")
        .delete()
        .eq("sesi_id", id);
      if (errorHapus) {
        console.error("Error clearing identitas:", errorHapus);
        return { berhasil: false, galat: GALAT_GENERIK };
      }
    }
  } else if (step === 2) {
    const hasilValidasi = skemaLangkah2.safeParse(input);
    if (!hasilValidasi.success) {
      logPeringatan(`simpan langkah ${step}: data tidak valid`, {
        id,
        step,
        issues: hasilValidasi.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`
        ),
      });
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }
    const data = hasilValidasi.data;

    const baris = KODE_BUTIR.map((butir) => {
      const item = data[butir as keyof typeof data] as {
        nilai: number | null;
        alasan?: string | null;
      };
      return {
        sesi_id: id,
        butir,
        nilai: item.nilai,
        alasan: item.alasan?.trim() || null,
      };
    });

    const { error } = await supabase
      .from("sesi_skor")
      .upsert(baris, { onConflict: "sesi_id,butir" });

    if (error) {
      console.error("Error saving skor:", error);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
  } else if (step === 3) {
    const hasilValidasi = skemaLangkah3.safeParse(input);
    if (!hasilValidasi.success) {
      logPeringatan(`simpan langkah ${step}: data tidak valid`, {
        id,
        step,
        issues: hasilValidasi.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`
        ),
      });
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }
    const data = hasilValidasi.data;

    const { error } = await supabase
      .from("sesi_satu_satu")
      .update({
        nilai_n1: data.nilai_n1 ?? null,
        nilai_n2: data.nilai_n2 ?? null,
        nilai_n3: data.nilai_n3 ?? null,
        nilai_n4: data.nilai_n4 ?? null,
        alasan_n3: data.alasan_n3?.trim() || null,
        alasan_n4: data.alasan_n4?.trim() || null,
      })
      .eq("id", id);

    if (error) {
      console.error("Error updating nilai YHC:", error);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
  } else if (step === 4) {
    const hasilValidasi = skemaLangkah4.safeParse(input);
    if (!hasilValidasi.success) {
      logPeringatan(`simpan langkah ${step}: data tidak valid`, {
        id,
        step,
        issues: hasilValidasi.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`
        ),
      });
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }
    const data = hasilValidasi.data;

    const { error } = await supabase
      .from("sesi_satu_satu")
      .update({
        percakapan_1: data.percakapan_1,
        percakapan_2: data.percakapan_2,
        percakapan_3: data.percakapan_3,
        percakapan_4: data.percakapan_4,
        percakapan_5: data.percakapan_5,
        percakapan_6: data.percakapan_6,
        masukan_yhc_baik: data.masukan_yhc_baik,
        masukan_yhc_perbaiki: data.masukan_yhc_perbaiki,
        masukan_unit_baik: data.masukan_unit_baik,
        masukan_unit_perbaiki: data.masukan_unit_perbaiki,
        masukan_atasan_baik: data.masukan_atasan_baik,
        masukan_atasan_perbaiki: data.masukan_atasan_perbaiki,
      })
      .eq("id", id);

    if (error) {
      console.error("Error updating percakapan:", error);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
  } else if (step === 5) {
    const hasilValidasi = skemaLangkah5.safeParse(input);
    if (!hasilValidasi.success) {
      logPeringatan(`simpan langkah ${step}: data tidak valid`, {
        id,
        step,
        issues: hasilValidasi.error.issues.map(
          (issue) => `${issue.path.join(".")}: ${issue.message}`
        ),
      });
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: formatIssueZod(hasilValidasi.error.issues),
      };
    }
    const data = hasilValidasi.data;

    // Isu yang sudah ada tetap dipertahankan agar status tindak lanjut,
    // penanggung jawab, dan tenggat tidak hilang saat langkah ini
    // disimpan ulang. Baris yang tidak ada lagi di form yang dihapus.
    const { data: isuLama, error: errorAmbil } = await supabase
      .from("sesi_isu")
      .select("id, klaster, sub_isu, ringkasan")
      .eq("sesi_id", id);

    if (errorAmbil) {
      console.error("Error fetching isu sesi:", errorAmbil);
      return { berhasil: false, galat: GALAT_GENERIK };
    }

    const kunciIsu = (row: {
      klaster: string;
      sub_isu: string;
      ringkasan: string;
    }) =>
      `${row.klaster}|${row.sub_isu}|${row.ringkasan.trim().toLowerCase()}`;

    const terpakai = new Set<number>();
    const untukUpdate: { id: number; isu: (typeof data.isu)[number] }[] = [];
    const untukSisip: (typeof data.isu)[number][] = [];

    for (const isu of data.isu) {
      const cocok = (isuLama ?? []).find(
        (row) =>
          !terpakai.has(row.id) &&
          kunciIsu(row) ===
            kunciIsu({
              klaster: isu.klaster,
              sub_isu: isu.sub_isu,
              ringkasan: isu.ringkasan,
            })
      );

      if (cocok) {
        terpakai.add(cocok.id);
        untukUpdate.push({ id: cocok.id, isu });
      } else {
        untukSisip.push(isu);
      }
    }

    const untukHapus = (isuLama ?? [])
      .filter((row) => !terpakai.has(row.id))
      .map((row) => row.id);

    if (untukHapus.length > 0) {
      const { error: errorHapus } = await supabase
        .from("sesi_isu")
        .delete()
        .in("id", untukHapus);

      if (errorHapus) {
        console.error("Error deleting isu:", errorHapus);
        return { berhasil: false, galat: GALAT_GENERIK };
      }
    }

    for (const { id: idIsu, isu } of untukUpdate) {
      const { error: errorUpdate } = await supabase
        .from("sesi_isu")
        .update({
          klaster: isu.klaster,
          sub_isu: isu.sub_isu,
          urgensi: isu.urgensi,
          jalur: isu.jalur,
          izin_eskalasi: isu.izin_eskalasi,
          ringkasan: isu.ringkasan.trim(),
        })
        .eq("id", idIsu);

      if (errorUpdate) {
        console.error("Error updating isu:", errorUpdate);
        return { berhasil: false, galat: GALAT_GENERIK };
      }
    }

    if (untukSisip.length > 0) {
      const baris = untukSisip.map((isu) => ({
        sesi_id: id,
        klaster: isu.klaster,
        sub_isu: isu.sub_isu,
        urgensi: isu.urgensi,
        jalur: isu.jalur,
        izin_eskalasi: isu.izin_eskalasi,
        ringkasan: isu.ringkasan.trim(),
      }));

      const { error } = await supabase.from("sesi_isu").insert(baris);
      if (error) {
        console.error("Error inserting isu:", error);
        return { berhasil: false, galat: GALAT_GENERIK };
      }
    }

    const { error: errorSesi } = await supabase
      .from("sesi_satu_satu")
      .update({ isu_menyangkut_atasan: data.isu_menyangkut_atasan })
      .eq("id", id);

    if (errorSesi) {
      console.error("Error updating penanda atasan:", errorSesi);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
  } else {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { error: errorLangkah } = await supabase
    .from("sesi_satu_satu")
    .update({ langkah_terakhir: Math.max(sesi.langkah_terakhir, step) })
    .eq("id", id);

  if (errorLangkah) {
    console.error("Error updating langkah terakhir:", errorLangkah);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  logInfo("simpan langkah: berhasil", { id, step });

  revalidatePath(`/sesi-satu-satu/${id}/isi`);

  return { berhasil: true, pesan: "Data tersimpan" };
}

/**
 * Serahkan sesi ke fase berikutnya.
 *
 * `langkah_terakhir` hanya boleh bergerak maju, jadi tidak mungkin
 * mengembalikan sesi ke fase sebelumnya lewat aksi ini.
 */
export async function handoverSession(
  id: number,
  target: "karyawan" | "pelaksana"
): Promise<HasilOperasi> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    logPeringatan("serah: id tidak valid", { id, target });
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    logPeringatan("serah: akses ditolak", { id, target });
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    logPeringatan("serah: sesi tidak ditemukan atau bukan milik pengguna", {
      id,
      target,
    });
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }
  if (sesi.status === "selesai") {
    logPeringatan("serah: sesi sudah selesai", {
      id,
      target,
      status: sesi.status,
    });
    return {
      berhasil: false,
      galat: "Sesi yang sudah selesai tidak dapat diubah.",
    };
  }

  const tujuan = target === "karyawan" ? 2 : 4;

  logInfo("serah: diminta", {
    id,
    target,
    tujuan,
    langkah_terakhir: sesi.langkah_terakhir,
  });

  if (sesi.langkah_terakhir >= tujuan) {
    logInfo("serah: fase sudah berada di tujuan", {
      id,
      target,
      langkah_terakhir: sesi.langkah_terakhir,
    });
    return { berhasil: true, pesan: "Fase sesi sudah berpindah" };
  }

  if (target === "karyawan") {
    // Persiapan wajib lengkap sebelum serah ke karyawan. Daftar persyarat yang
    // kosong ikut dilog supaya penyebab penolakan jelas.
    const belumLengkap: string[] = [];
    if (!sesi.unit_id) belumLengkap.push("unit_id");
    if (!sesi.masa_kerja) belumLengkap.push("masa_kerja");
    if (!sesi.status_kerja) belumLengkap.push("status_kerja");
    if (!sesi.kanal) belumLengkap.push("kanal");
    if (!sesi.skrip_dibacakan) belumLengkap.push("skrip_dibacakan");

    if (belumLengkap.length > 0) {
      logPeringatan("serah ke karyawan ditolak: persiapan belum lengkap", {
        id,
        target,
        belum_lengkap: belumLengkap,
        langkah_terakhir: sesi.langkah_terakhir,
      });
      return {
        berhasil: false,
        galat: `Persiapan belum lengkap. Yang belum terisi: ${belumLengkap.join(", ")}. Simpan data persiapan terlebih dahulu, lalu serahkan ke karyawan.`,
      };
    }
  }

  if (target === "pelaksana") {
    // Skor wajib terisi seluruh butir sebelum serah kembali.
    const supabase = await createClient();
    const { count } = await supabase
      .from("sesi_skor")
      .select("sesi_id", { count: "exact", head: true })
      .eq("sesi_id", id);

    if (!count || count < KODE_BUTIR.length) {
      logPeringatan("serah ke pemandu ditolak: skor belum lengkap", {
        id,
        target,
        jumlah_baris_skor: count ?? 0,
        jumlah_butir_wajib: KODE_BUTIR.length,
      });
      return {
        berhasil: false,
        galat:
          "Skor belum lengkap. Pastikan seluruh butir sudah dijawab sebelum serah kembali.",
      };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("sesi_satu_satu")
    .update({ langkah_terakhir: tujuan })
    .eq("id", id);

  if (error) {
    logPeringatan("serah: gagal menyimpan langkah_terakhir", { id, target, error });
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  logInfo("serah: berhasil", {
    id,
    target,
    langkah_terakhir_sebelum: sesi.langkah_terakhir,
    langkah_terakhir_sesudah: tujuan,
  });

  revalidatePath(`/sesi-satu-satu/${id}/isi`);

  return { berhasil: true, pesan: "Fase sesi berhasil berpindah" };
}

/** Tandai sesi selesai. */
export async function finalizeOneOnOneSession(
  id: number
): Promise<HasilOperasi<{ kode: string }>> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }
  if (sesi.status === "selesai") {
    return { berhasil: true, data: { kode: sesi.kode } };
  }

  if (
    !sesi.unit_id ||
    !sesi.masa_kerja ||
    !sesi.status_kerja ||
    !sesi.kanal ||
    !sesi.skrip_dibacakan
  ) {
    return {
      berhasil: false,
      galat: "Sesi belum lengkap. Lengkapi langkah persiapan terlebih dahulu.",
    };
  }

  const supabase = await createClient();

  const { count } = await supabase
    .from("sesi_skor")
    .select("sesi_id", { count: "exact", head: true })
    .eq("sesi_id", id);

  if (!count || count < KODE_BUTIR.length) {
    return {
      berhasil: false,
      galat: "Skor belum lengkap. Pastikan seluruh butir sudah dijawab.",
    };
  }

  const { error } = await supabase
    .from("sesi_satu_satu")
    .update({ status: "selesai", selesai_di: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("Error finalizing sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/sesi-satu-satu");
  revalidatePath(`/sesi-satu-satu/${id}/isi`);

  return {
    berhasil: true,
    data: { kode: sesi.kode },
    pesan: "Sesi berhasil disimpan",
  };
}

/** Hapus sesi (soft delete). Nama penutur ikut terhapus permanen. */
export async function deleteOneOnOneSession(
  id: number
): Promise<HasilOperasi> {
  const hasilId = idSesi.safeParse(id);
  if (!hasilId.success) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = await ambilSesiAktif(id);
  if (!sesi) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("sesi_satu_satu")
    .update({ dihapus_di: new Date().toISOString() })
    .eq("id", id)
    .is("dihapus_di", null);

  if (error) {
    console.error("Error deleting sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/sesi-satu-satu");

  return { berhasil: true, pesan: "Sesi berhasil dihapus" };
}

/** Hapus beberapa sesi sekaligus (soft delete). Nama penutur ikut terhapus permanen. */
export async function deleteManyOneOnOneSessions(
  ids: number[]
): Promise<HasilOperasi<{ jumlah: number }>> {
  const hasilValidasi = skemaHapusBanyakSesi.safeParse(ids);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat:
        hasilValidasi.error.issues[0]?.message ??
        "Daftar sesi yang dipilih tidak valid.",
    };
  }

  const { punyaAkses } = await cekAksesSesi();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const unikIds = Array.from(new Set(hasilValidasi.data));
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("sesi_satu_satu")
    .update({ dihapus_di: new Date().toISOString() })
    .in("id", unikIds)
    .is("dihapus_di", null)
    .select("id");

  if (error) {
    console.error("Error deleting many sesi:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const jumlah = data?.length ?? 0;
  logInfo("hapus banyak: berhasil", { jumlah });
  revalidatePath("/sesi-satu-satu");

  return {
    berhasil: true,
    data: { jumlah },
    pesan: `${jumlah} sesi berhasil dihapus`,
  };
}

/** Perbarui tindak lanjut sebuah isu. */
export async function updateIssueFollowUp(
  issueId: number,
  input: unknown
): Promise<HasilOperasi> {
  const hasilValidasi = skemaTindakLanjut.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: formatIssueZod(hasilValidasi.error.issues),
    };
  }
  const data = hasilValidasi.data;

  const { punyaAkses, userId } = await cekAksesSesi();
  if (!punyaAkses || !userId) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const supabase = await createClient();

  const { data: isu } = await supabase
    .from("sesi_isu")
    .select("id, sesi_satu_satu!inner(dihapus_di)")
    .eq("id", issueId)
    .is("sesi_satu_satu.dihapus_di", null)
    .maybeSingle();

  if (!isu) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const { error } = await supabase
    .from("sesi_isu")
    .update({
      status_tindak_lanjut: data.status_tindak_lanjut,
      penanggung_jawab: data.penanggung_jawab || null,
      tenggat: data.tenggat || null,
      catatan_tindak_lanjut: data.catatan_tindak_lanjut?.trim() || null,
    })
    .eq("id", issueId);

  if (error) {
    console.error("Error updating tindak lanjut:", error);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  revalidatePath("/sesi-satu-satu");

  return { berhasil: true, pesan: "Tindak lanjut berhasil diperbarui" };
}

/* =====================================================
 * Export data sesi
 *
 * Berbeda dari aksi lain, export membaca sesi milik SEMUA HCM
 * dan super admin, bukan hanya sesi milik pengguna yang sedang login.
 * Karena itu query memakai klien admin (RLS dilewati) dan akses
 * dibatasi di sini: hanya super_admin dan hcm yang boleh memanggil.
 * ===================================================== */

/**
 * Ambil seluruh data sesi untuk diekspor menjadi beberapa sheet.
 */
export async function eksporDataSesi(): Promise<
  HasilOperasi<HasilEksporSesi>
> {
  const { punyaAkses } = await cekAksesSesi();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();

  const [hasilSesi, hasilUnit, hasilProfil, hasilIdentitas, hasilSkor, hasilIsu] =
    await Promise.all([
      admin
        .from("sesi_satu_satu")
        .select("*")
        .is("dihapus_di", null)
        .order("tanggal", { ascending: false }),
      admin.from("unit_kerja").select("id, nama, kelompok"),
      admin.from("profil").select("id, nama"),
      admin.from("sesi_identitas").select("sesi_id, nama"),
      admin.from("sesi_skor").select("sesi_id, butir, nilai, alasan"),
      admin
        .from("sesi_isu")
        .select(
          "sesi_id, klaster, sub_isu, urgensi, jalur, izin_eskalasi, ringkasan, status_tindak_lanjut, penanggung_jawab, tenggat, catatan_tindak_lanjut"
        )
        .order("id", { ascending: true }),
    ]);

  const galat = [
    hasilSesi.error,
    hasilUnit.error,
    hasilProfil.error,
    hasilIdentitas.error,
    hasilSkor.error,
    hasilIsu.error,
  ].find(Boolean);

  if (galat) {
    logPeringatan("export: gagal membaca data", { kode: galat.code });
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const sesi = hasilSesi.data ?? [];
  const unit = hasilUnit.data ?? [];
  const profil = hasilProfil.data ?? [];
  const identitas = hasilIdentitas.data ?? [];
  const skor = hasilSkor.data ?? [];
  const isu = hasilIsu.data ?? [];

  const petaUnit = new Map(unit.map((baris) => [baris.id, baris]));
  const petaProfil = new Map(profil.map((baris) => [baris.id, baris.nama]));
  const petaNama = new Map(identitas.map((baris) => [baris.sesi_id, baris.nama]));

  const petaSkor = new Map<
    number,
    Record<string, { nilai: number | null; alasan: string | null }>
  >();
  for (const baris of skor) {
    const saatIni = petaSkor.get(baris.sesi_id) ?? {};
    saatIni[baris.butir] = {
      nilai: baris.nilai,
      alasan: baris.alasan,
    };
    petaSkor.set(baris.sesi_id, saatIni);
  }

  const petaIsu = new Map<number, IsuEkspor[]>();
  for (const baris of isu) {
    const saatIni = petaIsu.get(baris.sesi_id) ?? [];
    saatIni.push({
      klaster: baris.klaster,
      sub_isu: baris.sub_isu,
      urgensi: baris.urgensi,
      jalur: baris.jalur,
      izin_eskalasi: baris.izin_eskalasi,
      ringkasan: baris.ringkasan,
      status_tindak_lanjut: baris.status_tindak_lanjut,
      penanggung_jawab: baris.penanggung_jawab
        ? (petaProfil.get(baris.penanggung_jawab) ?? null)
        : null,
      tenggat: baris.tenggat,
      catatan_tindak_lanjut: baris.catatan_tindak_lanjut,
    });
    petaIsu.set(baris.sesi_id, saatIni);
  }

  const daftarSesi: DataEksporSesi[] = sesi.map((baris) => {
    const infoUnit = baris.unit_id ? petaUnit.get(baris.unit_id) : undefined;

    return {
      kode: baris.kode ?? "",
      status: baris.status,
      tanggal: baris.tanggal,
      pembuat: baris.dibuat_oleh
        ? (petaProfil.get(baris.dibuat_oleh) ?? null)
        : null,
      nama: petaNama.get(baris.id) ?? null,
      unit: infoUnit?.nama ?? null,
      kelompok_unit: infoUnit?.kelompok ?? null,
      masa_kerja: baris.masa_kerja,
      status_kerja: baris.status_kerja,
      kanal: baris.kanal,
      skor: petaSkor.get(baris.id) ?? {},
      nilai_n1: baris.nilai_n1,
      nilai_n2: baris.nilai_n2,
      nilai_n3: baris.nilai_n3,
      nilai_n4: baris.nilai_n4,
      alasan_n3: baris.alasan_n3,
      alasan_n4: baris.alasan_n4,
      percakapan_1: baris.percakapan_1,
      percakapan_2: baris.percakapan_2,
      percakapan_3: baris.percakapan_3,
      percakapan_4: baris.percakapan_4,
      percakapan_5: baris.percakapan_5,
      percakapan_6: baris.percakapan_6,
      masukan_yhc_baik: baris.masukan_yhc_baik,
      masukan_yhc_perbaiki: baris.masukan_yhc_perbaiki,
      masukan_unit_baik: baris.masukan_unit_baik,
      masukan_unit_perbaiki: baris.masukan_unit_perbaiki,
      masukan_atasan_baik: baris.masukan_atasan_baik,
      masukan_atasan_perbaiki: baris.masukan_atasan_perbaiki,
      isu_menyangkut_atasan: baris.isu_menyangkut_atasan,
      isu: petaIsu.get(baris.id) ?? [],
    };
  });

  logInfo("export: data siap", { jumlah_sesi: daftarSesi.length });

  return {
    berhasil: true,
    data: {
      jumlahSesi: daftarSesi.length,
      lembar: lembarEksporSesi(daftarSesi),
    },
  };
}
