"use server";

/**
 * Server Actions untuk operasi CRUD pekerjaan Re:Track
 * Semua hasil bertipe: { berhasil: true, data } | { berhasil: false, galat }
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buatKlienServer } from "@/lib/supabase/server";
import {
  skemaPekerjaan,
  skemaUpdatePekerjaan,
  skemaUpdateTahap,
  skemaTahap,
} from "@/lib/schemas/pekerjaan";
import {  jadwalkanDeadlineReminder } from "./push-notification";

/**
 * Tipe hasil operasi
 */
export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

// ========================
// CREATE
// ========================

/**
 * Buat pekerjaan baru.
 * Untuk harian: langsung dengan hasil
 * Untuk proyek/kolaborasi: beserta tahap
 */
export async function buatPekerjaan(input: unknown): Promise<HasilOperasi<{ id: number }>> {
  const supabase = await buatKlienServer();

  // Validasi input dengan Zod
  const hasilValidasi = skemaPekerjaan.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues
        .map((e: z.ZodIssue) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = hasilValidasi.data;

  // Validasi tambahan: tertunda wajib alasan dan tanggal harapan
  if (data.jenis === "harian" && data.hasil === "tertunda") {
    if (!data.alasan || !data.tanggalHarapan) {
      return {
        berhasil: false,
        galat: "Pekerjaan tertunda wajib disertai alasan dan tanggal penyelesaian yang diharapkan",
      };
    }
  }

  // Validasi tambahan: dibatalkan wajib alasan
  if (data.jenis === "harian" && data.hasil === "dibatalkan") {
    if (!data.alasan) {
      return {
        berhasil: false,
        galat: "Pekerjaan dibatalkan wajib disertai alasan",
      };
    }
  }

  // Ambil user saat ini
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  // Prepare data untuk insert
  const pekerjaanData: Record<string, unknown> = {
    jenis: data.jenis,
    nama: data.nama,
    keterangan: data.keterangan,
    tanggal: data.tanggal,
    privat: data.privat,
    pembuat_id: user.id,
    penanggung_jawab_id: user.id, // Default ke pembuat
  };

  // Field tanggal selesai untuk proyek/kolaborasi
  if ((data.jenis === "proyek" || data.jenis === "kolaborasi") && data.tanggalSelesai) {
    pekerjaanData.tanggal_selesai = data.tanggalSelesai;
  }

  // Field khusus harian
  if (data.jenis === "harian") {
    pekerjaanData.hasil = data.hasil;
    if (data.alasan) pekerjaanData.alasan = data.alasan;
    if (data.tanggalHarapan) pekerjaanData.tanggal_harapan = data.tanggalHarapan;
  }

  // Field khusus kolaborasi
  if (data.jenis === "kolaborasi") {
    pekerjaanData.pihak_kolaborator = data.pihakKolaborator;
    pekerjaanData.lingkup = data.lingkup;
  }

  // Insert pekerjaan
  const { data: pekerjaan, error: pekerjaanError } = await supabase
    .from("pekerjaan")
    .insert(pekerjaanData)
    .select("id")
    .single();

  if (pekerjaanError) {
    return {
      berhasil: false,
      galat: `Gagal membuat pekerjaan: ${pekerjaanError.message}`,
    };
  }

  // Insert tahap (untuk proyek/kolaborasi)
  if ((data.jenis === "proyek" || data.jenis === "kolaborasi") && data.tahap && data.tahap.length > 0) {
    const tahapData = data.tahap.map((t, index) => ({
      pekerjaan_id: pekerjaan.id,
      nama: t.nama,
      status: t.status,
      tanggal_mulai: t.tanggal_mulai || null,
      tanggal: t.tanggal || null,
      urutan: t.urutan ?? index,
    }));

    const { error: tahapError } = await supabase.from("tahap").insert(tahapData);

    if (tahapError) {
      // Rollback: hapus pekerjaan yang sudah dibuat
      await supabase.from("pekerjaan").delete().eq("id", pekerjaan.id);
      return {
        berhasil: false,
        galat: `Gagal membuat tahap: ${tahapError.message}`,
      };
    }
  }

  // Insert kategori jika ada
  if (data.kategoriIds && data.kategoriIds.length > 0) {
    const kategoriData = data.kategoriIds.map((kategoriId) => ({
      pekerjaan_id: pekerjaan.id,
      kategori_id: kategoriId,
    }));

    await supabase.from("pekerjaan_kategori").insert(kategoriData);
  }

  // Insert kolaborator jika ada
  if (data.kolaboratorIds && data.kolaboratorIds.length > 0) {
    const kolaboratorData = data.kolaboratorIds.map((profilId) => ({
      pekerjaan_id: pekerjaan.id,
      profil_id: profilId,
    }));

    await supabase.from("pekerjaan_kolaborator").insert(kolaboratorData);
  }

  // Revalidate halaman daftar pekerjaan
  revalidatePath("/pekerjaan");

  // NOTE: Push notification job sudah dihandle oleh database trigger
  // (trigger_push_notification_pekerjaan_baru) yang auto-insert ke push_notification_jobs
  // saat pekerjaan proyek/kolaborasi dibuat

  // Jadwalkan deadline reminder untuk proyek/kolaborasi dengan tanggal selesai
  if ((data.jenis === "proyek" || data.jenis === "kolaborasi") && data.tanggalSelesai) {
    await jadwalkanDeadlineReminder({
      id: pekerjaan.id,
      nama: data.nama,
      tanggal_selesai: data.tanggalSelesai,
      penanggung_jawab_id: user.id,
      pembuat_id: user.id,
    });
  }

  return {
    berhasil: true,
    data: { id: pekerjaan.id },
    pesan: "Pekerjaan berhasil dibuat",
  };
}

// ========================
// UPDATE
// ========================

/**
 * Update pekerjaan.
 */
export async function updatePekerjaan(
  id: number,
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Validasi input
  const hasilValidasi = skemaUpdatePekerjaan.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues
        .map((e: z.ZodIssue) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = hasilValidasi.data;

  // Prepare data untuk update (camelCase -> snake_case)
  const updateData: Record<string, unknown> = {};
  if (data.nama !== undefined) updateData.nama = data.nama;
  if (data.keterangan !== undefined) updateData.keterangan = data.keterangan;
  if (data.tanggal !== undefined) updateData.tanggal = data.tanggal;
  if (data.privat !== undefined) updateData.privat = data.privat;
  if (data.hasil !== undefined) updateData.hasil = data.hasil;
  if (data.alasan !== undefined) updateData.alasan = data.alasan;
  if (data.tanggalHarapan !== undefined)
    updateData.tanggal_harapan = data.tanggalHarapan;
  if (data.statusPersetujuan !== undefined)
    updateData.status_persetujuan = data.statusPersetujuan;
  if (data.catatanPersetujuan !== undefined)
    updateData.catatan_persetujuan = data.catatanPersetujuan;
  if (data.pihakKolaborator !== undefined)
    updateData.pihak_kolaborator = data.pihakKolaborator;
  if (data.lingkup !== undefined) updateData.lingkup = data.lingkup;

  const { error } = await supabase
    .from("pekerjaan")
    .update(updateData)
    .eq("id", id);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengupdate pekerjaan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${id}`);

  return {
    berhasil: true,
    pesan: "Pekerjaan berhasil diperbarui",
  };
}

// ========================
// DELETE (SOFT)
// ========================

/**
 * Hapus pekerjaan (soft delete).
 */
export async function hapusPekerjaan(id: number): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const { error } = await supabase
    .from("pekerjaan")
    .update({ dihapus_di: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menghapus pekerjaan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");

  return {
    berhasil: true,
    pesan: "Pekerjaan berhasil dihapus",
  };
}

// ========================
// HASIL PEKERJAAN HARIAN
// ========================

/**
 * Update hasil pekerjaan harian dengan alasan opsional.
 * Untuk hasil "tertunda" dan "dibatalkan", alasan wajib diisi.
 */
export async function updateHasilPekerjaan(
  id: number,
  hasil: "belum_mulai" | "selesai" | "tertunda" | "dibatalkan",
  alasan?: string | null,
  tanggalHarapan?: string | null
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Validasi: tertunda dan dibatalkan wajib ada alasan
  if ((hasil === "tertunda" || hasil === "dibatalkan") && !alasan) {
    return {
      berhasil: false,
      galat: "Alasan wajib diisi untuk hasil tertunda atau dibatalkan",
    };
  }

  // Validasi: tertunda wajib ada tanggal harapan
  if (hasil === "tertunda" && !tanggalHarapan) {
    return {
      berhasil: false,
      galat: "Tanggal penyelesaian yang diharapkan wajib diisi untuk hasil tertunda",
    };
  }

  const updateData: Record<string, unknown> = { hasil };

  // Clear alasan dan tanggal_harapan jika hasil bukan tertunda/dibatalkan
  if (hasil === "selesai" || hasil === "belum_mulai") {
    updateData.alasan = null;
    updateData.tanggal_harapan = null;
  } else {
    if (alasan) updateData.alasan = alasan;
    if (tanggalHarapan) updateData.tanggal_harapan = tanggalHarapan;
  }

  const { error } = await supabase
    .from("pekerjaan")
    .update(updateData)
    .eq("id", id);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengupdate hasil pekerjaan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${id}`);

  return {
    berhasil: true,
    pesan: "Hasil pekerjaan berhasil diperbarui",
  };
}

// ========================
// PERSETUJUAN
// ========================

/**
 * Kirim pekerjaan untuk persetujuan HCM.
 */



