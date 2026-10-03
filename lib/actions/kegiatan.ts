"use server";

/**
 * Server Actions untuk operasi CRUD kegiatan/event HC
 * Dengan dukungan kegiatan berulang
 */

import { buatKlienServer } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  skemaKegiatanInput,
  type HasilOperasi,
  type ScopeEdit,
} from "@/lib/schemas/kegiatan";

/**
 * Cek apakah user punya izin HCM/super_admin
 */
async function cekIzinHcm(): Promise<{ boleh: boolean; userId: string | null }> {
  const supabase = await buatKlienServer();
  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) {
    return { boleh: false, userId: null };
  }

  const { data: profil } = await supabase
    .from("profil")
    .select("peran")
    .eq("id", userData.user.id)
    .single();

  if (!profil || !["super_admin", "hcm"].includes(profil.peran)) {
    return { boleh: false, userId: null };
  }

  return { boleh: true, userId: userData.user.id };
}

/**
 * Tambah kegiatan baru.
 */
export async function tambahKegiatan(input: unknown): Promise<HasilOperasi<{ id: number }>> {
  const { boleh, userId } = await cekIzinHcm();
  if (!boleh || !userId) {
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk menambah data" };
  }

  const validasi = skemaKegiatanInput.safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const supabase = await buatKlienServer();
  const data = validasi.data;

  const { data: result, error } = await supabase
    .from("kegiatan")
    .insert({
      nama: data.nama,
      deskripsi: data.deskripsi ?? null,
      tanggal: data.tanggal,
      jam_mulai: data.jam_mulai,
      jam_selesai: data.jam_selesai,
      jenis: data.jenis,
      lokasi: data.jenis === "offline" ? data.lokasi : null,
      link_online: data.jenis === "online" ? (data.link_online || null) : null,
      dibuat_oleh: userId,
      berulang: data.berulang ?? false,
      frekuensi: data.berulang ? data.frekuensi : null,
      interval_ulang: data.berulang ? data.interval_ulang : null,
      hari_minggu: data.berulang && data.frekuensi === "mingguan" ? data.hari_minggu : null,
      berakhir_pada: data.berulang ? (data.berakhir_pada || null) : null,
      jumlah_kejadian: data.berulang ? (data.jumlah_kejadian || null) : null,
    })
    .select("id")
    .single();

  if (error) {
    return { berhasil: false, galat: `Gagal menyimpan data: ${error.message}` };
  }

  revalidatePath("/kegiatan");

  return { berhasil: true, data: { id: result.id }, pesan: "Kegiatan berhasil ditambahkan" };
}

/**
 * Update kegiatan dengan pilihan scope untuk berulang.
 */
