/**
 * Server Action untuk lamaran kerja publik.
 */

"use server";

import { headers } from "next/headers";
import { createHash, randomBytes, randomUUID } from "crypto";
import { createClientAdmin, type KlienAdmin } from "@/lib/supabase/admin";
import { skemaLamaranInput } from "@/lib/schemas/lamaran";
import { kirimEmailKonfirmasiLamaran } from "@/lib/email/notifikasi-lamaran";
import { sebarkanNotifikasiLamaranBaru } from "@/lib/notifikasi/lamaran";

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
const MAKS_UKURAN_CV = 4 * 1024 * 1024; // 4 MB
const MAKS_LAMARAN_PER_JAM = 5;

type KlienDb = KlienAdmin;

// =====================================================
// Helpers
// =====================================================

/**
 * Ambil IP pengunjung dari header request (bukan dari argumen klien).
 */
async function ambilIP(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return h.get("x-real-ip") ?? "tidak-diketahui";
}

/**
 * Hash IP dengan salt (IP asli tidak pernah disimpan atau dicatat).
 */
function hashIP(ip: string, salt: string): string {
  return createHash("sha256").update(ip + salt).digest("hex");
}

/**
 * Tanggal hari ini (YYYY-MM-DD) di zona waktu Asia/Makassar.
 */
function tanggalHariIniWITA(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
  }).format(new Date());
}

/**
 * Verifikasi token Turnstile ke Cloudflare (fail closed).
 * Untuk pengujian lokal, gunakan site key dan secret key UJI dari
 * Cloudflare lewat env, bukan lewat bypass di kode.
 */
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

/**
 * Cek rate limit: maksimal 5 lamaran per ip_hash per jam.
 * Jika query gagal, ditolak (fail closed).
 */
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

/**
 * Pastikan nilai FormData adalah berkas. Memakai duck-typing, bukan
 * `instanceof File`, karena kelas File bisa berbeda antar runtime.
 */
function adalahBerkas(
  v: unknown
): v is { size: number; arrayBuffer: () => Promise<ArrayBuffer> } {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as { arrayBuffer?: unknown }).arrayBuffer === "function" &&
    typeof (v as { size?: unknown }).size === "number"
  );
}

/**
 * Cek magic bytes PDF ("%PDF-").
 */
function adalahPDF(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).equals(Buffer.from("%PDF-"));
}

/**
 * Upload CV ke bucket privat dengan nama acak.
 */
