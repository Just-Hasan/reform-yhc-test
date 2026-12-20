"use server";

/**
 * Server Actions untuk pengelolaan data pelamar (HCM / Super Admin).
 *
 * Fitur:
 * - Ubah status tunggal & massal (bulk) dengan pencatatan riwayat status & diterima_di
 * - Opsi pengiriman notifikasi email lewat Resend (single & batch)
 * - Hapus pelamar massal beserta pembersihan berkas CV di Storage
 */

import { revalidatePath } from "next/cache";
import { createClientAdmin } from "@/lib/supabase/admin";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  kirimNotifikasiStatusLamaran,
  type PenerimaNotifikasiStatus,
} from "@/lib/email/notifikasi-lamaran";
import {
  PRIORITAS_KANDIDAT,
  type PrioritasKandidat,
} from "@/lib/status";

export type HasilOperasiLamaran =
  | { berhasil: true; pesan?: string }
  | { berhasil: false; galat: string };

const STATUS_VALID = [
  "baru",
  "ditinjau",
  "wawancara",
  "ditawarkan",
  "diterima",
  "ditolak",
];

const GALAT_TIDAK_BERHAK = "Anda tidak memiliki akses ke data pelamar.";

async function cekAksesPelamarProfil(): Promise<{
  punyaAkses: boolean;
  userId: string | null;
}> {
  const profil = await ambilProfilSaya();
  const punyaAkses =
    profil?.peran === "super_admin" || profil?.peran === "hcm";
  return { punyaAkses, userId: profil?.id ?? null };
}

interface OpsiUbahStatus {
  kirimEmail?: boolean;
  catatan?: string | null;
}

/**
 * Ubah status proses rekrutmen untuk satu atau banyak pelamar sekaligus.
 */
export async function ubahBanyakStatusLamaran(
  ids: number[],
  status: string,
  opsi?: OpsiUbahStatus
): Promise<HasilOperasiLamaran> {
  const validIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  );

  if (validIds.length === 0 || validIds.length > 100) {
    return {
      berhasil: false,
      galat: "Pilih antara 1 hingga 100 pelamar.",
    };
  }

  if (!STATUS_VALID.includes(status)) {
    return { berhasil: false, galat: "Status tidak dikenal." };
  }

  const { punyaAkses, userId } = await cekAksesPelamarProfil();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();
  const sekarang = new Date().toISOString();

  // Ambil snapshot lamaran saat ini untuk riwayat & email
  const { data: lamaranLama } = await admin
    .from("lamaran")
    .select("id, nama, email, status, lowongan:lowongan_id(judul)")
    .in("id", validIds);

  // Ambil kode_lacak terpisah secara defensif (bila migrasi belum dijalankan)
  const petaKode = new Map<number, string | null>();
  const { data: kodeRows } = await (admin as any)
    .from("lamaran")
    .select("id, kode_lacak")
    .in("id", validIds);
  if (Array.isArray(kodeRows)) {
    for (const row of kodeRows) {
      petaKode.set(row.id, row.kode_lacak ?? null);
    }
  }

  // Update status + kolom timestamp metrik (fallback ke status saja jika migrasi belum push)
  const updatePayload: Record<string, unknown> = {
    status,
    diperbarui_di: sekarang,
    diterima_di: status === "diterima" ? sekarang : null,
  };

  let { error } = await (admin as any)
    .from("lamaran")
    .update(updatePayload)
    .in("id", validIds);

  if (error && error.code === "42703") {
    // Kolom diperbarui_di / diterima_di belum ada sebelum migrasi dijalankan
    const retry = await admin
      .from("lamaran")
      .update({ status })
      .in("id", validIds);
    error = retry.error;
  }

  if (error) {
    console.error("Gagal memperbarui status lamaran:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui status pelamar." };
  }

  // Catat riwayat status (best-effort; tidak memblokir bila tabel belum dimigrasi)
  if (lamaranLama && lamaranLama.length > 0) {
    const riwayatRows = lamaranLama.map((item) => ({
      lamaran_id: item.id,
      status_dari: item.status,
      status_ke: status,
      catatan: opsi?.catatan?.trim() || null,
      diubah_oleh: userId,
      diubah_di: sekarang,
    }));

    const { error: riwayatErr } = await (admin as any)
      .from("riwayat_status_lamaran")
      .insert(riwayatRows);
    if (riwayatErr && riwayatErr.code !== "42P01") {
      console.warn("Catat riwayat status gagal:", riwayatErr.message);
    }
  }

  // Kirim email notifikasi jika dicentang
  let catatanEmail = "";
  if (opsi?.kirimEmail && lamaranLama && lamaranLama.length > 0) {
    const penerima: PenerimaNotifikasiStatus[] = lamaranLama.map((item) => {
      const lowongan = item.lowongan as unknown as { judul: string } | null;
      return {
        email: item.email,
        nama: item.nama,
        judulLowongan: lowongan?.judul ?? "Posisi di Yayasan Hasnur Center",
        statusBaru: status,
        kodeLacak: petaKode.get(item.id) ?? null,
        catatan: opsi.catatan,
      };
    });

    const hasilEmail = await kirimNotifikasiStatusLamaran(penerima);
    if (hasilEmail.dilewatiKarenaKonfigurasi) {
      catatanEmail = " (email dilewati: BREVO_API_KEY/EMAIL_FROM belum diatur)";
    } else if (hasilEmail.terkirim > 0) {
      catatanEmail = ` & ${hasilEmail.terkirim} email notifikasi terkirim`;
    }
  }

  revalidatePath("/rekrutmen/pelamar");
  for (const id of validIds) {
    revalidatePath(`/rekrutmen/pelamar/${id}`);
  }
  revalidatePath("/beranda");

  return {
    berhasil: true,
    pesan:
      validIds.length === 1
        ? `Status pelamar diperbarui${catatanEmail}.`
        : `Status ${validIds.length} pelamar diperbarui${catatanEmail}.`,
  };
}

