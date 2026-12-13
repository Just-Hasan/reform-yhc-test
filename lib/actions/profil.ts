"use server";

/**
 * Server Actions untuk foto profil pengguna.
 */

import { revalidatePath } from "next/cache";
import { ambilUserIdTerverifikasi } from "@/lib/supabase/server";
import { createClientAdmin } from "@/lib/supabase/admin";

const MAKS_UKURAN_AVATAR = 2 * 1024 * 1024; // 2 MB
const BUCKET_AVATAR = "avatar-profil";

export type HasilOperasiProfil<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/** Deteksi tipe gambar valid berdasarkan magic bytes. */
function deteksiFormatGambar(
  buf: Buffer
): { ext: string; contentType: string } | null {
  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  // PNG: 89 50 4E 47
  if (
    buf.length >= 4 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: "png", contentType: "image/png" };
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}

function ekstrakPathDariUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${BUCKET_AVATAR}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
}

/**
 * Unggah foto profil baru untuk pengguna yang sedang login.
 */
export async function unggahFotoProfil(
  formData: FormData
): Promise<HasilOperasiProfil<{ avatarUrl: string }>> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: "Sesi login tidak valid." };
  }

  const file = formData.get("foto");
  if (
    !file ||
    typeof file !== "object" ||
    typeof (file as Blob).arrayBuffer !== "function"
  ) {
    return { berhasil: false, galat: "Pilih berkas gambar terlebih dahulu." };
  }

  const blob = file as Blob;
  if (blob.size === 0) {
    return { berhasil: false, galat: "Berkas gambar kosong." };
  }
  if (blob.size > MAKS_UKURAN_AVATAR) {
    return { berhasil: false, galat: "Ukuran foto maksimal 2 MB." };
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const format = deteksiFormatGambar(buffer);
  if (!format) {
    return {
      berhasil: false,
      galat: "Format foto harus JPG, PNG, atau WebP.",
    };
  }

  const admin = createClientAdmin();

  // Ambil avatar lama untuk dibersihkan setelah upload berhasil
  const { data: profilLama } = await (admin as any)
    .from("profil")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();

  const pathBaru = `${userId}/avatar-${Date.now()}.${format.ext}`;

  const { error: uploadError } = await admin.storage
    .from(BUCKET_AVATAR)
    .upload(pathBaru, buffer, {
      contentType: format.contentType,
      upsert: true,
    });

  if (uploadError) {
    console.error("Gagal upload foto profil:", uploadError.message);
    return {
      berhasil: false,
      galat:
        "Gagal mengunggah foto. Pastikan migrasi bucket avatar-profil sudah dijalankan.",
    };
  }

  const {
    data: { publicUrl },
  } = admin.storage.from(BUCKET_AVATAR).getPublicUrl(pathBaru);

  const { error: updateError } = await (admin as any)
    .from("profil")
    .update({ avatar_url: publicUrl })
    .eq("id", userId);

  if (updateError) {
    await admin.storage.from(BUCKET_AVATAR).remove([pathBaru]);
    console.error("Gagal simpan avatar_url:", updateError.message);
    return {
      berhasil: false,
      galat:
        "Gagal menyimpan foto profil. Pastikan migrasi kolom avatar_url sudah dijalankan.",
    };
  }

  // Hapus file lama di storage (best-effort)
  const pathLama = ekstrakPathDariUrl(profilLama?.avatar_url);
  if (pathLama && pathLama !== pathBaru) {
    await admin.storage.from(BUCKET_AVATAR).remove([pathLama]);
  }

  revalidatePath("/profil");
  revalidatePath("/", "layout");

  return {
    berhasil: true,
    data: { avatarUrl: publicUrl },
    pesan: "Foto profil berhasil diperbarui.",
  };
}

/**
 * Hapus foto profil pengguna saat ini.
 */
export async function hapusFotoProfil(): Promise<HasilOperasiProfil> {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return { berhasil: false, galat: "Sesi login tidak valid." };
  }

  const admin = createClientAdmin();

  const { data: profilLama } = await (admin as any)
    .from("profil")
    .select("avatar_url")
    .eq("id", userId)
    .maybeSingle();

  const { error } = await (admin as any)
    .from("profil")
    .update({ avatar_url: null })
    .eq("id", userId);

  if (error) {
    console.error("Gagal menghapus avatar_url:", error.message);
    return { berhasil: false, galat: "Gagal menghapus foto profil." };
  }

  const pathLama = ekstrakPathDariUrl(profilLama?.avatar_url);
  if (pathLama) {
    await admin.storage.from(BUCKET_AVATAR).remove([pathLama]);
  }

  revalidatePath("/profil");
  revalidatePath("/", "layout");

  return { berhasil: true, pesan: "Foto profil dihapus." };
}
