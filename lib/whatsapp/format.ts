/**
 * Utilitas WhatsApp HRMS:
 * - Normalisasi nomor telepon Indonesia -> format internasional 628xxx (E.164 tanpa +)
 * - Substitusi merge tags ({nama}, {nama_depan}, {posisi}, {unit}, {tanggal}, {jam}, {lokasi})
 * - Pembuat URL wa.me yang aman
 */

export type KategoriTemplateWa =
  | "wawancara"
  | "screening"
  | "penawaran"
  | "penolakan"
  | "umum";

export interface TemplateWhatsapp {
  id: string;
  nama: string;
  kategori: KategoriTemplateWa;
  isi: string;
  bawaan?: boolean;
}

export interface VariabelPesanWa {
  nama: string;
  posisi: string;
  unit?: string | null;
  tanggal?: string;
  jam?: string;
  lokasi?: string;
}

export const LABEL_KATEGORI_WA: Record<KategoriTemplateWa, string> = {
  wawancara: "Wawancara",
  screening: "Screening",
  penawaran: "Offering",
  penolakan: "Hasil Seleksi",
  umum: "Umum",
};

export const DAFTAR_MERGE_TAG = [
  { tag: "{nama}", keterangan: "Nama lengkap kandidat" },
  { tag: "{nama_depan}", keterangan: "Nama panggilan/depan" },
  { tag: "{posisi}", keterangan: "Judul lowongan" },
  { tag: "{unit}", keterangan: "Unit kerja lowongan" },
  { tag: "{tanggal}", keterangan: "Tanggal jadwal" },
  { tag: "{jam}", keterangan: "Waktu/jam jadwal" },
  { tag: "{lokasi}", keterangan: "Tautan Zoom atau lokasi kantor" },
] as const;

export const TEMPLATE_WA_BAWAAN: TemplateWhatsapp[] = [
  {
    id: "bawaan-zoom",
    nama: "Undangan Wawancara Online (Zoom / Meet)",
    kategori: "wawancara",
    bawaan: true,
    isi: `Halo {nama},

Terima kasih telah melamar posisi *{posisi}* di Yayasan Hasnur Centre.

Kami mengundang Anda untuk mengikuti tahap *Wawancara Online* pada:
📅 Hari/Tanggal: {tanggal}
⏰ Waktu: {jam} WITA
🔗 Tautan Meeting: {lokasi}

Mohon konfirmasi kehadiran Anda dengan membalas pesan ini. Terima kasih.

Salam hangat,
Tim Human Capital — Yayasan Hasnur Centre`,
  },
  {
    id: "bawaan-onsite",
    nama: "Undangan Wawancara Tatap Muka",
    kategori: "wawancara",
    bawaan: true,
    isi: `Halo {nama},

Selamat! Lamaran Anda untuk posisi *{posisi}* di Yayasan Hasnur Centre melaju ke tahap *Wawancara Tatap Muka*.

📅 Hari/Tanggal: {tanggal}
⏰ Waktu: {jam} WITA
📍 Lokasi: {lokasi}

Mohon hadir 15 menit lebih awal dan konfirmasi kehadiran Anda melalui balasan pesan ini.

Salam hangat,
Tim Human Capital — Yayasan Hasnur Centre`,
  },
  {
    id: "bawaan-screening",
    nama: "Konfirmasi Berkas & Screening Awal",
    kategori: "screening",
    bawaan: true,
    isi: `Halo {nama},

Perkenalkan, kami dari Tim Human Capital Yayasan Hasnur Centre terkait lamaran Anda pada posisi *{posisi}*.

Apakah Anda bersedia meluangkan waktu sekitar 10–15 menit untuk sesi perkenalan singkat pada {tanggal} pukul {jam} WITA?

Terima kasih.`,
  },
  {
    id: "bawaan-offering",
    nama: "Pemberitahuan Tahap Offering",
    kategori: "penawaran",
    bawaan: true,
    isi: `Halo {nama},

Selamat! Setelah melalui rangkaian seleksi untuk posisi *{posisi}* di Yayasan Hasnur Centre, kami mengundang Anda untuk sesi penyampaian penawaran kerja (Offering) pada:
📅 Hari/Tanggal: {tanggal}
⏰ Waktu: {jam} WITA
📍 Lokasi/Tautan: {lokasi}

Mohon konfirmasi kesediaan waktu Anda. Terima kasih.`,
  },
  {
    id: "bawaan-tolak",
    nama: "Pemberitahuan Hasil Seleksi (Belum Lolos)",
    kategori: "penolakan",
    bawaan: true,
    isi: `Halo {nama},

Terima kasih atas waktu dan antusiasme Anda mengikuti proses seleksi posisi *{posisi}* di Yayasan Hasnur Centre.

Setelah pertimbangan menyeluruh, saat ini kami belum dapat melanjutkan lamaran Anda ke tahap berikutnya. Data Anda tetap kami simpan untuk peluang lain yang sesuai di masa mendatang.

Semoga sukses selalu.
Tim Human Capital — Yayasan Hasnur Centre`,
  },
];

/**
 * Normalisasi nomor telepon Indonesia ke format digit WhatsApp (`628xxxxxxxxxx`).
 * Mengembalikan `null` jika nomor tidak valid (< 10 digit atau > 15 digit).
 */
export function normalisasiNomorWhatsapp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digit = raw.replace(/\D/g, "");
  if (!digit) return null;

  if (digit.startsWith("0062")) {
    digit = `62${digit.slice(4)}`;
  } else if (digit.startsWith("0")) {
    digit = `62${digit.slice(1)}`;
  } else if (digit.startsWith("8")) {
    digit = `62${digit}`;
  }

  if (digit.length < 10 || digit.length > 15) {
    return null;
  }

  return digit;
}

/**
 * Format tampilan nomor WA ramah baca (`+62 812-3456-7890`).
 */
export function formatTampilanNomorWa(nomorNormal: string | null): string {
  if (!nomorNormal) return "Nomor tidak valid";
  if (nomorNormal.startsWith("62")) {
    const lokal = nomorNormal.slice(2);
    return `+62 ${lokal.replace(/(\d{3})(\d{4})(\d+)/, "$1-$2-$3")}`;
  }
  return `+${nomorNormal}`;
}

/**
 * Ganti seluruh merge tag di template dengan data pelamar & jadwal.
 */
export function terapkanVariabelPesanWa(
  template: string,
  variabel: VariabelPesanWa
): string {
  const namaLengkap = variabel.nama.trim();
  const namaDepan = namaLengkap.split(/\s+/)[0] || namaLengkap;

  const peta: Record<string, string> = {
    "{nama}": namaLengkap,
    "{nama_depan}": namaDepan,
    "{posisi}": variabel.posisi.trim(),
    "{unit}": variabel.unit?.trim() || "Yayasan Hasnur Centre",
    "{tanggal}": variabel.tanggal?.trim() || "[Tanggal]",
    "{jam}": variabel.jam?.trim() || "[Jam]",
    "{lokasi}": variabel.lokasi?.trim() || "[Tautan / Lokasi]",
  };

  let hasil = template;
  for (const [kunci, nilai] of Object.entries(peta)) {
    hasil = hasil.split(kunci).join(nilai);
  }
  return hasil;
}

/**
 * Bangun tautan deep-link `https://wa.me/{nomor}?text={pesan}`.
 */
export function bangunTautanWaMe(nomorNormal: string, pesan: string): string {
  return `https://wa.me/${encodeURIComponent(nomorNormal)}?text=${encodeURIComponent(pesan)}`;
}
