/**
 * Server Action untuk lamaran kerja publik, pelacakan status 5-parent,
 * serta pengunggahan / unggah ulang hasil Tes Tertulis Online.
 */

"use server";

import { headers } from "next/headers";
import { createHash, randomBytes, randomUUID } from "crypto";
import { createClientAdmin, type KlienAdmin } from "@/lib/supabase/admin";
import {
  hitungJumlahKata,
  MAKS_JUMLAH_DOKUMEN_TAMBAHAN,
  MAKS_KATA_COVER_LETTER,
  MAKS_UKURAN_BERKAS_LAMARAN,
  MIME_DOKUMEN_TAMBAHAN_DIIZINKAN,
  MIN_KATA_COVER_LETTER,
  skemaLamaranInput,
} from "@/lib/schemas/lamaran";
import { kirimEmailKonfirmasiLamaran } from "@/lib/email/notifikasi-lamaran";
import { sebarkanNotifikasiLamaranBaru } from "@/lib/notifikasi/lamaran";
import {
  ekstrakTeksPdfServer,
  hitungKecocokanCv,
} from "@/lib/rekrutmen/cv-matcher";
import type {
  DokumenTambahanItem,
  ModeTesTertulis,
  SubStatusTes,
} from "@/lib/rekrutmen/tahapan";

/** Hasilkan kode lacak unik non-tebak seperti "YHC-8K4M-92PA". */
function buatKodeLacak(): string {
  const alfabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = randomBytes(8);
  let hasil = "";
  for (let i = 0; i < 8; i += 1) {
    hasil += alfabet[bytes[i] % alfabet.length];
    if (i === 3) hasil += "-";
  }
  return `YHC-${hasil}`;
}

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string; detail?: Record<string, string> };

const GALAT_GENERIK = "Terjadi kesalahan. Silakan coba lagi.";
const MAKS_UKURAN_CV = MAKS_UKURAN_BERKAS_LAMARAN; // 4 MB
const MAKS_UKURAN_HASIL_TES = 8 * 1024 * 1024; // 8 MB
const MAKS_LAMARAN_PER_JAM = 5;

const EKSTENSI_PER_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
};

type KlienDb = KlienAdmin;

async function ambilIP(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return h.get("x-real-ip") ?? "tidak-diketahui";
}

function hashIP(ip: string, salt: string): string {
  return createHash("sha256").update(ip + salt).digest("hex");
}

function tanggalHariIniWITA(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
  }).format(new Date());
}

async function verifikasiTurnstile(
  token: string,
  ip: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY belum dikonfigurasi");
    return false;
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip !== "tidak-diketahui") body.set("remoteip", ip);

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return false;

    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    console.error("Verifikasi Turnstile gagal (jaringan)");
    return false;
  }
}

async function cekRateLimit(
  supabase: KlienDb,
  ipHash: string
): Promise<boolean> {
  const satuJamLalu = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  const { count, error } = await supabase
    .from("lamaran")
    .select("*", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("dilamar_di", satuJamLalu);

  if (error) {
    console.error("Rate limit query gagal:", error.message);
    return false;
  }

  return (count ?? 0) < MAKS_LAMARAN_PER_JAM;
}

function adalahBerkas(
  v: unknown
): v is {
  name?: string;
  type?: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
} {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as { arrayBuffer?: unknown }).arrayBuffer === "function" &&
    typeof (v as { size?: unknown }).size === "number"
  );
}

function adalahPDF(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).equals(Buffer.from("%PDF-"));
}

function validasiMagicBytesDokumen(buffer: Buffer, mime: string): boolean {
  if (mime === "application/pdf") return adalahPDF(buffer);
  if (mime === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  }
  if (mime === "image/webp") {
    return (
      buffer.subarray(0, 4).equals(Buffer.from("RIFF")) &&
      buffer.subarray(8, 12).equals(Buffer.from("WEBP"))
    );
  }
  if (
    mime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    // DOCX adalah arsip ZIP (PK\x03\x04)
    return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  }
  return false;
}

async function uploadBerkasStorage(
  supabase: KlienDb,
  path: string,
  buffer: Buffer,
  contentType: string
): Promise<boolean> {
  const { error } = await supabase.storage
    .from("cv-pelamar")
    .upload(path, buffer, {
      contentType,
      upsert: false,
    });
  if (error) {
    console.error("Upload berkas lamaran gagal:", error.message);
    return false;
  }
  return true;
}