/**
 * Ubah status proses rekrutmen seorang pelamar.
 */
export async function ubahStatusLamaran(
  id: number,
  status: string,
  opsi?: OpsiUbahStatus
): Promise<HasilOperasiLamaran> {
  return ubahBanyakStatusLamaran([id], status, opsi);
}

/**
 * Hapus banyak lamaran sekaligus beserta file CV di bucket privat.
 */
export async function hapusBanyakLamaran(
  ids: number[]
): Promise<HasilOperasiLamaran> {
  const validIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  );

  if (validIds.length === 0 || validIds.length > 100) {
    return {
      berhasil: false,
      galat: "Pilih antara 1 hingga 100 pelamar untuk dihapus.",
    };
  }

  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();

  const { data: targetRows, error: fetchErr } = await admin
    .from("lamaran")
    .select("id, path_cv")
    .in("id", validIds);

  if (fetchErr || !targetRows || targetRows.length === 0) {
    return { berhasil: false, galat: "Data pelamar tidak ditemukan." };
  }

  const { error: deleteErr } = await admin
    .from("lamaran")
    .delete()
    .in("id", validIds);

  if (deleteErr) {
    console.error("Gagal menghapus lamaran:", deleteErr.message);
    return { berhasil: false, galat: "Gagal menghapus data pelamar." };
  }

  // Bersihkan file CV dari Supabase Storage (best-effort)
  const paths = targetRows.map((r) => r.path_cv).filter(Boolean);
  if (paths.length > 0) {
    const { error: storageErr } = await admin.storage
      .from("cv-pelamar")
      .remove(paths);
    if (storageErr) {
      console.warn("Sebagian file CV gagal dihapus:", storageErr.message);
    }
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath("/beranda");

  return {
    berhasil: true,
    pesan: `${targetRows.length} data pelamar berhasil dihapus.`,
  };
}

/**
 * Tandai lamaran sebagai tidak dihitung dalam metrik dashboard.
 */
export async function tandaiExcludeMetrik(
  id: number,
  dikecualikan: boolean
): Promise<HasilOperasiLamaran> {
  if (!Number.isInteger(id) || id <= 0) {
    return { berhasil: false, galat: "Data pelamar tidak valid." };
  }

  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();

  const { error } = await admin
    .from("lamaran")
    .update({ dikecualikan_metrik: dikecualikan })
    .eq("id", id);

  if (error) {
    console.error("Gagal memperbarui metrik lamaran:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui data pelamar." };
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath(`/rekrutmen/pelamar/${id}`);
  revalidatePath("/beranda");

  return { berhasil: true, pesan: "Data pelamar diperbarui." };
}

/**
 * Ubah prioritas satu atau beberapa kandidat (khusus Super Admin & HCM).
 */
export async function ubahBanyakPrioritasLamaran(
  ids: number[],
  prioritas: PrioritasKandidat
): Promise<HasilOperasiLamaran> {
  const validIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  );

  if (validIds.length === 0 || validIds.length > 100) {
    return { berhasil: false, galat: "Pilih antara 1 hingga 100 pelamar." };
  }

  if (!PRIORITAS_KANDIDAT.includes(prioritas)) {
    return { berhasil: false, galat: "Prioritas kandidat tidak valid." };
  }

  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();
  const updateTable = admin.from("lamaran") as unknown as {
    update: (v: Record<string, unknown>) => {
      in: (
        col: string,
        vals: number[]
      ) => Promise<{ error: { code?: string; message?: string } | null }>;
    };
  };

  const { error } = await updateTable
    .update({ prioritas, diperbarui_di: new Date().toISOString() })
    .in("id", validIds);

  if (error) {
    if (error.code === "42703") {
      return {
        berhasil: false,
        galat: "Kolom prioritas belum dimigrasi. Jalankan `supabase db push` terlebih dahulu.",
      };
    }
    console.error("Gagal memperbarui prioritas kandidat:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui prioritas kandidat." };
  }

  revalidatePath("/rekrutmen/pelamar");
  for (const id of validIds) {
    revalidatePath(`/rekrutmen/pelamar/${id}`);
  }

  return {
    berhasil: true,
    pesan:
      validIds.length === 1
        ? "Prioritas kandidat diperbarui."
        : `Prioritas ${validIds.length} kandidat diperbarui.`,
  };
}

/**
 * Ubah prioritas seorang kandidat.
 */
export async function ubahPrioritasLamaran(
  id: number,
  prioritas: PrioritasKandidat
): Promise<HasilOperasiLamaran> {
  return ubahBanyakPrioritasLamaran([id], prioritas);
}
