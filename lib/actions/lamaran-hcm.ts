"use server";

/**
 * Server Actions untuk pengelolaan data pelamar (HCM / Super Admin).
 *
 * Fitur:
 * - Ubah status 10 tahap HRMS tunggal & massal (+ mode & sub-status Tes Tertulis Online)
 * - Simpan `status_sebelum_ditolak` otomatis untuk ucapan penolakan kontekstual
 * - Pengiriman notifikasi email via Brevo (single & batch)
 * - Ubah prioritas bintang (single & massal)
 * - Ekstraksi & hitung ulang skor kecocokan CV (unpdf server + simpan hasil OCR tesseract.js browser)
 * - Hapus pelamar massal beserta pembersihan seluruh berkas (CV, Cover Letter, Dokumen Tambahan, Hasil Tes)
 */

import { revalidatePath } from "next/cache";
import { createClientAdmin } from "@/lib/supabase/admin";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  kirimNotifikasiStatusLamaran,
  type PenerimaNotifikasiStatus,
} from "@/lib/email/notifikasi-lamaran";
import { PRIORITAS_KANDIDAT, type PrioritasKandidat } from "@/lib/status";
import {
  MODE_TES_TERTULIS,
  normalisasiStatusRekrutmen,
  STATUS_REKRUTMEN,
  SUB_STATUS_TES,
  type DokumenTambahanItem,
  type ModeTesTertulis,
  type SubStatusTes,
} from "@/lib/rekrutmen/tahapan";
import {
  ekstrakTeksPdfServer,
  hitungKecocokanCv,
} from "@/lib/rekrutmen/cv-matcher";

export type HasilOperasiLamaran<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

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
  modeTesTertulis?: ModeTesTertulis | null;
  subStatusTes?: SubStatusTes | null;
  instruksiTes?: string | null;
}

/**
 * Ubah status proses rekrutmen (10 tahap HRMS) untuk satu atau banyak pelamar sekaligus.
 */
