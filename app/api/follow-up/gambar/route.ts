import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { createClientAdmin } from "@/lib/supabase/admin";
import { ambilUserIdTerverifikasi } from "@/lib/supabase/server";

export const runtime = "nodejs";

const BUCKET_GAMBAR = "gambar-todo";
const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10MB input mentah sebelum kompresi server
const MAX_STORED_BYTES = 5 * 1024 * 1024; // 5MB batas akhir di Supabase Storage
const MAX_DIMENSION_PX = 1600;
const WEBP_QUALITY_UTAMA = 82;
const WEBP_QUALITY_CADANGAN = 68;

const MIME_INPUT_DIIZINKAN = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/bmp",
  "image/tiff",
]);

const MIME_STORAGE_EKSTENSI: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

interface HasilKompresi {
  buffer: Buffer;
  contentType: string;
  ext: string;
}

/**
 * Cek apakah alamat IP termasuk rentang privat, loopback, link-local, atau tidak publik (anti-SSRF).
 */
function apakahIpPrivat(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return (
    lower === "::1" ||
    lower === "::" ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80") ||
    lower.startsWith("::ffff:127.") ||
    lower.startsWith("::ffff:10.") ||
    lower.startsWith("::ffff:192.168.") ||
    lower.startsWith("::ffff:169.254.")
  );
}

/**
 * Validasi URL eksternal & DNS agar tidak mengarah ke jaringan lokal/privat (anti-SSRF).
 */
async function validasiUrlEksternal(urlMentah: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(urlMentah);
  } catch {
    throw new Error("Tautan gambar tidak valid.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Hanya tautan HTTP/HTTPS yang didukung.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Tautan tujuan tidak diizinkan.");
  }

  if (net.isIP(host)) {
    if (apakahIpPrivat(host)) {
      throw new Error("Tautan tujuan tidak diizinkan.");
    }
  } else {
    const resolved = await dns.lookup(host, { all: true }).catch(() => []);
    if (
      resolved.length === 0 ||
      resolved.some((r) => apakahIpPrivat(r.address))
    ) {
      throw new Error("Tautan tujuan tidak dapat dijangkau atau tidak diizinkan.");
    }
  }

  return parsed;
}

/**
 * Unduh gambar dari URL eksternal publik (mis. paste HTML Google Images) dengan proteksi SSRF
 * termasuk validasi ulang pada setiap hop redirect.
 */
async function unduhGambarEksternal(
  urlMentah: string
): Promise<{ buffer: Buffer; mime: string }> {
  let currentUrl = await validasiUrlEksternal(urlMentah);
  let res: Response | null = null;

  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; ReformYHC/1.0)",
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) {
        throw new Error("Redirect gambar tidak valid.");
      }
      currentUrl = await validasiUrlEksternal(new URL(loc, currentUrl).toString());
      continue;
    }
    break;
  }

  if (!res || !res.ok) {
    throw new Error("Gagal mengunduh gambar dari sumber eksternal.");
  }

  const contentLength = Number(res.headers.get("content-length") ?? "0");
  if (contentLength > MAX_INPUT_BYTES) {
    throw new Error("Ukuran gambar eksternal melebihi batas 10MB.");
  }

  const arr = await res.arrayBuffer();
  if (arr.byteLength === 0 || arr.byteLength > MAX_INPUT_BYTES) {
    throw new Error("Ukuran gambar tidak valid (maksimal 10MB).");
  }

  const mimeHeader = (res.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  return { buffer: Buffer.from(arr), mime: mimeHeader };
}

/**
 * Kompres & optimalkan gambar di sisi server menggunakan `sharp`:
 * - Auto-rotate berdasarkan orientasi EXIF & bersihkan metadata EXIF
 * - Perkecil dimensi maksimal 1600px (tanpa memperbesar gambar kecil)
 * - Konversi ke WebP kualitas 82 (turun ke 68 jika masih > 5MB)
 * - GIF animasi <= 5MB dipertahankan agar animasi tetap jalan
 * - Jika gambar asli sudah JPG/PNG/WebP <= 1600px dan ukurannya lebih kecil dari hasil WebP, pakai aslinya
 */
async function kompresGambarServer(
  bufferAsli: Buffer,
  mimeAsli: string
): Promise<HasilKompresi> {
  const mimeNormal = mimeAsli === "image/jpg" ? "image/jpeg" : mimeAsli;

  // Pertahankan GIF animasi selama masih dalam batas bucket
  if (mimeNormal === "image/gif" && bufferAsli.length <= MAX_STORED_BYTES) {
    return {
      buffer: bufferAsli,
      contentType: "image/gif",
      ext: "gif",
    };
  }

  const pipeline = sharp(bufferAsli, { failOn: "none" });
  const meta = await pipeline.metadata();

  if (!meta.width || !meta.height) {
    throw new Error("File tidak dapat dikenali sebagai gambar yang valid.");
  }

  const perluResize =
    meta.width > MAX_DIMENSION_PX || meta.height > MAX_DIMENSION_PX;

  let hasilWebp = await sharp(bufferAsli, { failOn: "none" })
    .rotate()
    .resize({
      width: MAX_DIMENSION_PX,
      height: MAX_DIMENSION_PX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY_UTAMA, effort: 4 })
    .toBuffer();

  // Jika masih di atas 5MB (kasus gambar sangat padat detail), coba kualitas lebih hemat
  if (hasilWebp.length > MAX_STORED_BYTES) {
    hasilWebp = await sharp(bufferAsli, { failOn: "none" })
      .rotate()
      .resize({
        width: MAX_DIMENSION_PX,
        height: MAX_DIMENSION_PX,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY_CADANGAN, effort: 4 })
      .toBuffer();
  }

  // Jika format asli aman untuk storage, tidak perlu resize/rotasi EXIF, dan ukurannya sudah lebih kecil,
  // simpan file aslinya agar gambar kecil tidak membesar.
  const extAsli = MIME_STORAGE_EKSTENSI[mimeNormal];
  const tanpaRotasiExif = !meta.orientation || meta.orientation === 1;
  if (
    extAsli &&
    !perluResize &&
    tanpaRotasiExif &&
    bufferAsli.length <= MAX_STORED_BYTES &&
    hasilWebp.length >= bufferAsli.length
  ) {
    return {
      buffer: bufferAsli,
      contentType: mimeNormal,
      ext: extAsli,
    };
  }

  return {
    buffer: hasilWebp,
    contentType: "image/webp",
    ext: "webp",
  };
}