export async function updateKegiatan(
  id: number,
  input: unknown,
  scope: ScopeEdit = "hanya_ini"
): Promise<hasilOperasi> {
  const { boleh } = await cekIzinHcm();
  if (!boleh) {
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk mengubah data" };
  }

  const supabase = await buatKlienServer();

  // Ambil data kegiatan saat ini
  const { data: kegiatan, error: fetchError } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !kegiatan) {
    return { berhasil: false, galat: "Kegiatan tidak ditemukan" };
  }

  const validasi = skemaKegiatanInput.partial().safeParse(input);
  if (!validasi.success) {
    return {
      berhasil: false,
      galat: validasi.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", "),
    };
  }

  const data = validasi.data;

  // Jika kegiatan berulang dan scope = "hanya_ini"
  if (kegiatan.berulang && scope === "hanya_ini") {
    // 1. Tambahkan tanggal ke pengecualian induk
    const pengecualianBaru = [...(kegiatan.pengecualian || []), kegiatan.tanggal];
    const { error: updateIndukError } = await supabase
      .from("kegiatan")
      .update({ pengecualian: pengecualianBaru })
      .eq("id", id);

    if (updateIndukError) {
      return { berhasil: false, galat: `Gagal update pengecualian: ${updateIndukError.message}` };
    }

    // 2. Insert baris baru sekali jalan dengan override
    const { error: insertError } = await supabase.from("kegiatan").insert({
      nama: data.nama ?? kegiatan.nama,
      deskripsi: data.deskripsi ?? kegiatan.deskripsi,
      tanggal: data.tanggal ?? kegiatan.tanggal,
      jam_mulai: data.jam_mulai ?? kegiatan.jam_mulai,
      jam_selesai: data.jam_selesai ?? kegiatan.jam_selesai,
      jenis: data.jenis ?? kegiatan.jenis,
      lokasi: data.jenis === "offline" ? (data.lokasi ?? kegiatan.lokasi) : null,
      link_online: data.jenis === "online" ? ((data.link_online as string) ?? kegiatan.link_online) : null,
      berulang: false,
      induk_id: id,
      tanggal_asli: kegiatan.tanggal,
      dibuat_oleh: (await cekIzinHcm()).userId,
    });

    if (insertError) {
      return { berhasil: false, galat: `Gagal membuat override: ${insertError.message}` };
    }

    revalidatePath("/kegiatan");
    return { berhasil: true, pesan: "Kegiatan berhasil diperbarui (hanya untuk kejadian ini)" };
  }

  // Jika kegiatan berulang dan scope = "ini_dan_seterusnya"
  if (kegiatan.berulang && scope === "ini_dan_seterusnya") {
    // Update induk: set berakhir_pada ke sehari sebelum tanggal ini
    const tanggalBaru = data.tanggal ?? kegiatan.tanggal;
    const tanggalParts = tanggalBaru.split("-").map(Number);
    const tanggalSebelumnya = new Date(tanggalParts[0], tanggalParts[1] - 1, tanggalParts[2] - 1);
    const until = tanggalSebelumnya.toISOString().split("T")[0];

    const { error: updateIndukError } = await supabase
      .from("kegiatan")
      .update({ berakhir_pada: until, jumlah_kejadian: null })
      .eq("id", id);

    if (updateIndukError) {
      return { berhasil: false, galat: `Gagal update induk: ${updateIndukError.message}` };
    }

    // Insert induk baru mulai dari tanggal ini
    const { error: insertError } = await supabase.from("kegiatan").insert({
      nama: data.nama ?? kegiatan.nama,
      deskripsi: data.deskripsi ?? kegiatan.deskripsi,
      tanggal: tanggalBaru,
      jam_mulai: data.jam_mulai ?? kegiatan.jam_mulai,
      jam_selesai: data.jam_selesai ?? kegiatan.jam_selesai,
      jenis: data.jenis ?? kegiatan.jenis,
      lokasi: data.jenis === "offline" ? (data.lokasi ?? kegiatan.lokasi) : null,
      link_online: data.jenis === "online" ? ((data.link_online as string) ?? kegiatan.link_online) : null,
      berulang: true,
      frekuensi: kegiatan.frekuensi,
      interval_ulang: kegiatan.interval_ulang,
      hari_minggu: kegiatan.hari_minggu,
      berakhir_pada: kegiatan.berakhir_pada,
      jumlah_kejadian: kegiatan.jumlah_kejadian,
      dibuat_oleh: (await cekIzinHcm()).userId,
    });

    if (insertError) {
      return { berhasil: false, galat: `Gagal membuat seri baru: ${insertError.message}` };
    }

    revalidatePath("/kegiatan");
    return { berhasil: true, pesan: "Kegiatan berhasil diperbarui (ini dan seterusnya)" };
  }

  // Untuk kegiatan tunggal atau scope "semua"
  const updateData: Record<string, unknown> = {};
  if (data.nama !== undefined) updateData.nama = data.nama;
  if (data.deskripsi !== undefined) updateData.deskripsi = data.deskripsi;
  if (data.tanggal !== undefined) updateData.tanggal = data.tanggal;
  if (data.jam_mulai !== undefined) updateData.jam_mulai = data.jam_mulai;
  if (data.jam_selesai !== undefined) updateData.jam_selesai = data.jam_selesai;
  if (data.jenis !== undefined) {
    updateData.jenis = data.jenis;
    if (data.jenis === "offline") {
      updateData.lokasi = data.lokasi ?? null;
      updateData.link_online = null;
    } else {
      updateData.link_online = (data.link_online as string) ?? null;
      updateData.lokasi = null;
    }
  }
  if (data.lokasi !== undefined && data.jenis === "offline") {
    updateData.lokasi = data.lokasi;
  }
  if (data.link_online !== undefined && data.jenis === "online") {
    updateData.link_online = data.link_online;
  }

  if (Object.keys(updateData).length === 0) {
    return { berhasil: false, galat: "Tidak ada data yang diubah" };
  }

  const { error } = await supabase.from("kegiatan").update(updateData).eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal memperbarui data: ${error.message}` };
  }

  revalidatePath("/kegiatan");

  return { berhasil: true, pesan: "Kegiatan berhasil diperbarui" };
}

/**
 * Hapus kegiatan dengan pilihan scope untuk berulang.
 */
export async function hapusKegiatan(id: number, scope: ScopeEdit = "semua"): Promise<hasilOperasi> {
  const { boleh } = await cekIzinHcm();
  if (!boleh) {
    return { berhasil: false, galat: "Anda tidak memiliki izin untuk menghapus data" };
  }

  const supabase = await buatKlienServer();

  // Ambil data kegiatan saat ini
  const { data: kegiatan, error: fetchError } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !kegiatan) {
    return { berhasil: false, galat: "Kegiatan tidak ditemukan" };
  }

  // Jika kegiatan berulang dan scope = "hanya_ini"
  if (kegiatan.berulang && scope === "hanya_ini") {
    // Tambah tanggal ke pengecualian induk
    const pengecualianBaru = [...(kegiatan.pengecualian || []), kegiatan.tanggal];
    const { error: updateError } = await supabase
      .from("kegiatan")
      .update({ pengecualian: pengecualianBaru })
      .eq("id", id);

    if (updateError) {
      return { berhasil: false, galat: `Gagal menambahkan pengecualian: ${updateError.message}` };
    }

    revalidatePath("/kegiatan");
    return { berhasil: true, pesan: "Kejadian berhasil dihapus (satu kejadian saja)" };
  }

  // Jika kegiatan berulang dan scope = "ini_dan_seterusnya"
  if (kegiatan.berulang && scope === "ini_dan_seterusnya") {
    // Set berakhir_pada ke sehari sebelum tanggal ini
    const tanggalParts = kegiatan.tanggal.split("-").map(Number);
    const tanggalSebelumnya = new Date(tanggalParts[0], tanggalParts[1] - 1, tanggalParts[2] - 1);
    const until = tanggalSebelumnya.toISOString().split("T")[0];

    const { error: updateError } = await supabase
      .from("kegiatan")
      .update({ berakhir_pada: until, jumlah_kejadian: null })
      .eq("id", id);

    if (updateError) {
      return { berhasil: false, galat: `Gagal menghentikan seri: ${updateError.message}` };
    }

    revalidatePath("/kegiatan");
    return { berhasil: true, pesan: "Seri berhasil dihentikan (ini dan seterusnya)" };
  }

  // Hapus biasa (langsung hapus, override ikut terhapus karena CASCADE)
  const { error } = await supabase.from("kegiatan").delete().eq("id", id);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus data: ${error.message}` };
  }

  revalidatePath("/kegiatan");

  return { berhasil: true, pesan: "Kegiatan berhasil dihapus" };
}

// Helper type
type hasilOperasi = { berhasil: true; pesan?: string } | { berhasil: false; galat: string };
