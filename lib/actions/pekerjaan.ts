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
import { kirimNotifikasiPekerjaanBaru, jadwalkanDeadlineReminder } from "./push-notification";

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
    if (data.tanggalHarapan) pekerjaanData.tanggalHarapan = data.tanggalHarapan;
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

  // Kirim push notification jika pekerjaan NON-PRIVAT
  if (!data.privat) {
    // Kirim notifikasi ke semua HC tentang pekerjaan baru
    await kirimNotifikasiPekerjaanBaru({
      id: pekerjaan.id,
      nama: data.nama,
      jenis: data.jenis,
      pembuat_id: user.id,
      penanggung_jawab_id: user.id,
    });
  }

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
// PERSETUJUAN
// ========================

/**
 * Kirim pekerjaan untuk persetujuan HCM.
 */
export async function kirimPersetujuan(id: number): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const { error } = await supabase
    .from("pekerjaan")
    .update({ status_persetujuan: "menunggu_persetujuan" })
    .eq("id", id)
    .eq("status_persetujuan", "ditulis"); // Hanya jika statusnya "ditulis"

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengirim untuk persetujuan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${id}`);

  return {
    berhasil: true,
    pesan: "Pekerjaan berhasil dikirim untuk persetujuan",
  };
}

/**
 * Setujui pekerjaan oleh HCM.
 */
export async function setujuiPekerjaan(
  id: number,
  catatan?: string
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Cek apakah user adalah HCM/Super Admin (RLS akan menangani ini)
  // Tapi kita juga bisa verifikasi di sini
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  // Cek profil user
  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", user.id)
    .single();

  if (!profil || !["hcm", "super_admin"].includes(profil.peran)) {
    return {
      berhasil: false,
      galat: "Hanya HCM atau Super Admin yang bisa menyetujui pekerjaan",
    };
  }

  const { error } = await supabase
    .from("pekerjaan")
    .update({
      status_persetujuan: "disetujui",
      catatan_persetujuan: catatan ?? null,
    })
    .eq("id", id)
    .eq("status_persetujuan", "menunggu_persetujuan");

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menyetujui pekerjaan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${id}`);
  revalidatePath("/persetujuan");

  return {
    berhasil: true,
    pesan: "Pekerjaan berhasil disetujui",
  };
}

/**
 * Kembalikan pekerjaan ke pembuat (butuh revisi).
 */
export async function kembalikanPekerjaan(
  id: number,
  catatan: string
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  if (!catatan || catatan.trim().length === 0) {
    return {
      berhasil: false,
      galat: "Catatan revisi wajib diisi",
    };
  }

  // Verifikasi HCM/Super Admin
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", user.id)
    .single();

  if (!profil || !["hcm", "super_admin"].includes(profil.peran)) {
    return {
      berhasil: false,
      galat: "Hanya HCM atau Super Admin yang bisa mengembalikan pekerjaan",
    };
  }

  const { error } = await supabase
    .from("pekerjaan")
    .update({
      status_persetujuan: "dikembalikan",
      catatan_persetujuan: catatan,
    })
    .eq("id", id)
    .eq("status_persetujuan", "menunggu_persetujuan");

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengembalikan pekerjaan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${id}`);
  revalidatePath("/persetujuan");

  return {
    berhasil: true,
    pesan: "Pekerjaan berhasil dikembalikan untuk revisi",
  };
}

// ========================
// TAHAP
// ========================

/**
 * Tambah tahap baru ke pekerjaan.
 */
export async function tambahTahap(
  pekerjaanId: number,
  input: unknown
): Promise<HasilOperasi<{ id: number }>> {
  const supabase = await buatKlienServer();

  const hasilValidasi = skemaTahap.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues
        .map((e: z.ZodIssue) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const { error } = await supabase.from("tahap").insert({
    pekerjaan_id: pekerjaanId,
    nama: hasilValidasi.data.nama,
    status: hasilValidasi.data.status,
    tanggal: hasilValidasi.data.tanggal,
    urutan: hasilValidasi.data.urutan,
  });

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menambah tahap: ${error.message}`,
    };
  }

  revalidatePath(`/pekerjaan/${pekerjaanId}`);

  return {
    berhasil: true,
    data: { id: pekerjaanId },
    pesan: "Tahap berhasil ditambahkan",
  };
}

/**
 * Update tahap.
 */
export async function updateTahap(
  tahapId: number,
  pekerjaanId: number,
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const hasilValidasi = skemaUpdateTahap.safeParse(input);
  if (!hasilValidasi.success) {
    return {
      berhasil: false,
      galat: hasilValidasi.error.issues
        .map((e: z.ZodIssue) => `${e.path.join(".")}: ${e.message}`)
        .join(", "),
    };
  }

  const data = hasilValidasi.data;
  const updateData: Record<string, unknown> = {};

  if (data.nama !== undefined) updateData.nama = data.nama;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.tanggal !== undefined) updateData.tanggal = data.tanggal;
  if (data.tanggal_mulai !== undefined) updateData.tanggal_mulai = data.tanggal_mulai;
  if (data.urutan !== undefined) updateData.urutan = data.urutan;
  if (data.catatan !== undefined) updateData.catatan = data.catatan;
  if (data.alasan !== undefined) updateData.alasan = data.alasan;

  const { error } = await supabase
    .from("tahap")
    .update(updateData)
    .eq("id", tahapId);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengupdate tahap: ${error.message}`,
    };
  }

  revalidatePath(`/pekerjaan/${pekerjaanId}`);

  return {
    berhasil: true,
    pesan: "Tahap berhasil diperbarui",
  };
}

/**
 * Hapus tahap.
 */
export async function hapusTahap(
  tahapId: number,
  pekerjaanId: number
): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const { error } = await supabase
    .from("tahap")
    .delete()
    .eq("id", tahapId);

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menghapus tahap: ${error.message}`,
    };
  }

  revalidatePath(`/pekerjaan/${pekerjaanId}`);

  return {
    berhasil: true,
    pesan: "Tahap berhasil dihapus",
  };
}