/**
 * Unggah gambar dari editor To-Do List (paste clipboard, drag-drop, tombol upload, crop, atau replace)
 * dengan kompresi otomatis di sisi server sebelum disimpan ke Supabase Storage bucket `gambar-todo`.
 */
export async function POST(request: NextRequest) {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return NextResponse.json(
      { galat: "Sesi login diperlukan untuk mengunggah gambar." },
      { status: 401 }
    );
  }

  let bufferAsli: Buffer;
  let mimeAsli = "";
  const contentTypeReq = (request.headers.get("content-type") ?? "").toLowerCase();

  if (contentTypeReq.includes("application/json")) {
    let body: { imageUrl?: unknown };
    try {
      body = (await request.json()) as { imageUrl?: unknown };
    } catch {
      return NextResponse.json(
        { galat: "Permintaan JSON tidak valid." },
        { status: 400 }
      );
    }

    const imageUrl =
      typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    if (!imageUrl) {
      return NextResponse.json(
        { galat: "Tautan gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    try {
      const unduhan = await unduhGambarEksternal(imageUrl);
      bufferAsli = unduhan.buffer;
      mimeAsli = unduhan.mime;
    } catch (err) {
      return NextResponse.json(
        {
          galat:
            err instanceof Error
              ? err.message
              : "Gagal mengambil gambar dari tautan tersebut.",
        },
        { status: 400 }
      );
    }
  } else {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { galat: "Permintaan unggah tidak valid." },
        { status: 400 }
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { galat: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.type && !MIME_INPUT_DIIZINKAN.has(file.type.toLowerCase())) {
      return NextResponse.json(
        {
          galat:
            "Format gambar tidak didukung. Gunakan JPG, PNG, WebP, GIF, atau AVIF.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_INPUT_BYTES) {
      return NextResponse.json(
        { galat: "Ukuran file gambar maksimal 10MB." },
        { status: 400 }
      );
    }

    bufferAsli = Buffer.from(await file.arrayBuffer());
    mimeAsli = (file.type || "").toLowerCase();
  }

  let hasilKompresi: HasilKompresi;
  try {
    hasilKompresi = await kompresGambarServer(bufferAsli, mimeAsli);
  } catch (err) {
    console.error("Gagal mengompres gambar di server:", err);
    return NextResponse.json(
      {
        galat:
          err instanceof Error
            ? err.message
            : "File gambar rusak atau format tidak didukung.",
      },
      { status: 400 }
    );
  }

  if (hasilKompresi.buffer.length > MAX_STORED_BYTES) {
    return NextResponse.json(
      { galat: "Ukuran gambar setelah kompresi masih melebihi batas 5MB." },
      { status: 400 }
    );
  }

  const admin = createClientAdmin();
  const namaFile = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${hasilKompresi.ext}`;
  const path = `${userId}/${namaFile}`;

  let { error } = await admin.storage
    .from(BUCKET_GAMBAR)
    .upload(path, hasilKompresi.buffer, {
      contentType: hasilKompresi.contentType,
      cacheControl: "31536000",
      upsert: false,
    });

  // Jika bucket belum dibuat (migrasi belum di-push), coba buat bucket otomatis sekali
  if (
    error &&
    (error.message.toLowerCase().includes("bucket") ||
      error.message.toLowerCase().includes("not found"))
  ) {
    await admin.storage.createBucket(BUCKET_GAMBAR, {
      public: true,
      fileSizeLimit: MAX_STORED_BYTES,
      allowedMimeTypes: Object.keys(MIME_STORAGE_EKSTENSI),
    });

    const retry = await admin.storage
      .from(BUCKET_GAMBAR)
      .upload(path, hasilKompresi.buffer, {
        contentType: hasilKompresi.contentType,
        cacheControl: "31536000",
        upsert: false,
      });
    error = retry.error;
  }

  if (error) {
    console.error("Gagal mengunggah gambar todo:", error.message);
    return NextResponse.json(
      { galat: `Gagal mengunggah gambar: ${error.message}` },
      { status: 500 }
    );
  }

  const { data: publik } = admin.storage.from(BUCKET_GAMBAR).getPublicUrl(path);

  return NextResponse.json({
    url: publik.publicUrl,
    path,
    ukuranAsli: bufferAsli.length,
    ukuranAkhir: hasilKompresi.buffer.length,
    format: hasilKompresi.contentType,
  });
}