async function hapusBanyakBerkasStorage(
  supabase: KlienDb,
  paths: string[]
): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from("cv-pelamar").remove(paths);
  if (error) {
    console.error("Hapus berkas yatim gagal:", error.message);
  }
}

// =====================================================
// Server Action: Submit Lamaran Kerja
// =====================================================

export async function applyToJob(
  lowonganId: number,
  formData: FormData
): Promise<HasilOperasi> {
  // 1. Honeypot
  const honeypot = formData.get("website");
  if (typeof honeypot === "string" && honeypot.length > 0) {
    return { berhasil: true, pesan: "Lamaran terkirim" };
  }

  const ip = await ambilIP();

  // 2. Turnstile (fail closed)
  const tokenTurnstile = formData.get("turnstileToken");
  if (typeof tokenTurnstile !== "string" || tokenTurnstile.length === 0) {
    return { berhasil: false, galat: "Verifikasi gagal, coba lagi" };
  }
  if (!(await verifikasiTurnstile(tokenTurnstile, ip))) {
    return { berhasil: false, galat: "Verifikasi gagal, coba lagi" };
  }

  // 3. Validasi Zod
  const rawCoverLetterTeks = formData.get("coverLetterTeks");
  const validasi = skemaLamaranInput.safeParse({
    nama: formData.get("nama"),
    email: formData.get("email"),
    telepon: formData.get("telepon"),
    persetujuan: formData.get("persetujuan") === "on" ? true : undefined,
    turnstileToken: tokenTurnstile,
    coverLetterTeks:
      typeof rawCoverLetterTeks === "string" ? rawCoverLetterTeks.trim() : "",
    cv: formData.get("cv"),
    honeypot: "",
  });

  if (!validasi.success) {
    const detail: Record<string, string> = {};
    validasi.error.issues.forEach((issue) => {
      const path = issue.path.join(".");
      if (!detail[path]) {
        detail[path] = issue.message;
      }
    });
    return { berhasil: false, galat: "Data tidak valid", detail };
  }

  const data = validasi.data;
  const email = data.email.trim().toLowerCase();
  const nama = data.nama.trim();
  const telepon = data.telepon.trim();
  const coverLetterTeks = data.coverLetterTeks.trim() || null;

  const supabase = createClientAdmin();

  // 4. Lowongan masih valid (ambil juga deskripsi & persyaratan untuk CV matching)
  const hariIni = tanggalHariIniWITA();
  const { data: lowongan } = await supabase
    .from("lowongan")
    .select("id, judul, deskripsi_json, persyaratan_json")
    .eq("id", lowonganId)
    .eq("status", "terbit")
    .is("dihapus_di", null)
    .or(`berakhir_pada.is.null,berakhir_pada.gte.${hariIni}`)
    .maybeSingle();

  if (!lowongan) {
    return { berhasil: false, galat: "Lowongan sudah ditutup" };
  }

  // 5. Rate limit
  const salt = process.env.IP_HASH_SALT;
  if (!salt) {
    console.error("IP_HASH_SALT belum dikonfigurasi");
    return { berhasil: false, galat: GALAT_GENERIK };
  }
  const ipHash = hashIP(ip, salt);

  if (!(await cekRateLimit(supabase, ipHash))) {
    return {
      berhasil: false,
      galat: "Terlalu banyak lamaran dari jaringan Anda. Coba lagi dalam 1 jam.",
    };
  }

  // 6. Validasi CV + Cover Letter File (opsional) + Dokumen Tambahan (opsional)
  const cv = formData.get("cv");
  if (!adalahBerkas(cv) || cv.size === 0) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: { cv: "CV wajib diunggah" },
    };
  }
  if (cv.size > MAKS_UKURAN_CV) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: { cv: "Ukuran CV maksimal 4MB" },
    };
  }

  const cvBuffer = Buffer.from(await cv.arrayBuffer());
  if (!adalahPDF(cvBuffer)) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: { cv: "File CV harus berformat PDF" },
    };
  }

  // Cover letter wajib: boleh ditulis langsung (min 20 karakter) atau diunggah dalam format PDF
  const rawCoverFile = formData.get("coverLetterFile");
  let coverLetterBuffer: Buffer | null = null;
  if (adalahBerkas(rawCoverFile) && rawCoverFile.size > 0) {
    if (rawCoverFile.size > MAKS_UKURAN_CV) {
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: { coverLetterFile: "Ukuran Cover Letter maksimal 4MB" },
      };
    }
    const buf = Buffer.from(await rawCoverFile.arrayBuffer());
    if (!adalahPDF(buf)) {
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: { coverLetterFile: "Cover Letter harus berformat PDF" },
      };
    }
    coverLetterBuffer = buf;
  }

  const jumlahKataCover = hitungJumlahKata(coverLetterTeks);
  if (!coverLetterBuffer) {
    if (jumlahKataCover < MIN_KATA_COVER_LETTER) {
      return {
        berhasil: false,
        galat: `Cover Letter minimal ${MIN_KATA_COVER_LETTER} kata`,
        detail: {
          coverLetterTeks: `Cover Letter wajib minimal ${MIN_KATA_COVER_LETTER} kata (saat ini ${jumlahKataCover} kata; panjang ideal 250–300 kata) atau unggah berkas PDF.`,
          coverLetterFile:
            "Cover Letter wajib diunggah (format PDF) atau tulis langsung minimal 200 kata.",
        },
      };
    }
    if (jumlahKataCover > MAKS_KATA_COVER_LETTER) {
      return {
        berhasil: false,
        galat: `Cover Letter maksimal ${MAKS_KATA_COVER_LETTER} kata`,
        detail: {
          coverLetterTeks: `Cover Letter maksimal ${MAKS_KATA_COVER_LETTER} kata (saat ini ${jumlahKataCover} kata). Ringkas menjadi 3–4 paragraf atau unggah berkas PDF.`,
        },
      };
    }
  }

  // Dokumen tambahan multi-file (opsional, maks 5 file)
  const rawDokumenList = formData
    .getAll("dokumenTambahan")
    .filter((f): f is ReturnType<typeof formData.get> & { size: number } =>
      adalahBerkas(f) && f.size > 0
    );

  if (rawDokumenList.length > MAKS_JUMLAH_DOKUMEN_TAMBAHAN) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: {
        dokumenTambahan: `Maksimal ${MAKS_JUMLAH_DOKUMEN_TAMBAHAN} dokumen tambahan.`,
      },
    };
  }

  const dokumenSiapUpload: Array<{
    nama: string;
    mime: string;
    ext: string;
    ukuran: number;
    buffer: Buffer;
  }> = [];

  for (const item of rawDokumenList) {
    if (!adalahBerkas(item)) continue;
    const mime = (item.type || "").toLowerCase();
    if (
      !(MIME_DOKUMEN_TAMBAHAN_DIIZINKAN as readonly string[]).includes(mime)
    ) {
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: {
          dokumenTambahan: `Format file "${item.name ?? "dokumen"}" tidak didukung (gunakan PDF, JPG, PNG, WebP, atau DOCX).`,
        },
      };
    }
    if (item.size > MAKS_UKURAN_CV) {
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: {
          dokumenTambahan: `Ukuran "${item.name ?? "dokumen"}" melebihi 4MB.`,
        },
      };
    }
    const buf = Buffer.from(await item.arrayBuffer());
    if (!validasiMagicBytesDokumen(buf, mime)) {
      return {
        berhasil: false,
        galat: "Data tidak valid",
        detail: {
          dokumenTambahan: `Isi file "${item.name ?? "dokumen"}" tidak sesuai dengan formatnya.`,
        },
      };
    }
    dokumenSiapUpload.push({
      nama: (item.name || "dokumen").slice(0, 120),
      mime,
      ext: EKSTENSI_PER_MIME[mime] ?? "bin",
      ukuran: item.size,
      buffer: buf,
    });
  }

  // Unggah semua berkas ke storage (lacak agar bisa dibersihkan bila insert DB gagal)
  const pathsTerunggah: string[] = [];
  const cvPath = `${lowongan.id}/${randomUUID()}.pdf`;
  if (!(await uploadBerkasStorage(supabase, cvPath, cvBuffer, "application/pdf"))) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }
  pathsTerunggah.push(cvPath);

  let pathCoverLetter: string | null = null;
  if (coverLetterBuffer) {
    pathCoverLetter = `${lowongan.id}/cover-letter-${randomUUID()}.pdf`;
    const okCl = await uploadBerkasStorage(
      supabase,
      pathCoverLetter,
      coverLetterBuffer,
      "application/pdf"
    );
    if (!okCl) {
      await hapusBanyakBerkasStorage(supabase, pathsTerunggah);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
    pathsTerunggah.push(pathCoverLetter);
  }

  const dokumenTersimpan: DokumenTambahanItem[] = [];
  for (const dok of dokumenSiapUpload) {
    const dokPath = `${lowongan.id}/dok-${randomUUID()}.${dok.ext}`;
    const okDok = await uploadBerkasStorage(
      supabase,
      dokPath,
      dok.buffer,
      dok.mime
    );
    if (!okDok) {
      await hapusBanyakBerkasStorage(supabase, pathsTerunggah);
      return { berhasil: false, galat: GALAT_GENERIK };
    }
    pathsTerunggah.push(dokPath);
    dokumenTersimpan.push({
      nama: dok.nama,
      path: dokPath,
      mime: dok.mime,
      ukuran: dok.ukuran,
    });
  }

  // 7. Ekstraksi teks CV (unpdf) & hitung skor kecocokan terhadap deskripsi/persyaratan
  const ekstrak = await ekstrakTeksPdfServer(cvBuffer);
  const skorMatch =
    ekstrak.status === "teks"
      ? hitungKecocokanCv({
          teksCv: ekstrak.teks,
          coverLetterTeks,
          judulLowongan: lowongan.judul,
          deskripsi: lowongan.deskripsi_json,
          persyaratan: lowongan.persyaratan_json,
        })
      : { skor: 0, kataKunciCocok: [] as string[], totalKataKunciSyarat: 0 };

  // 8. Simpan lamaran beserta status awal 'baru', berkas, & hasil CV matching
  const kodeLacak = buatKodeLacak();
  const payloadLengkap = {
    lowongan_id: lowongan.id,
    nama,
    email,
    telepon,
    path_cv: cvPath,
    persetujuan_data_di: new Date().toISOString(),
    ip_hash: ipHash,
    status: "baru",
    kode_lacak: kodeLacak,
    cover_letter_teks: coverLetterTeks,
    path_cover_letter: pathCoverLetter,
    dokumen_tambahan_json: dokumenTersimpan,
    teks_cv: ekstrak.teks || null,
    status_ekstrak_cv: ekstrak.status,
    skor_kecocokan: ekstrak.status === "teks" ? skorMatch.skor : null,
    kata_kunci_cocok_json: skorMatch.kataKunciCocok,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let insertResult = await (supabase as any)
    .from("lamaran")
    .insert(payloadLengkap)
    .select("id")
    .single();

  if (insertResult.error && insertResult.error.code === "42703") {
    // Fallback bila migrasi kolom baru belum dijalankan
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    insertResult = await (supabase as any)
      .from("lamaran")
      .insert({
        lowongan_id: lowongan.id,
        nama,
        email,
        telepon,
        path_cv: cvPath,
        persetujuan_data_di: new Date().toISOString(),
        ip_hash: ipHash,
        status: "baru",
        kode_lacak: kodeLacak,
      })
      .select("id")
      .single();

    if (insertResult.error && insertResult.error.code === "42703") {
      insertResult = await supabase
        .from("lamaran")
        .insert({
          lowongan_id: lowongan.id,
          nama,
          email,
          telepon,
          path_cv: cvPath,
          persetujuan_data_di: new Date().toISOString(),
          ip_hash: ipHash,
          status: "baru",
        })
        .select("id")
        .single();
    }
  }

  const insertError = insertResult.error;
  if (insertError) {
    await hapusBanyakBerkasStorage(supabase, pathsTerunggah);

    if (insertError.code === "23505") {
      return { berhasil: false, galat: "Anda sudah melamar posisi ini" };
    }

    console.error("Insert lamaran gagal:", insertError.code);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  const lamaranId = (insertResult.data as { id?: number } | null)?.id;
  if (lamaranId) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from("riwayat_status_lamaran").insert({
      lamaran_id: lamaranId,
      status_dari: null,
      status_ke: "baru",
    });

    try {
      await sebarkanNotifikasiLamaranBaru({
        lamaranId,
        lowonganId: lowongan.id,
        judulLowongan: lowongan.judul,
      });
    } catch {
      console.error("Pengiriman notifikasi lamaran baru gagal");
    }
  }

  try {
    await kirimEmailKonfirmasiLamaran({
      email,
      nama,
      judulLowongan: lowongan.judul,
      kodeLacak,
    });
  } catch {
    console.error("Pengiriman email konfirmasi gagal");
  }

  return {
    berhasil: true,
    data: { kodeLacak },
    pesan:
      "Lamaran terkirim. Simpan kode pelacakan Anda untuk memantau proses rekrutmen.",
  };
}

// =====================================================
// Server Action: Lacak Status Lamaran & Upload Ulang Tes Online
// =====================================================

export interface DataLacakLamaran {
  kodeLacak: string;
  nama: string;
  judulLowongan: string;
  unitLowongan: string | null;
  status: string;
  statusSebelumDitolak: string | null;
  modeTesTertulis: ModeTesTertulis | null;
  subStatusTes: SubStatusTes | null;
  instruksiTes: string | null;
  namaHasilTes: string | null;
  hasilTesDiunggahDi: string | null;
  dilamarDi: string;
  diperbaruiDi: string;
  riwayat: Array<{
    statusKe: string;
    catatan: string | null;
    diubahDi: string;
  }>;
}

export async function lacakStatusLamaran(
  kodeInput: string,
  emailInput: string
): Promise<HasilOperasi<DataLacakLamaran>> {
  const kode = kodeInput.trim().toUpperCase();
  const email = emailInput.trim().toLowerCase();

  if (!kode || kode.length < 6 || !email || !email.includes("@")) {
    return {
      berhasil: false,
      galat:
        "Masukkan kode pelacakan dan alamat email yang digunakan saat melamar.",
    };
  }

  const supabase = createClientAdmin();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res = await (supabase as any)
    .from("lamaran")
    .select(
      `
      id, kode_lacak, nama, status, status_sebelum_ditolak,
      mode_tes_tertulis, sub_status_tes, instruksi_tes,
      nama_hasil_tes, hasil_tes_diunggah_di,
      dilamar_di, diperbarui_di,
      lowongan:lowongan_id(judul, unit)
    `
    )
    .eq("kode_lacak", kode)
    .eq("email", email)
    .maybeSingle();

  if (res.error && res.error.code === "42703") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    res = await (supabase as any)
      .from("lamaran")
      .select(
        `
        id, kode_lacak, nama, status, dilamar_di, diperbarui_di,
        lowongan:lowongan_id(judul, unit)
      `
      )
      .eq("kode_lacak", kode)
      .eq("email", email)
      .maybeSingle();
  }

  const data = res.data;
  if (res.error || !data) {
    return {
      berhasil: false,
      galat:
        "Lamaran tidak ditemukan. Pastikan kode pelacakan dan email sudah sesuai.",
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: riwayatData } = await (supabase as any)
    .from("riwayat_status_lamaran")
    .select("status_ke, catatan, diubah_di")
    .eq("lamaran_id", data.id)
    .order("diubah_di", { ascending: true });

  const lowongan = Array.isArray(data.lowongan)
    ? data.lowongan[0]
    : data.lowongan;

  const riwayat =
    Array.isArray(riwayatData) && riwayatData.length > 0
      ? riwayatData.map(
          (r: { status_ke: string; catatan: string | null; diubah_di: string }) => ({
            statusKe: r.status_ke,
            catatan: r.catatan,
            diubahDi: r.diubah_di,
          })
        )
      : [
          {
            statusKe: data.status,
            catatan: null,
            diubahDi: data.dilamar_di,
          },
        ];

  return {
    berhasil: true,
    data: {
      kodeLacak: data.kode_lacak,
      nama: data.nama,
      judulLowongan: lowongan?.judul ?? "Posisi",
      unitLowongan: lowongan?.unit ?? null,
      status: data.status,
      statusSebelumDitolak: data.status_sebelum_ditolak ?? null,
      modeTesTertulis: (data.mode_tes_tertulis as ModeTesTertulis | null) ?? null,
      subStatusTes: (data.sub_status_tes as SubStatusTes | null) ?? null,
      instruksiTes: data.instruksi_tes ?? null,
      namaHasilTes: data.nama_hasil_tes ?? null,
      hasilTesDiunggahDi: data.hasil_tes_diunggah_di ?? null,
      dilamarDi: data.dilamar_di,
      diperbaruiDi: data.diperbarui_di ?? data.dilamar_di,
      riwayat,
    },
  };
}

/**
 * Unggah (atau unggah ulang) berkas hasil Tes Tertulis Online oleh kandidat
 * dari halaman publik `/karir/lacak` setelah terverifikasi Kode Lacak + Email.
 */
export async function unggahHasilTesOnline(
  kodeInput: string,
  emailInput: string,
  formData: FormData
): Promise<HasilOperasi<{ namaFile: string; diunggahDi: string }>> {
  const kode = kodeInput.trim().toUpperCase();
  const email = emailInput.trim().toLowerCase();

  if (!kode || !email) {
    return { berhasil: false, galat: "Kode pelacakan dan email wajib diisi." };
  }

  const file = formData.get("hasilTes");
  if (!adalahBerkas(file) || file.size === 0) {
    return { berhasil: false, galat: "Pilih berkas hasil tes terlebih dahulu." };
  }

  if (file.size > MAKS_UKURAN_HASIL_TES) {
    return { berhasil: false, galat: "Ukuran berkas hasil tes maksimal 8MB." };
  }

  const mime = (file.type || "").toLowerCase();
  if (!(MIME_DOKUMEN_TAMBAHAN_DIIZINKAN as readonly string[]).includes(mime)) {
    return {
      berhasil: false,
      galat: "Format berkas harus PDF, DOCX, JPG, PNG, atau WebP.",
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!validasiMagicBytesDokumen(buffer, mime)) {
    return {
      berhasil: false,
      galat: "Isi berkas tidak sesuai dengan format yang dipilih.",
    };
  }

  const admin = createClientAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lamaran, error } = await (admin as any)
    .from("lamaran")
    .select(
      "id, lowongan_id, nama, status, mode_tes_tertulis, sub_status_tes, path_hasil_tes"
    )
    .eq("kode_lacak", kode)
    .eq("email", email)
    .maybeSingle();

  if (error || !lamaran) {
    return { berhasil: false, galat: "Lamaran tidak ditemukan." };
  }

  if (
    lamaran.status !== "tes_tertulis" ||
    lamaran.mode_tes_tertulis !== "online"
  ) {
    return {
      berhasil: false,
      galat: "Pengunggahan hasil tes tertulis online tidak sedang dibuka untuk lamaran Anda.",
    };
  }

  if (lamaran.sub_status_tes === "lolos_wawancara") {
    return {
      berhasil: false,
      galat: "Tes tertulis Anda sudah dinyatakan lolos dan dikunci.",
    };
  }

  const ext = EKSTENSI_PER_MIME[mime] ?? "pdf";
  const pathBaru = `${lamaran.lowongan_id}/hasil-tes-${lamaran.id}-${randomUUID()}.${ext}`;
  const ok = await uploadBerkasStorage(admin, pathBaru, buffer, mime);
  if (!ok) {
    return { berhasil: false, galat: "Gagal mengunggah berkas hasil tes." };
  }

  const sekarang = new Date().toISOString();
  const namaFile = (file.name || `hasil-tes.${ext}`).slice(0, 150);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: updErr } = await (admin as any)
    .from("lamaran")
    .update({
      path_hasil_tes: pathBaru,
      nama_hasil_tes: namaFile,
      hasil_tes_diunggah_di: sekarang,
      sub_status_tes: "sedang_direview",
      diperbarui_di: sekarang,
    })
    .eq("id", lamaran.id);

  if (updErr) {
    await hapusBanyakBerkasStorage(admin, [pathBaru]);
    return { berhasil: false, galat: "Gagal menyimpan data hasil tes." };
  }

  // Hapus berkas tes lama bila kandidat melakukan upload ulang
  if (lamaran.path_hasil_tes && lamaran.path_hasil_tes !== pathBaru) {
    await hapusBanyakBerkasStorage(admin, [lamaran.path_hasil_tes]);
  }

  // Kirim notifikasi in-app ke tim HCM / Super Admin bahwa hasil tes sudah diunggah
  try {
    const { data: penerimaRows } = await admin
      .from("profil")
      .select("id")
      .in("peran", ["super_admin", "hcm"]);

    if (penerimaRows && penerimaRows.length > 0) {
      const dedupeKey = `lamaran:tes:${lamaran.id}:${Date.now()}`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (admin as any).from("notifikasi").upsert(
        penerimaRows.map((p) => ({
          penerima_id: p.id,
          dedupe_key: dedupeKey,
          tipe: "status_lamaran",
          judul: "Hasil Tes Tertulis Diunggah",
          pesan: `${lamaran.nama} mengunggah berkas hasil Tes Tertulis Online (${namaFile}).`,
          tautan: `/rekrutmen/pelamar/${lamaran.id}`,
          metadata_json: { lamaran_id: lamaran.id },
        })),
        { onConflict: "penerima_id,dedupe_key", ignoreDuplicates: true }
      );
    }
  } catch {
    // Non-blocking
  }

  return {
    berhasil: true,
    data: { namaFile, diunggahDi: sekarang },
    pesan: "Berkas hasil tes berhasil diunggah. Status kini: Tes sedang direview.",
  };
}
