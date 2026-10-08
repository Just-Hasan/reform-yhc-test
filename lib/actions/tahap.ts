"use server"

import z from "zod";
import { skemaTahap, skemaUpdateTahap } from "../schemas";
import { buatKlienServer } from "../supabase";
import { HasilOperasi } from "./pekerjaan";
import { revalidatePath } from "next/cache";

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
