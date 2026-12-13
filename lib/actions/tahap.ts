"use server"

import z from "zod";
import { skemaTahap, skemaUpdateTahap } from "../schemas";
import { createClient } from "../supabase/server";
import { HasilOperasi } from "./pekerjaan";
import { revalidatePath } from "next/cache";

export async function tambahTahap(
  pekerjaanId: number,
  input: unknown
): Promise<HasilOperasi<{ id: number }>> {
  const supabase = await createClient();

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
 * Update tahap dengan scope untuk pekerjaan berulang.
 *
 * Scope "hanya_ini": hanya update baris tahap ini, tidak mengubah template.
 * Scope "ini_dan_seterusnya": update baris ini DAN update template di seri.
 */
export async function updateTahapDenganScope(
  tahapId: number,
  pekerjaanId: number,
  input: unknown,
  scope: "hanya_ini" | "ini_dan_seterusnya",
  seriId: number
): Promise<HasilOperasi> {
  const supabase = await createClient();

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

  // Ambil data tahap saat ini untuk menghitung selisih
  const { data: tahapLama, error: tahapError } = await supabase
    .from("tahap")
    .select("id, nama, tanggal, tanggal_mulai")
    .eq("id", tahapId)
    .single();

  if (tahapError || !tahapLama) {
    return {
      berhasil: false,
      galat: "Gagal mengambil data tahap",
    };
  }

  // Ambil data pekerjaan untuk menghitung selisih
  const { data: pekerjaan, error: pekerjaanError } = await supabase
    .from("pekerjaan")
    .select("tanggal, seri_id")
    .eq("id", pekerjaanId)
    .single();

  if (pekerjaanError || !pekerjaan) {
    return {
      berhasil: false,
      galat: "Gagal mengambil data pekerjaan",
    };
  }

  // Update data untuk tahap
  const updateData: Record<string, unknown> = {};
  if (data.nama !== undefined) updateData.nama = data.nama;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.tanggal !== undefined) updateData.tanggal = data.tanggal;
  if (data.tanggal_mulai !== undefined) updateData.tanggal_mulai = data.tanggal_mulai;
  if (data.catatan !== undefined) updateData.catatan = data.catatan;
  if (data.alasan !== undefined) updateData.alasan = data.alasan;

  // Update baris tahap
  const { error: updateError } = await supabase
    .from("tahap")
    .update(updateData)
    .eq("id", tahapId);

  if (updateError) {
    return {
      berhasil: false,
      galat: `Gagal mengupdate tahap: ${updateError.message}`,
    };
  }

  // Jika scope "ini_dan_seterusnya", update juga template
  if (scope === "ini_dan_seterusnya") {
    // Ambil template_tahap dari seri
    const { data: seri, error: seriError } = await supabase
      .from("seri_pekerjaan")
      .select("template_tahap")
      .eq("id", seriId)
      .single();

    if (seriError || !seri) {
      // Template tidak ada, tidak perlu update
    } else {
      const templateTahap = seri.template_tahap || [];

      // Cari dan update tahap di template berdasarkan nama lama
      const templateBaru = templateTahap.map((t: Record<string, unknown>) => {
        if (t.nama === tahapLama.nama) {
          // Hitung selisih baru
          let selisihTanggal: number | null = null;
          let selisihMulai: number | null = null;

          if (data.tanggal && pekerjaan.tanggal) {
            const tanggalBaru = new Date(data.tanggal);
            const tanggalPekerjaan = new Date(pekerjaan.tanggal);
            selisihTanggal = Math.floor((tanggalBaru.getTime() - tanggalPekerjaan.getTime()) / (1000 * 60 * 60 * 24));
          }

          if (data.tanggal_mulai && pekerjaan.tanggal) {
            const mulaiBaru = new Date(data.tanggal_mulai);
            const tanggalPekerjaan = new Date(pekerjaan.tanggal);
            selisihMulai = Math.floor((mulaiBaru.getTime() - tanggalPekerjaan.getTime()) / (1000 * 60 * 60 * 24));
          }

          return {
            ...t,
            nama: data.nama !== undefined ? data.nama : t.nama,
            selisih_tanggal: selisihTanggal ?? t.selisih_tanggal,
            selisih_mulai: selisihMulai ?? t.selisih_mulai,
          };
        }
        return t;
      });

      // Update template di seri
      await supabase
        .from("seri_pekerjaan")
        .update({ template_tahap: templateBaru })
        .eq("id", seriId);
    }
  }

  revalidatePath(`/pekerjaan/${pekerjaanId}`);

  return {
    berhasil: true,
    pesan: scope === "ini_dan_seterusnya"
      ? "Tahap berhasil diperbarui dan template diperbarui"
      : "Tahap berhasil diperbarui",
  };
}

/**
 * Update tahap (tanpa scope).
 */
export async function updateTahap(
  tahapId: number,
  pekerjaanId: number,
  input: unknown
): Promise<HasilOperasi> {
  const supabase = await createClient();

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
  const supabase = await createClient();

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
