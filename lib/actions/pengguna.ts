"use server";

/**
 * Server Actions manajemen pengguna (khusus Super Admin & HCM).
 * - Mengatur izin akses Sesi Satu-Satu untuk staf HR (karyawan)
 * - Mengubah peran pengguna
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClientAdmin } from "@/lib/supabase/admin";
import {
  ambilProfilSaya,
  type BarisPengguna,
} from "@/lib/supabase/queries/pengguna";

export type HasilOperasiPengguna<T = undefined> =
  | { berhasil: true; pesan?: string; data?: T }
  | { berhasil: false; galat: string };

const schemaUuid = z.string().uuid("ID pengguna tidak valid");
const schemaPeran = z.enum(["karyawan", "hcm", "super_admin"]);

const schemaTambahPengguna = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format alamat email tidak valid."),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
  peran: schemaPeran.default("karyawan"),
  akses_sesi_satu_satu: z.boolean().default(false),
});

export type InputTambahPengguna = z.input<typeof schemaTambahPengguna>;

/**
 * Tambah akun karyawan / staf HR baru (langsung aktif tanpa konfirmasi email).
 * Khusus Super Admin & HCM. Hanya Super Admin yang boleh membuat akun Super Admin.
 */
export async function tambahPengguna(
  input: InputTambahPengguna
): Promise<HasilOperasiPengguna<BarisPengguna>> {
  const validasi = schemaTambahPengguna.safeParse(input);
  if (!validasi.success) {
    const pesanPertama =
      validasi.error.issues[0]?.message ?? "Data karyawan tidak valid.";
    return { berhasil: false, galat: pesanPertama };
  }

  const saya = await ambilProfilSaya();
  if (!saya || (saya.peran !== "super_admin" && saya.peran !== "hcm")) {
    return {
      berhasil: false,
      galat: "Anda tidak memiliki izin menambahkan pengguna baru.",
    };
  }

  const { nama, email, password, peran, akses_sesi_satu_satu } = validasi.data;

  if (peran === "super_admin" && saya.peran !== "super_admin") {
    return {
      berhasil: false,
      galat: "Hanya Super Admin yang dapat membuat akun Super Admin.",
    };
  }

  const admin = createClientAdmin();

  const { data: dibuat, error: errAuth } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nama },
  });

  if (errAuth || !dibuat?.user) {
    const pesan = errAuth?.message?.toLowerCase() ?? "";
    if (
      errAuth?.code === "email_exists" ||
      pesan.includes("already been registered") ||
      pesan.includes("already exists")
    ) {
      return {
        berhasil: false,
        galat: "Alamat email tersebut sudah terdaftar di sistem.",
      };
    }
    console.error("Gagal membuat akun auth pengguna:", errAuth?.message);
    return {
      berhasil: false,
      galat: errAuth?.message ?? "Gagal membuat akun pengguna baru.",
    };
  }

  const userId = dibuat.user.id;
  const aksesSesiEfektif =
    peran === "karyawan" ? Boolean(akses_sesi_satu_satu) : false;
  const waktuBuat = dibuat.user.created_at ?? new Date().toISOString();

  // Upsert profil (aman baik ada maupun tanpa trigger auth.users)
  let { error: errProfil } = await (admin as any)
    .from("profil")
    .upsert(
      {
        id: userId,
        nama,
        peran,
        akses_sesi_satu_satu: aksesSesiEfektif,
      },
      { onConflict: "id" }
    );

  // Fallback jika migrasi kolom akses_sesi_satu_satu belum di-push
  if (errProfil && errProfil.code === "42703") {
    const fallback = await admin
      .from("profil")
      .upsert(
        {
          id: userId,
          nama,
          peran,
        },
        { onConflict: "id" }
      );
    errProfil = fallback.error;
  }

  if (errProfil) {
    console.error("Gagal menyimpan profil pengguna baru:", errProfil.message);
    // Rollback akun auth agar tidak yatim
    await admin.auth.admin.deleteUser(userId).catch((err) => {
      console.error("Gagal rollback akun auth:", err);
    });
    return {
      berhasil: false,
      galat: "Gagal menyimpan data profil karyawan. Silakan coba lagi.",
    };
  }

  revalidatePath("/pengguna");
  revalidatePath("/sesi-satu-satu");
  revalidatePath("/", "layout");

  return {
    berhasil: true,
    pesan: `Akun ${nama} berhasil dibuat dan langsung aktif.`,
    data: {
      id: userId,
      nama,
      email,
      peran,
      avatar_url: null,
      akses_sesi_satu_satu: aksesSesiEfektif,
      dibuat_di: waktuBuat,
    },
  };
}