export async function ubahBanyakStatusLamaran(
  ids: number[],
  statusInput: string,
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

  const status = normalisasiStatusRekrutmen(statusInput);
  if (!(STATUS_REKRUTMEN as readonly string[]).includes(status)) {
    return { berhasil: false, galat: "Status tidak dikenal." };
  }

  const { punyaAkses, userId } = await cekAksesPelamarProfil();
  if (!punyaAkses) {
    return { berhasil: false, galat: GALAT_TIDAK_BERHAK };
  }

  const admin = createClientAdmin();
  const sekarang = new Date().toISOString();

  // Ambil snapshot lamaran saat ini untuk riwayat, status_sebelum_ditolak, & email
  const { data: lamaranLama } = await admin
    .from("lamaran")
    .select("id, nama, email, status, lowongan:lowongan_id(judul)")
    .in("id", validIds);

  const petaKode = new Map<number, string | null>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kodeRows } = await (admin as any)
    .from("lamaran")
    .select("id, kode_lacak")
    .in("id", validIds);
  if (Array.isArray(kodeRows)) {
    for (const row of kodeRows) {
      petaKode.set(row.id, row.kode_lacak ?? null);
    }
  }

  const modeTes =
    status === "tes_tertulis"
      ? opsi?.modeTesTertulis &&
        MODE_TES_TERTULIS.includes(opsi.modeTesTertulis)
        ? opsi.modeTesTertulis
        : "online"
      : null;

  const subStatusTes =
    status === "tes_tertulis"
      ? opsi?.subStatusTes && SUB_STATUS_TES.includes(opsi.subStatusTes)
        ? opsi.subStatusTes
        : modeTes === "online"
          ? "menunggu_upload"
          : "sedang_direview"
      : null;

  // Jika menolak, simpan status_sebelum_ditolak per individu agar akurat
  if (status === "ditolak" && lamaranLama && lamaranLama.length > 0) {
    const hasilPerItem = await Promise.all(
      lamaranLama.map(async (item) => {
        const statusSebelum =
          item.status && item.status !== "ditolak"
            ? normalisasiStatusRekrutmen(item.status)
            : "ditinjau";

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let { error } = await (admin as any)
          .from("lamaran")
          .update({
            status: "ditolak",
            status_sebelum_ditolak: statusSebelum,
            diperbarui_di: sekarang,
            diterima_di: null,
          })
          .eq("id", item.id);

        if (error && error.code === "42703") {
          const retry = await admin
            .from("lamaran")
            .update({ status: "ditolak" })
            .eq("id", item.id);
          error = retry.error;
        }
        return error;
      })
    );

    const adaErr = hasilPerItem.find((e) => e !== null);
    if (adaErr) {
      console.error("Gagal memperbarui status ditolak:", adaErr.message);
      return { berhasil: false, galat: "Gagal memperbarui status pelamar." };
    }
  } else {
    const updatePayload: Record<string, unknown> = {
      status,
      diperbarui_di: sekarang,
      diterima_di: status === "diterima" ? sekarang : null,
    };

    if (status === "tes_tertulis") {
      updatePayload.mode_tes_tertulis = modeTes;
      updatePayload.sub_status_tes = subStatusTes;
      if (opsi?.instruksiTes !== undefined) {
        updatePayload.instruksi_tes = opsi.instruksiTes?.trim() || null;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let { error } = await (admin as any)
      .from("lamaran")
      .update(updatePayload)
      .in("id", validIds);

    if (error && error.code === "42703") {
      // Fallback bila kolom tes/diperbarui_di belum dimigrasi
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
  }

  // Catat riwayat status (best-effort)
  if (lamaranLama && lamaranLama.length > 0) {
    const riwayatRows = lamaranLama.map((item) => ({
      lamaran_id: item.id,
      status_dari: item.status,
      status_ke: status,
      catatan: opsi?.catatan?.trim() || null,
      diubah_oleh: userId,
      diubah_di: sekarang,
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: riwayatErr } = await (admin as any)
      .from("riwayat_status_lamaran")
      .insert(riwayatRows);
    if (riwayatErr && riwayatErr.code !== "42P01") {
      console.warn("Catat riwayat status gagal:", riwayatErr.message);
    }
  }

  // Kirim email notifikasi jika dicentang (termasuk penolakan kontekstual otomatis)
  let catatanEmail = "";
  if (opsi?.kirimEmail && lamaranLama && lamaranLama.length > 0) {
    const penerima: PenerimaNotifikasiStatus[] = lamaranLama.map((item) => {
      const lowongan = item.lowongan as unknown as { judul: string } | null;
      return {
        email: item.email,
        nama: item.nama,
        judulLowongan: lowongan?.judul ?? "Posisi di Yayasan Hasnur Centre",
        statusBaru: status,
        statusSebelumnya:
          item.status && item.status !== "ditolak" ? item.status : null,
        modeTesTertulis: modeTes,
        subStatusTes,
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

export async function ubahStatusLamaran(
  id: number,
  status: string,
  opsi?: OpsiUbahStatus
): Promise<HasilOperasiLamaran> {
  return ubahBanyakStatusLamaran([id], status, opsi);
}

/**
 * Perbarui mode (online/offline), sub-status, & instruksi khusus untuk tahap Tes Tertulis.
 */
export async function perbaruiDetailTesTertulis(
  id: number,
  input: {
    modeTesTertulis: ModeTesTertulis;
    subStatusTes: SubStatusTes;
    instruksiTes?: string | null;
    lanjutKeWawancara?: boolean;
  }
): Promise<HasilOperasiLamaran> {
  if (!Number.isInteger(id) || id <= 0) {
    return { berhasil: false, galat: "ID pelamar tidak valid." };
  }
  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) return { berhasil: false, galat: GALAT_TIDAK_BERHAK };

  const admin = createClientAdmin();
  const payload: Record<string, unknown> = {
    mode_tes_tertulis: input.modeTesTertulis,
    sub_status_tes: input.subStatusTes,
    instruksi_tes: input.instruksiTes?.trim() || null,
    diperbarui_di: new Date().toISOString(),
  };

  if (input.lanjutKeWawancara && input.subStatusTes === "lolos_wawancara") {
    payload.status = "wawancara_1";
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (admin as any)
    .from("lamaran")
    .update(payload)
    .eq("id", id);

  if (error) {
    if (error.code === "42703") {
      return {
        berhasil: false,
        galat: "Jalankan `supabase db push` untuk mengaktifkan kolom Tes Tertulis.",
      };
    }
    return { berhasil: false, galat: "Gagal memperbarui status tes tertulis." };
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath(`/rekrutmen/pelamar/${id}`);

  return {
    berhasil: true,
    pesan: input.lanjutKeWawancara
      ? "Kandidat dinyatakan lolos tes & dipindahkan ke Wawancara Tahap 1."
      : "Detail Tes Tertulis berhasil diperbarui.",
  };
}

/**
 * Hapus banyak lamaran sekaligus beserta seluruh berkas di bucket privat.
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let fetchRes = await (admin as any)
    .from("lamaran")
    .select("id, path_cv, path_cover_letter, dokumen_tambahan_json, path_hasil_tes")
    .in("id", validIds);

  if (fetchRes.error && fetchRes.error.code === "42703") {
    fetchRes = await admin
      .from("lamaran")
      .select("id, path_cv")
      .in("id", validIds);
  }

  const targetRows = (fetchRes.data ?? []) as Array<{
    id: number;
    path_cv: string;
    path_cover_letter?: string | null;
    dokumen_tambahan_json?: DokumenTambahanItem[] | null;
    path_hasil_tes?: string | null;
  }>;

  if (fetchRes.error || targetRows.length === 0) {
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

  const paths: string[] = [];
  for (const r of targetRows) {
    if (r.path_cv) paths.push(r.path_cv);
    if (r.path_cover_letter) paths.push(r.path_cover_letter);
    if (r.path_hasil_tes) paths.push(r.path_hasil_tes);
    if (Array.isArray(r.dokumen_tambahan_json)) {
      for (const d of r.dokumen_tambahan_json) {
        if (d?.path) paths.push(d.path);
      }
    }
  }

  if (paths.length > 0) {
    const { error: storageErr } = await admin.storage
      .from("cv-pelamar")
      .remove(paths);
    if (storageErr) {
      console.warn("Sebagian berkas gagal dihapus:", storageErr.message);
    }
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath("/beranda");

  return {
    berhasil: true,
    pesan: `${targetRows.length} data pelamar berhasil dihapus.`,
  };
}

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

export async function ubahPrioritasLamaran(
  id: number,
  prioritas: PrioritasKandidat
): Promise<HasilOperasiLamaran> {
  return ubahBanyakPrioritasLamaran([id], prioritas);
}

/**
 * Ekstrak & hitung ulang skor kecocokan CV (batch maks. 30 kandidat per klik agar aman di Vercel)
 * untuk seluruh pelamar pada satu lowongan yang belum dihitung atau ingin diperbarui.
 */
export async function hitungUlangKecocokanCvLowongan(
  lowonganId: number
): Promise<HasilOperasiLamaran<{ diproses: number; nonAts: number }>> {
  if (!Number.isInteger(lowonganId) || lowonganId <= 0) {
    return { berhasil: false, galat: "Pilih lowongan terlebih dahulu." };
  }

  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) return { berhasil: false, galat: GALAT_TIDAK_BERHAK };

  const admin = createClientAdmin();
  const { data: lowongan, error: lowErr } = await admin
    .from("lowongan")
    .select("id, judul, deskripsi_json, persyaratan_json")
    .eq("id", lowonganId)
    .maybeSingle();

  if (lowErr || !lowongan) {
    return { berhasil: false, galat: "Lowongan tidak ditemukan." };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: pelamarRows, error: pelErr } = await (admin as any)
    .from("lamaran")
    .select("id, path_cv, cover_letter_teks, teks_cv, status_ekstrak_cv")
    .eq("lowongan_id", lowonganId)
    .order("dilamar_di", { ascending: false })
    .limit(40);

  if (pelErr) {
    if (pelErr.code === "42703") {
      return {
        berhasil: false,
        galat: "Jalankan `supabase db push` terlebih dahulu untuk kolom CV Matching.",
      };
    }
    return { berhasil: false, galat: "Gagal memuat daftar pelamar." };
  }

  const daftar = (pelamarRows ?? []) as Array<{
    id: number;
    path_cv: string;
    cover_letter_teks?: string | null;
    teks_cv?: string | null;
    status_ekstrak_cv?: string | null;
  }>;

  let diproses = 0;
  let nonAts = 0;

  for (const item of daftar) {
    let teks = item.teks_cv ?? "";
    let statusEkstrak = item.status_ekstrak_cv ?? "belum";

    if (!teks && statusEkstrak !== "ocr") {
      const { data: blob } = await admin.storage
        .from("cv-pelamar")
        .download(item.path_cv);
      if (blob) {
        const buf = Buffer.from(await blob.arrayBuffer());
        const hasil = await ekstrakTeksPdfServer(buf);
        teks = hasil.teks;
        statusEkstrak = hasil.status;
      } else {
        statusEkstrak = "gagal";
      }
    }

    if (statusEkstrak === "scan_non_ats") {
      nonAts += 1;
    }

    const match =
      teks.length >= 30
        ? hitungKecocokanCv({
            teksCv: teks,
            coverLetterTeks: item.cover_letter_teks,
            judulLowongan: lowongan.judul,
            deskripsi: lowongan.deskripsi_json,
            persyaratan: lowongan.persyaratan_json,
          })
        : null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin as any)
      .from("lamaran")
      .update({
        teks_cv: teks || null,
        status_ekstrak_cv: statusEkstrak,
        skor_kecocokan: match ? match.skor : null,
        kata_kunci_cocok_json: match ? match.kataKunciCocok : [],
      })
      .eq("id", item.id);

    diproses += 1;
  }

  revalidatePath("/rekrutmen/pelamar");

  return {
    berhasil: true,
    data: { diproses, nonAts },
    pesan:
      nonAts > 0
        ? `${diproses} CV selesai dianalisis (${nonAts} CV terdeteksi Non-ATS/Scan — gunakan tombol Scan OCR di browser).`
        : `${diproses} CV selesai dianalisis dan diperingkat.`,
  };
}

/**
 * Simpan hasil teks OCR (`tesseract.js` dari browser HR) untuk CV Non-ATS/Scan
 * dan langsung hitung ulang skor kecocokannya terhadap persyaratan lowongan.
 */
export async function simpanTeksOcrCvLamaran(
  lamaranId: number,
  teksOcr: string
): Promise<HasilOperasiLamaran<{ skor: number; kataKunciCocok: string[] }>> {
  if (!Number.isInteger(lamaranId) || lamaranId <= 0) {
    return { berhasil: false, galat: "ID lamaran tidak valid." };
  }

  const { punyaAkses } = await cekAksesPelamarProfil();
  if (!punyaAkses) return { berhasil: false, galat: GALAT_TIDAK_BERHAK };

  const teksBersih = teksOcr.replace(/\s+/g, " ").trim().slice(0, 40000);
  if (teksBersih.length < 15) {
    return {
      berhasil: false,
      galat: "Teks hasil OCR terlalu sedikit untuk dianalisis.",
    };
  }

  const admin = createClientAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lamaran, error } = await (admin as any)
    .from("lamaran")
    .select(
      "id, cover_letter_teks, lowongan:lowongan_id(judul, deskripsi_json, persyaratan_json)"
    )
    .eq("id", lamaranId)
    .maybeSingle();

  if (error || !lamaran) {
    return { berhasil: false, galat: "Lamaran tidak ditemukan." };
  }

  const lowongan = Array.isArray(lamaran.lowongan)
    ? lamaran.lowongan[0]
    : lamaran.lowongan;

  const match = hitungKecocokanCv({
    teksCv: teksBersih,
    coverLetterTeks: lamaran.cover_letter_teks,
    judulLowongan: lowongan?.judul ?? "",
    deskripsi: lowongan?.deskripsi_json,
    persyaratan: lowongan?.persyaratan_json,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: updErr } = await (admin as any)
    .from("lamaran")
    .update({
      teks_cv: teksBersih,
      status_ekstrak_cv: "ocr",
      skor_kecocokan: match.skor,
      kata_kunci_cocok_json: match.kataKunciCocok,
    })
    .eq("id", lamaranId);

  if (updErr) {
    return { berhasil: false, galat: "Gagal menyimpan hasil OCR." };
  }

  revalidatePath("/rekrutmen/pelamar");
  revalidatePath(`/rekrutmen/pelamar/${lamaranId}`);

  return {
    berhasil: true,
    data: { skor: match.skor, kataKunciCocok: match.kataKunciCocok },
    pesan: `Hasil OCR tersimpan — kecocokan CV: ${match.skor}%.`,
  };
}
