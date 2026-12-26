/**
 * Mesin Ekstraksi CV PDF (`unpdf`) & Pencocokan ATS/Non-ATS terhadap Persyaratan Lowongan.
 * - 100% gratis, berjalan langsung di Node.js / Vercel Serverless tanpa biaya API eksternal.
 * - CV berbasis teks (ATS) diekstrak cepat via `unpdf`.
 * - CV gambar / hasil scan (< 50 karakter) otomatis ditandai `scan_non_ats` agar HR dapat
 *   menjalankan OCR `tesseract.js` langsung di browser tanpa timeout server.
 */

const STOPWORDS = new Set([
  // Bahasa Indonesia
  "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "atau", "adalah",
  "sebagai", "dalam", "ini", "itu", "oleh", "akan", "dapat", "bisa", "juga", "serta",
  "tersebut", "telah", "sudah", "belum", "harus", "wajib", "minimal", "maksimal",
  "memiliki", "mampu", "pengalaman", "kerja", "bekerja", "posisi", "bidang", "tahun",
  "baik", "secara", "antar", "lain", "lainnya", "seperti", "hingga", "sampai", "atas",
  "kami", "anda", "saya", "kita", "mereka", "para", "tim", "perusahaan", "yayasan",
  "pendidikan", "terakhir", "lulusan", "jurusan", "diutamakan", "nilai", "tambah",
  "tugas", "tanggung", "jawab", "persyaratan", "kualifikasi", "deskripsi", "pekerjaan",
  // English
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "will",
  "have", "has", "had", "can", "able", "using", "used", "work", "working", "experience",
  "years", "year", "strong", "good", "excellent", "skills", "skill", "knowledge",
  "ability", "team", "role", "position", "job", "required", "requirements", "preferred",
  "must", "should", "plus", "minimum", "least", "including", "such", "other", "etc",
  "into", "about", "over", "under", "through", "between", "your", "our", "their",
]);

export type StatusEkstrakCv = "belum" | "teks" | "scan_non_ats" | "ocr" | "gagal";

export interface HasilEkstrakCv {
  teks: string;
  status: StatusEkstrakCv;
}

export interface HasilKecocokanCv {
  skor: number; // 0..100
  kataKunciCocok: string[];
  totalKataKunciSyarat: number;
}

/**
 * Ekstrak teks mentah dari objek JSON Tiptap atau string biasa.
 */
export function ekstrakTeksDariKonten(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return ekstrakTeksDariKonten(JSON.parse(trimmed));
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (Array.isArray(raw)) {
    return raw.map((item) => ekstrakTeksDariKonten(item)).filter(Boolean).join(" ");
  }
  if (typeof raw === "object") {
    const obj = raw as { text?: unknown; content?: unknown };
    const bagian: string[] = [];
    if (typeof obj.text === "string") bagian.push(obj.text);
    if (obj.content) bagian.push(ekstrakTeksDariKonten(obj.content));
    return bagian.join(" ").replace(/\s+/g, " ").trim();
  }
  return "";
}

/**
 * Tokenisasi teks (mendukung istilah teknis seperti C++, C#, Node.js, UI/UX, S1, K3).
 */
export function tokenisasiTeks(teks: string): string[] {
  const bersih = teks
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#./-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!bersih) return [];

  const tokens: string[] = [];
  for (const mentah of bersih.split(" ")) {
    const token = mentah.replace(/^[-./]+|[-./]+$/g, "");
    if (token.length < 2) continue;
    if (/^\d+$/.test(token)) continue;
    if (STOPWORDS.has(token)) continue;
    tokens.push(token);
  }
  return tokens;
}

function bangunPetaFrekuensi(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of tokens) {
    map.set(t, (map.get(t) ?? 0) + 1);
  }
  return map;
}

/**
 * Hitung kecocokan teks CV (+ cover letter opsional) terhadap judul, deskripsi, dan persyaratan lowongan.
 * Menggabungkan:
 * - 60% Cakupan Kata Kunci Persyaratan & Judul (BM25-weighted hit ratio)
 * - 40% Cosine Similarity (TF vektor gabungan CV vs Lowongan)
 */
