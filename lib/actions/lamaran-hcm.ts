"use server";

/**
 * Server Actions untuk pengelolaan data pelamar (HCM / Super Admin).
 *
 * Tabel `lamaran` hanya bisa diakses lewat service key, sehingga setiap
 * aksi wajib didahului pengecekan peran di sisi server.
 */

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { createClientAdmin } from "@/lib/supabase/admin";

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

/**
 * Cek apakah pengguna saat ini boleh mengelola data pelamar.
 */
async function cekAkses(): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", user.id)
    .maybeSingle();

  return profil?.peran === "super_admin" || profil?.peran === "hcm";
}

/**
 * Ubah status proses rekrutmen seorang pelamar.
 */
export async function ubahStatusLamaran(
  id: number,
  status: string
): Promise<HasilOperasiLamaran> {
  if (!Number.isInteger(id) || id <= 0) {
    return { berhasil: false, galat: "Data pelamar tidak valid." };
  }

  if (!STATUS_VALID.includes(status)) {
    return { berhasil: false, galat: "Status tidak dikenal." };
  }

  if (!(await cekAkses())) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();

  const { error } = await admin
    .from("lamaran")
    .update({ status })
    .eq("id", id);

  if (error) {
    console.error("Gagal memperbarui status lamaran:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui status pelamar." };
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath(`/rekrutmen/pelamar/${id}`);
  revalidatePath("/beranda");

  return { berhasil: true, pesan: "Status pelamar diperbarui." };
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

  if (!(await cekAkses())) {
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
