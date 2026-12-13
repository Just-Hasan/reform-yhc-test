/**
 * Template email transaksional Modul Penilaian 360° (via Brevo).
 * 1. Email OTP Verifikasi 6 Digit
 * 2. Email Undangan Penilai
 * 3. Email Pengingat (Reminder)
 */

import {
  bangunBaseUrlAplikasi,
  bangunUrlLogoEmail,
  escapeHtmlEmail,
  kirimDaftarEmailTransaksional,
  type PesanEmailTransaksional,
} from "@/lib/email/pengirim";

function bungkusLayoutYhc(konten: string, judul: string): string {
  const logoUrl = bangunUrlLogoEmail();
  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><title>${escapeHtmlEmail(judul)}</title></head>
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px;border:1px solid #e2e8f0;">
    <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
      <img src="${escapeHtmlEmail(logoUrl)}" alt="Yayasan Hasnur Centre" style="height:40px;width:auto;display:block;" />
    </div>
    <div style="font-size:12px;font-weight:600;color:#64748b;margin-bottom:6px;letter-spacing:0.02em;">
      Re:Form 360° — Human Capital Yayasan Hasnur Centre
    </div>
    <h1 style="margin:0 0 16px;font-size:19px;line-height:1.35;color:#1e293b;">
      ${escapeHtmlEmail(judul)}
    </h1>
    ${konten}
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #f1f5f9;color:#64748b;font-size:12px;line-height:1.6;">
      Salam hangat,<br/>
      <strong style="color:#0f172a;">Tim Human Capital — Yayasan Hasnur Centre</strong>
    </p>
  </div>
</body>
</html>`;
}

export function bangunTautanPortal360(tokenPublik: string): string {
  return `${bangunBaseUrlAplikasi()}/360/${encodeURIComponent(tokenPublik)}`;
}

/**
 * 1. Email OTP Verifikasi 6 Digit
 */
export async function kirimEmailOtp360(args: {
  email: string;
  nama: string;
  namaSiklus: string;
  kode: string;
  masaBerlakuMenit?: number;
}): Promise<{ terkirim: number; dilewatiKarenaKonfigurasi: boolean }> {
  const menit = args.masaBerlakuMenit ?? 10;
  const kodeSpasi = `${args.kode.slice(0, 3)} ${args.kode.slice(3)}`;

  const html = bungkusLayoutYhc(
    `
    <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
      Halo <strong>${escapeHtmlEmail(args.nama)}</strong>,
    </p>
    <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.6;">
      Gunakan kode verifikasi berikut untuk masuk ke portal penilaian <strong>${escapeHtmlEmail(args.namaSiklus)}</strong>:
    </p>
    <div style="margin:20px 0;padding:20px;border-radius:12px;background:#f8fafc;border:2px dashed #cbd5e1;text-align:center;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin-bottom:8px;">
        Kode Verifikasi 6 Digit
      </div>
      <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:0.22em;color:#2c2d4b;">
        ${escapeHtmlEmail(kodeSpasi)}
      </div>
      <div style="margin-top:8px;font-size:12px;color:#64748b;">
        Berlaku selama <strong>${menit} menit</strong> dan hanya dapat digunakan satu kali.
      </div>
    </div>
    <div style="margin:16px 0 0;padding:12px 14px;border-radius:8px;background:#fffbeb;border-left:3px solid #f3c429;color:#78350f;font-size:12px;line-height:1.55;">
      <strong>Catatan Keamanan:</strong> Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak merasa meminta kode ini, silakan abaikan email ini atau hubungi tim Human Capital.
    </div>
    `,
    `Kode Verifikasi Penilaian 360°`
  );

  const text = [
    `Halo ${args.nama},`,
    "",
    `Kode verifikasi Anda untuk ${args.namaSiklus}: ${args.kode}`,
    `Kode ini berlaku selama ${menit} menit dan hanya dapat digunakan satu kali.`,
    "",
    "Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak meminta kode ini, abaikan email ini.",
    "",
    "Tim Human Capital — Yayasan Hasnur Centre",
  ].join("\n");

  return kirimDaftarEmailTransaksional([
    {
      toEmail: args.email,
      toName: args.nama,
      subject: `[RE:FORM] Kode Verifikasi Penilaian 360°: ${args.kode}`,
      text,
      html,
    },
  ]);
}

/**
 * 2. Email Undangan Penilai 360°
 */
export async function kirimEmailUndangan360(args: {
  namaSiklus: string;
  tokenPublik: string;
  tautanAkhirLabel: string;
  penerima: Array<{
    email: string;
    nama: string;
    jumlahSasaran: number;
  }>;
}): Promise<{ terkirim: number; dilewatiKarenaKonfigurasi: boolean }> {
  const tautan = bangunTautanPortal360(args.tokenPublik);

  const pesanList: PesanEmailTransaksional[] = args.penerima.map((p) => {
    const html = bungkusLayoutYhc(
      `
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
        Halo <strong>${escapeHtmlEmail(p.nama)}</strong>,
      </p>
      <p style="margin:0 0 14px;font-size:14px;color:#334155;line-height:1.6;">
        Anda diundang sebagai penilai pada siklus <strong>${escapeHtmlEmail(args.namaSiklus)}</strong>.
        Saat ini terdapat <strong>${p.jumlahSasaran} rekan kerja</strong> yang menunggu umpan balik objektif dari Anda.
      </p>
      <div style="margin:16px 0;padding:14px 16px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;color:#334155;line-height:1.6;">
        <div><strong>Batas Waktu Pengisian:</strong> ${escapeHtmlEmail(args.tautanAkhirLabel)} (WITA)</div>
        <div><strong>Akses Tanpa Akun:</strong> Cukup masukkan alamat email Anda (${escapeHtmlEmail(p.email)}), lalu verifikasi dengan kode OTP 6 digit.</div>
        <div><strong>Kerahasiaan Terjaga:</strong> Jawaban Anda digabungkan secara agregat dan tidak ditampilkan atas nama pribadi kepada yang dinilai.</div>
      </div>
      <div style="margin:22px 0;text-align:center;">
        <a href="${escapeHtmlEmail(tautan)}" style="display:inline-block;padding:12px 24px;border-radius:9px;background:#2c2d4b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">
          Buka Portal Penilaian 360°
        </a>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">
        Atau salin tautan berikut ke browser Anda: ${escapeHtmlEmail(tautan)}
      </p>
      `,
      `Undangan Penilaian 360° — ${args.namaSiklus}`
    );

    const text = [
      `Halo ${p.nama},`,
      "",
      `Anda diundang sebagai penilai pada ${args.namaSiklus} untuk ${p.jumlahSasaran} orang.`,
      `Batas waktu pengisian: ${args.tautanAkhirLabel} (WITA).`,
      "",
      `Buka portal penilaian di: ${tautan}`,
      `Masuk menggunakan email: ${p.email} (verifikasi OTP 6 digit).`,
      "",
      "Tim Human Capital — Yayasan Hasnur Centre",
    ].join("\n");

    return {
      toEmail: p.email,
      toName: p.nama,
      subject: `[RE:FORM] Undangan Penilaian 360° — ${args.namaSiklus}`,
      text,
      html,
    };
  });

  return kirimDaftarEmailTransaksional(pesanList);
}

/**
 * 3. Email Pengingat (Reminder) bagi penilai yang belum selesai
 */
export async function kirimEmailPengingat360(args: {
  namaSiklus: string;
  tokenPublik: string;
  tautanAkhirLabel: string;
  sisaHari: number;
  penerima: Array<{
    email: string;
    nama: string;
    sisaBelumSelesai: number;
    totalSasaran: number;
  }>;
}): Promise<{ terkirim: number; dilewatiKarenaKonfigurasi: boolean }> {
  const tautan = bangunTautanPortal360(args.tokenPublik);
  const labelSisaHari =
    args.sisaHari <= 0
      ? "hari terakhir"
      : args.sisaHari === 1
        ? "tersisa 1 hari lagi"
        : `tersisa ${args.sisaHari} hari lagi`;

  const pesanList: PesanEmailTransaksional[] = args.penerima.map((p) => {
    const html = bungkusLayoutYhc(
      `
      <p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.6;">
        Halo <strong>${escapeHtmlEmail(p.nama)}</strong>,
      </p>
      <p style="margin:0 0 14px;font-size:14px;color:#334155;line-height:1.6;">
        Pengingat ramah bahwa jendela pengisian <strong>${escapeHtmlEmail(args.namaSiklus)}</strong> ${escapeHtmlEmail(labelSisaHari)}
        (tutup pada <strong>${escapeHtmlEmail(args.tautanAkhirLabel)} WITA</strong>).
      </p>
      <div style="margin:16px 0;padding:14px 16px;border-radius:10px;background:#fefce8;border:1px solid #fde047;font-size:13px;color:#713f12;line-height:1.6;">
        Anda masih memiliki <strong>${p.sisaBelumSelesai} dari ${p.totalSasaran}</strong> penilaian yang belum dikirimkan. Progres draf sebelumnya tersimpan otomatis.
      </div>
      <div style="margin:22px 0;text-align:center;">
        <a href="${escapeHtmlEmail(tautan)}" style="display:inline-block;padding:12px 24px;border-radius:9px;background:#2c2d4b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">
          Lanjutkan Penilaian 360°
        </a>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">
        Tautan portal: ${escapeHtmlEmail(tautan)}
      </p>
      `,
      `Pengingat Penilaian 360° — ${args.namaSiklus}`
    );

    const text = [
      `Halo ${p.nama},`,
      "",
      `Pengingat ramah: ${args.namaSiklus} ${labelSisaHari} (tutup ${args.tautanAkhirLabel} WITA).`,
      `Sisa penilaian belum dikirim: ${p.sisaBelumSelesai} dari ${p.totalSasaran} orang.`,
      "",
      `Lanjutkan di: ${tautan}`,
      "",
      "Tim Human Capital — Yayasan Hasnur Centre",
    ].join("\n");

    return {
      toEmail: p.email,
      toName: p.nama,
      subject: `[RE:FORM] Pengingat Penilaian 360° (${p.sisaBelumSelesai} tersisa) — ${args.namaSiklus}`,
      text,
      html,
    };
  });

  return kirimDaftarEmailTransaksional(pesanList);
}
