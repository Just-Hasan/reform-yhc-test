"use server";

/**
 * Server Actions untuk operasi CRUD pekerjaan Re:Track
 * Semua hasil bertipe: { berhasil: true, data } | { berhasil: false, galat }
 */

import { hitungKejadianBerikutnya, type AturanSeri } from "@/lib/pengulangan";
import {
  skemaPekerjaan,
  skemaUpdatePekerjaan
} from "@/lib/schemas/pekerjaan";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jadwalkanDeadlineReminder } from "./push-notification";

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
  const supabase = await createClient();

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
    penanggung_jawab_id: user.id,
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

  // Jadwalkan deadline reminder
  if ((data.jenis === "proyek" || data.jenis === "kolaborasi") && data.tanggalSelesai) {
    await jadwalkanDeadlineReminder({
      id: pekerjaan.id,
      nama: data.nama,
      tanggal_selesai: data.tanggalSelesai,
      penanggung_jawab_id: user.id,
      pembuat_id: user.id,
    });
  }

  // Buat serial jika aturan pengulangan diisi
  if (data.aturan) {
    const { frekuensi, interval_ulang, hari_minggu, berakhir_pada, jumlah_kejadian } = data.aturan;
    const aturan: AturanSeri = {
      frekuensi,
      interval_ulang,
      hari_minggu: hari_minggu ?? undefined,
      berakhir_pada: berakhir_pada ?? undefined,
      jumlah_kejadian: jumlah_kejadian ?? undefined,
    };

    // Hitung tanggal berikutnya (dari tanggal pekerjaan)
    const tanggalBerikutnya = hitungKejadianBerikutnya(aturan, data.tanggal, data.tanggal);

    if (tanggalBerikutnya) {
      const hasilSeri = await buatSeriDariPekerjaan(pekerjaan.id, aturan, tanggalBerikutnya);

      if (!hasilSeri.berhasil) {
        return {
          berhasil: true,
          data: { id: pekerjaan.id },
          pesan: `Pekerjaan berhasil dibuat, tapi pengulangan gagal dibuat: ${hasilSeri.galat}`,
        };
      }
    }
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

export async function updatePekerjaan(
  id: number,
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await createClient();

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

  const updateData: Record<string, unknown> = {};
  if (data.nama !== undefined) updateData.nama = data.nama;
  if (data.keterangan !== undefined) updateData.keterangan = data.keterangan;
  if (data.tanggal !== undefined) updateData.tanggal = data.tanggal;
  if (data.privat !== undefined) updateData.privat = data.privat;
  if (data.hasil !== undefined) updateData.hasil = data.hasil;
  if (data.alasan !== undefined) updateData.alasan = data.alasan;
  if (data.tanggalHarapan !== undefined) updateData.tanggal_harapan = data.tanggalHarapan;
  if (data.statusPersetujuan !== undefined) updateData.status_persetujuan = data.statusPersetujuan;
  if (data.catatanPersetujuan !== undefined) updateData.catatan_persetujuan = data.catatanPersetujuan;
  if (data.pihakKolaborator !== undefined) updateData.pihak_kolaborator = data.pihakKolaborator;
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

export async function hapusPekerjaan(id: number): Promise<HasilOperasi> {
  const supabase = await createClient();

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

export async function updateHasilPekerjaan(
  id: number,
  hasil: "belum_mulai" | "selesai" | "tertunda" | "dibatalkan",
  alasan?: string | null,
  tanggalHarapan?: string | null
): Promise<HasilOperasi> {
  const supabase = await createClient();

  if ((hasil === "tertunda" || hasil === "dibatalkan") && !alasan) {
    return {
      berhasil: false,
      galat: "Alasan wajib diisi untuk hasil tertunda atau dibatalkan",
    };
  }

  if (hasil === "tertunda" && !tanggalHarapan) {
    return {
      berhasil: false,
      galat: "Tanggal penyelesaian yang diharapkan wajib diisi untuk hasil tertunda",
    };
  }

  const updateData: Record<string, unknown> = { hasil };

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
// PEKERJAAN BERULANG
// ========================

/**
 * Ambil data seri dari pekerjaan
 */
export async function ambilSeriPekerjaan(pekerjaanId: number) {
  const supabase = await createClient();

  const { data: pekerjaan, error: pekerjaanError } = await supabase
    .from("pekerjaan")
    .select("seri_id")
    .eq("id", pekerjaanId)
    .single();

  if (pekerjaanError || !pekerjaan?.seri_id) {
    return null;
  }

  const { data: seri, error: seriError } = await supabase
    .from("seri_pekerjaan")
    .select("*")
    .eq("id", pekerjaan.seri_id)
    .single();

  if (seriError) {
    throw new Error(`Gagal mengambil seri: ${seriError.message}`);
  }

  return seri;
}

/**
 * Buat seri dari pekerjaan
 */
async function buatSeriDariPekerjaan(
  pekerjaanId: number,
  aturan: AturanSeri,
  tanggalBerikutnya: string
): Promise<HasilOperasi<{ seriId: number }>> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("buat_seri_dari_pekerjaan", {
    p_pekerjaan_id: pekerjaanId,
    p_frekuensi: aturan.frekuensi,
    p_interval_ulang: aturan.interval_ulang,
    p_hari_minggu: aturan.hari_minggu ?? null,
    p_berakhir_pada: aturan.berakhir_pada ?? null,
    p_jumlah_kejadian: aturan.jumlah_kejadian ?? null,
    p_tanggal_berikutnya: tanggalBerikutnya,
  });

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal membuat seri: ${error.message}`,
    };
  }

  return {
    berhasil: true,
    data: { seriId: data as number },
  };
}

/**
 * Jadikan pekerjaan yang sudah ada menjadi berulang
 */
export async function jadikanBerulang(
  pekerjaanId: number,
  aturan: AturanSeri,
  tanggalBerikutnya: string
): Promise<HasilOperasi<{ seriId: number }>> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("buat_seri_dari_pekerjaan", {
    p_pekerjaan_id: pekerjaanId,
    p_frekuensi: aturan.frekuensi,
    p_interval_ulang: aturan.interval_ulang,
    p_hari_minggu: aturan.hari_minggu ?? null,
    p_berakhir_pada: aturan.berakhir_pada ?? null,
    p_jumlah_kejadian: aturan.jumlah_kejadian ?? null,
    p_tanggal_berikutnya: tanggalBerikutnya,
  });

  if (error) {
    if (error.message.includes("sudah")) {
      return {
        berhasil: false,
        galat: "Pekerjaan ini sudah memiliki pengulangan",
      };
    }
    return {
      berhasil: false,
      galat: `Gagal menjadikan berulang: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");
  revalidatePath(`/pekerjaan/${pekerjaanId}`);

  return {
    berhasil: true,
    data: { seriId: data as number },
  };
}

/**
 * Ubah template seri (scope: ini dan seterusnya)
 */
export async function ubahTemplateSeri(
  seriId: number,
  templateTahap: { nama: string; urutan: number; selisih_mulai: number | null; selisih_tanggal: number | null }[],
  selisihHariSelesai?: number | null
): Promise<HasilOperasi> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("ubah_template_seri", {
    p_seri_id: seriId,
    p_template_tahap: templateTahap.length > 0 ? templateTahap : null,
    p_selisih_hari_selesai: selisihHariSelesai ?? null,
  });

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengubah template: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");

  return {
    berhasil: true,
    pesan: "Template berhasil diperbarui",
  };
}

/**
 * Ubah aturan seri
 */
export async function ubahAturanSeriFungsi(
  seriId: number,
  aturan: AturanSeri,
  tanggalMulaiSeriBaru: string,
  tanggalBerikutnya: string
): Promise<HasilOperasi> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("ubah_aturan_seri", {
    p_seri_id: seriId,
    p_frekuensi: aturan.frekuensi,
    p_interval_ulang: aturan.interval_ulang,
    p_hari_minggu: aturan.hari_minggu ?? null,
    p_berakhir_pada: aturan.berakhir_pada ?? null,
    p_jumlah_kejadian: aturan.jumlah_kejadian ?? null,
    p_tanggal_mulai_seri_baru: tanggalMulaiSeriBaru,
    p_tanggal_berikutnya: tanggalBerikutnya,
  });

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal mengubah aturan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");

  return {
    berhasil: true,
    pesan: "Aturan pengulangan berhasil diperbarui",
  };
}

/**
 * Hentikan pengulangan
 */
export async function hentikanPengulangan(seriId: number): Promise<HasilOperasi> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("hentikan_seri", {
    p_seri_id: seriId,
  });

  if (error) {
    return {
      berhasil: false,
      galat: `Gagal menghentikan pengulangan: ${error.message}`,
    };
  }

  revalidatePath("/pekerjaan");

  return {
    berhasil: true,
    pesan: "Pengulangan berhasil dihentikan",
  };
}

/**
 * Cek apakah ini kejadian terbaru dari serinya
 */
export async function cekKejadianTerbaru(pekerjaanId: number): Promise<boolean> {
  const supabase = await createClient();

  const { data: pekerjaan, error: pekerjaanError } = await supabase
    .from("pekerjaan")
    .select("seri_id, tanggal_jadwal")
    .eq("id", pekerjaanId)
    .single();

  if (pekerjaanError || !pekerjaan?.seri_id) {
    return true;
  }

  const { data: maxTanggal } = await supabase
    .from("pekerjaan")
    .select("tanggal_jadwal")
    .eq("seri_id", pekerjaan.seri_id)
    .is("dihapus_di", null)
    .order("tanggal_jadwal", { ascending: false })
    .limit(1)
    .single();

  return maxTanggal?.tanggal_jadwal === pekerjaan.tanggal_jadwal;
}