/**
 * Aktifkan atau nonaktifkan izin Sesi Satu-Satu bagi seorang staf HR.
 */
export async function ubahAksesSesiPengguna(
  targetUserId: string,
  aktif: boolean
): Promise<HasilOperasiPengguna> {
  if (!schemaUuid.safeParse(targetUserId).success) {
    return { berhasil: false, galat: "ID pengguna tidak valid." };
  }

  const saya = await ambilProfilSaya();
  if (!saya || (saya.peran !== "super_admin" && saya.peran !== "hcm")) {
    return {
      berhasil: false,
      galat: "Anda tidak memiliki izin mengubah pengaturan pengguna.",
    };
  }

  const admin = createClientAdmin();
  const { error } = await (admin as any)
    .from("profil")
    .update({ akses_sesi_satu_satu: Boolean(aktif) })
    .eq("id", targetUserId);

  if (error) {
    if (error.code === "42703") {
      return {
        berhasil: false,
        galat:
          "Kolom akses_sesi_satu_satu belum tersedia. Jalankan `supabase db push` terlebih dahulu.",
      };
    }
    console.error("Gagal ubah akses sesi pengguna:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui akses Sesi Satu-Satu." };
  }

  revalidatePath("/pengguna");
  revalidatePath("/sesi-satu-satu");
  revalidatePath("/", "layout");

  return {
    berhasil: true,
    pesan: aktif
      ? "Akses Sesi Satu-Satu diaktifkan untuk pengguna ini."
      : "Akses Sesi Satu-Satu dinonaktifkan untuk pengguna ini.",
  };
}

/**
 * Ubah peran pengguna (karyawan / hcm / super_admin).
 */
export async function ubahPeranPengguna(
  targetUserId: string,
  peranBaru: "karyawan" | "hcm" | "super_admin"
): Promise<HasilOperasiPengguna> {
  if (!schemaUuid.safeParse(targetUserId).success) {
    return { berhasil: false, galat: "ID pengguna tidak valid." };
  }

  if (!schemaPeran.safeParse(peranBaru).success) {
    return { berhasil: false, galat: "Peran tidak dikenal." };
  }

  const saya = await ambilProfilSaya();
  if (!saya || (saya.peran !== "super_admin" && saya.peran !== "hcm")) {
    return {
      berhasil: false,
      galat: "Anda tidak memiliki izin mengubah peran pengguna.",
    };
  }

  if (targetUserId === saya.id) {
    return {
      berhasil: false,
      galat: "Anda tidak dapat mengubah peran akun sendiri.",
    };
  }

  const admin = createClientAdmin();

  const { data: target } = await admin
    .from("profil")
    .select("peran")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!target) {
    return { berhasil: false, galat: "Pengguna tidak ditemukan." };
  }

  // Hanya Super Admin yang boleh menetapkan atau mengubah peran Super Admin
  if (
    (target.peran === "super_admin" || peranBaru === "super_admin") &&
    saya.peran !== "super_admin"
  ) {
    return {
      berhasil: false,
      galat: "Hanya Super Admin yang dapat mengelola peran Super Admin.",
    };
  }

  const { error } = await admin
    .from("profil")
    .update({ peran: peranBaru })
    .eq("id", targetUserId);

  if (error) {
    console.error("Gagal ubah peran pengguna:", error.message);
    return { berhasil: false, galat: "Gagal memperbarui peran pengguna." };
  }

  revalidatePath("/pengguna");
  revalidatePath("/", "layout");

  return { berhasil: true, pesan: "Peran pengguna berhasil diperbarui." };
}