export function hitungKecocokanCv(input: {
  teksCv: string;
  coverLetterTeks?: string | null;
  judulLowongan: string;
  deskripsi?: unknown;
  persyaratan?: unknown;
}): HasilKecocokanCv {
  const teksKandidat = [input.teksCv, input.coverLetterTeks ?? ""]
    .join(" ")
    .trim();
  const tokensKandidat = tokenisasiTeks(teksKandidat);

  if (tokensKandidat.length < 5) {
    return { skor: 0, kataKunciCocok: [], totalKataKunciSyarat: 0 };
  }

  const teksJudul = ekstrakTeksDariKonten(input.judulLowongan);
  const teksPersyaratan = ekstrakTeksDariKonten(input.persyaratan);
  const teksDeskripsi = ekstrakTeksDariKonten(input.deskripsi);

  const tokensJudul = tokenisasiTeks(teksJudul);
  const tokensSyarat = tokenisasiTeks(teksPersyaratan);
  const tokensDeskripsi = tokenisasiTeks(teksDeskripsi);

  // Vektor target berbobot: Judul (3x), Persyaratan (2.5x), Deskripsi (1x)
  const bobotTarget = new Map<string, number>();
  const tambahBobot = (tokens: string[], bobot: number) => {
    for (const t of tokens) {
      bobotTarget.set(t, (bobotTarget.get(t) ?? 0) + bobot);
    }
  };
  tambahBobot(tokensJudul, 3);
  tambahBobot(tokensSyarat, 2.5);
  tambahBobot(tokensDeskripsi, 1);

  if (bobotTarget.size === 0) {
    return { skor: 0, kataKunciCocok: [], totalKataKunciSyarat: 0 };
  }

  const freqKandidat = bangunPetaFrekuensi(tokensKandidat);

  // Kata kunci inti dari judul + persyaratan (unik, terurut berdasarkan bobot)
  const kunciSyaratSet = new Set<string>([...tokensJudul, ...tokensSyarat]);
  const daftarSyarat = Array.from(
    kunciSyaratSet.size > 0 ? kunciSyaratSet : bobotTarget.keys()
  );

  // 1. BM25-saturated coverage score pada kata kunci syarat
  const k1 = 1.2;
  let totalBobotSyarat = 0;
  let bobotTerpenuhi = 0;
  const cocokDenganBobot: Array<{ kata: string; skor: number }> = [];

  for (const kata of daftarSyarat) {
    const w = bobotTarget.get(kata) ?? 1;
    totalBobotSyarat += w;
    const tf = freqKandidat.get(kata) ?? 0;
    if (tf > 0) {
      // Saturasi BM25 agar pengulangan kata 10x tidak memanipulasi skor
      const tfSat = (tf * (k1 + 1)) / (tf + k1);
      const faktor = Math.min(1, tfSat / 1.25);
      bobotTerpenuhi += w * faktor;
      cocokDenganBobot.push({ kata, skor: w * tfSat });
    }
  }

  const skorCakupan =
    totalBobotSyarat > 0 ? bobotTerpenuhi / totalBobotSyarat : 0;

  // 2. Cosine Similarity pada seluruh term lowongan vs CV
  let dot = 0;
  let normTarget = 0;
  let normKandidat = 0;

  for (const [kata, wTarget] of bobotTarget.entries()) {
    normTarget += wTarget * wTarget;
    const tfK = freqKandidat.get(kata) ?? 0;
    if (tfK > 0) {
      const wK = 1 + Math.log(tfK);
      dot += wTarget * wK;
    }
  }
  for (const tfK of freqKandidat.values()) {
    const wK = 1 + Math.log(tfK);
    normKandidat += wK * wK;
  }

  const skorCosine =
    normTarget > 0 && normKandidat > 0
      ? dot / (Math.sqrt(normTarget) * Math.sqrt(normKandidat))
      : 0;

  // Gabungan (skala 0..100, sedikit dikalibrasi agar kecocokan kuat mencapai 75-95%)
  const skorMentah = skorCakupan * 0.65 + Math.min(1, skorCosine * 1.45) * 0.35;
  const skor = Math.max(
    0,
    Math.min(100, Math.round(skorMentah * 1000) / 10)
  );

  const kataKunciCocok = cocokDenganBobot
    .sort((a, b) => b.skor - a.skor)
    .slice(0, 10)
    .map((x) => x.kata);

  return {
    skor,
    kataKunciCocok,
    totalKataKunciSyarat: daftarSyarat.length,
  };
}

/**
 * Ekstrak teks dari file PDF CV di server memakai `unpdf` (serverless-safe).
 */
export async function ekstrakTeksPdfServer(
  buffer: Buffer
): Promise<HasilEkstrakCv> {
  try {
    const { extractText } = await import("unpdf");
    const hasil = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    const teks = (typeof hasil.text === "string" ? hasil.text : "")
      .replace(/\s+/g, " ")
      .trim();

    if (teks.length < 50) {
      return { teks, status: "scan_non_ats" };
    }

    return { teks: teks.slice(0, 40000), status: "teks" };
  } catch (err) {
    console.warn("Ekstraksi teks PDF via unpdf gagal:", err);
    return { teks: "", status: "gagal" };
  }
}