async function uploadCV(
  supabase: KlienDb,
  buffer: Buffer,
  lowonganId: number
): Promise<string | null> {
  const path = `${lowonganId}/${randomUUID()}.pdf`;

  const { error } = await supabase.storage
    .from("cv-pelamar")
    .upload(path, buffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (error) {
    console.error("Upload CV gagal:", error.message);
    return null;
  }

  return path;
}

/**
 * Hapus CV yatim (jika insert gagal).
 */
async function hapusCV(supabase: KlienDb, path: string): Promise<void> {
  const { error } = await supabase.storage.from("cv-pelamar").remove([path]);
  if (error) {
    console.error("Hapus CV yatim gagal:", error.message);
  }
}

// =====================================================
// Server Action
// =====================================================

/**
 * Submit lamaran kerja.
 * Dipanggil dari klien dengan (lowonganId, formData) saja.
 */
export async function applyToJob(
  lowonganId: number,
  formData: FormData
): Promise<HasilOperasi> {
  // 1. Honeypot: bila terisi, sukses palsu tanpa menyimpan apa pun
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

  // 3. Validasi zod
  const validasi = skemaLamaranInput.safeParse({
    nama: formData.get("nama"),
    email: formData.get("email"),
    telepon: formData.get("telepon"),
    persetujuan: formData.get("persetujuan") === "on" ? true : undefined,
    turnstileToken: tokenTurnstile,
    cv: formData.get("cv"),
    // Skema memakai nama field "honeypot". Nilainya pasti "" di titik ini,
    // karena honeypot yang terisi sudah ditangani di langkah 1.
    honeypot: "",
  });

  if (!validasi.success) {
    // Hanya nama field dan jenis galat, tanpa nilai (tidak ada data pribadi)
    console.error(
      "Validasi lamaran gagal:",
      validasi.error.issues.map((i) => `${i.path.join(".") || "(root)"}:${i.code}`)
    );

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

  const supabase = createClientAdmin();

  // 4. Lowongan masih valid saat submit (terbit, tidak terhapus, belum
  //    kedaluwarsa menurut tanggal WITA)
  const hariIni = tanggalHariIniWITA();
  const { data: lowongan } = await supabase
    .from("lowongan")
    .select("id, judul")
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

  // 6. Validasi CV di server: ukuran dan magic bytes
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

  const buffer = Buffer.from(await cv.arrayBuffer());
  if (!adalahPDF(buffer)) {
    return {
      berhasil: false,
      galat: "Data tidak valid",
      detail: { cv: "File harus berformat PDF" },
    };
  }

  const cvPath = await uploadCV(supabase, buffer, lowongan.id);
  if (!cvPath) {
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // 7. Simpan lamaran beserta status awal 'baru' & kode_lacak unik
  const kodeLacak = buatKodeLacak();
  let insertResult = await (supabase as any)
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

  const insertError = insertResult.error;

  if (insertError) {
    // Jangan tinggalkan CV yatim
    await hapusCV(supabase, cvPath);

    // Pelanggaran UNIQUE (lowongan_id, email)
    if (insertError.code === "23505") {
      return { berhasil: false, galat: "Anda sudah melamar posisi ini" };
    }

    console.error("Insert lamaran gagal:", insertError.code);
    return { berhasil: false, galat: GALAT_GENERIK };
  }

  // Catat riwayat awal status 'baru' (best-effort)
  const lamaranId = (insertResult.data as { id?: number } | null)?.id;
  if (lamaranId) {
    await (supabase as any).from("riwayat_status_lamaran").insert({
      lamaran_id: lamaranId,
      status_dari: null,
      status_ke: "baru",
    });

    // Sebarkan notifikasi real-time in-app + Web Push minimal non-PII ke tim HCM/Super Admin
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

  // 8. Email konfirmasi: kegagalan tidak boleh menggagalkan lamaran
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
    pesan: "Lamaran terkirim. Simpan kode pelacakan Anda untuk memantau proses rekrutmen.",
  };
}

export interface DataLacakLamaran {
  kodeLacak: string;
  nama: string;
  judulLowongan: string;
  unitLowongan: string | null;
  status: string;
  dilamarDi: string;
  diperbaruiDi: string;
  riwayat: Array<{
    statusKe: string;
    catatan: string | null;
    diubahDi: string;
  }>;
}

/**
 * Lacak status lamaran publik memakai kombinasi Kode Lacak + Email.
 * Tidak memerlukan login dan tidak pernah membocorkan data kandidat lain.
 */
export async function lacakStatusLamaran(
  kodeInput: string,
  emailInput: string
): Promise<HasilOperasi<DataLacakLamaran>> {
  const kode = kodeInput.trim().toUpperCase();
  const email = emailInput.trim().toLowerCase();

  if (!kode || kode.length < 6 || !email || !email.includes("@")) {
    return {
      berhasil: false,
      galat: "Masukkan kode pelacakan dan alamat email yang digunakan saat melamar.",
    };
  }

  const supabase = createClientAdmin();

  const { data, error } = await (supabase as any)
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

  if (error || !data) {
    return {
      berhasil: false,
      galat: "Lamaran tidak ditemukan. Pastikan kode pelacakan dan email sudah sesuai.",
    };
  }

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
      ? riwayatData.map((r: { status_ke: string; catatan: string | null; diubah_di: string }) => ({
          statusKe: r.status_ke,
          catatan: r.catatan,
          diubahDi: r.diubah_di,
        }))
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
      dilamarDi: data.dilamar_di,
      diperbaruiDi: data.diperbarui_di ?? data.dilamar_di,
      riwayat,
    },
  };
}