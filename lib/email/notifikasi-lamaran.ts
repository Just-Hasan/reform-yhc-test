/**
 * Pengirim email transaksional rekrutmen.
 *
 * Prioritas provider:
 * 1. Brevo (`BREVO_API_KEY` + `EMAIL_FROM`) — gratis 300 email/hari, bisa kirim
 *    ke semua email pelamar tanpa perlu verifikasi DNS domain.
 * 2. Resend (`RESEND_API_KEY` + `EMAIL_FROM`) — fallback bila memakai domain sendiri.
 */

import { LABEL_STATUS_LAMARAN } from "@/lib/status";
import { LOGO_ORGANISASI } from "@/lib/label-karir";

export interface PenerimaNotifikasiStatus {
  email: string;
  nama: string;
  judulLowongan: string;
  statusBaru: string;
  kodeLacak?: string | null;
  catatan?: string | null;
}

interface PesanEmail {
  toEmail: string;
  toName?: string;
  subject: string;
  text: string;
  html: string;
}

const PESAN_PER_STATUS: Record<string, string> = {
  ditinjau:
    "Lamaran Anda saat ini sedang dalam tahap peninjauan oleh tim Human Capital kami.",
  wawancara:
    "Selamat! Anda melaju ke tahap Wawancara. Tim Human Capital kami akan segera menghubungi Anda untuk penjadwalan.",
  ditawarkan:
    "Selamat! Anda masuk ke tahap Penawaran (Offering). Tim kami akan menghubungi Anda dengan rincian lebih lanjut.",
  diterima:
    "Selamat! Anda dinyatakan Diterima untuk posisi ini. Tim Human Capital akan segera menghubungi Anda untuk proses onboarding.",
  ditolak:
    "Terima kasih atas ketertarikan dan waktu yang Anda luangkan. Untuk saat ini kami belum dapat melanjutkan lamaran Anda ke tahap berikutnya. Semoga sukses di kesempatan mendatang.",
  baru: "Lamaran Anda telah tercatat dalam sistem kami.",
};

function escapeHtml(teks: string): string {
  return teks
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Parse format `EMAIL_FROM`:
 * - `"Human Capital YHC <rekrutmen@gmail.com>"` -> `{ name, email }`
 * - `"rekrutmen@gmail.com"` -> `{ name: "Human Capital YHC", email }`
 */
function parsePengirim(raw: string): { name: string; email: string } {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, "") || "Human Capital YHC",
      email: match[2].trim(),
    };
  }
  return { name: "Human Capital YHC", email: trimmed };
}

function bangunTautanLacak(kodeLacak?: string | null): string | null {
  if (!kodeLacak) return null;
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "";
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/karir/lacak?kode=${encodeURIComponent(kodeLacak)}`;
}

function bangunUrlLogoEmail(): string {
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://reform-yhc-test.vercel.app"
  ).replace(/\/$/, "");
  return `${base}${LOGO_ORGANISASI.src}`;
}

function bangunHtmlEmail(args: {
  sapaan: string;
  judul: string;
  paragraf: string[];
  badge?: string;
  catatan?: string | null;
  kodeLacak?: string | null;
  tautanLacak?: string | null;
}): string {
  const logoUrl = bangunUrlLogoEmail();
  const paragrafHtml = args.paragraf
    .map(
      (p) =>
        `<p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6;">${escapeHtml(p)}</p>`
    )
    .join("");

  const badgeHtml = args.badge
    ? `<div style="margin:0 0 16px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#eef2ff;color:#2c2d4b;font-size:13px;font-weight:600;">${escapeHtml(args.badge)}</span></div>`
    : "";

  const catatanHtml = args.catatan?.trim()
    ? `<div style="margin:16px 0;padding:12px 14px;border-radius:8px;background:#f8fafc;border-left:3px solid #2c2d4b;color:#334155;font-size:13px;line-height:1.5;"><strong>Catatan dari Tim HR:</strong><br/>${escapeHtml(args.catatan.trim()).replace(/\n/g, "<br/>")}</div>`
    : "";

  const lacakHtml = args.kodeLacak
    ? `<div style="margin:20px 0;padding:16px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;text-align:center;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin-bottom:6px;">Kode Pelacakan Lamaran</div>
        <div style="font-family:monospace;font-size:18px;font-weight:700;letter-spacing:0.08em;color:#0f172a;margin-bottom:${args.tautanLacak ? "12px" : "0"};">${escapeHtml(args.kodeLacak)}</div>
        ${
          args.tautanLacak
            ? `<a href="${escapeHtml(args.tautanLacak)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#2c2d4b;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;">Pantau Status Lamaran</a>`
            : ""
        }
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e2e8f0;">
    <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
      <img src="${escapeHtml(logoUrl)}" alt="Yayasan Hasnur Centre" style="height:40px;width:auto;display:block;" />
    </div>
    <div style="font-size:12px;font-weight:600;color:#64748b;margin-bottom:6px;">Human Capital — Yayasan Hasnur Centre</div>
    <h1 style="margin:0 0 16px;font-size:18px;color:#0f172a;">${escapeHtml(args.judul)}</h1>
    <p style="margin:0 0 12px;color:#334155;font-size:14px;">${escapeHtml(args.sapaan)}</p>
    ${badgeHtml}
    ${paragrafHtml}
    ${catatanHtml}
    ${lacakHtml}
    <p style="margin:20px 0 0;color:#64748b;font-size:13px;line-height:1.6;">Salam hangat,<br/><strong style="color:#0f172a;">Tim Human Capital — Yayasan Hasnur Center</strong></p>
  </div>
</body>
</html>`;
}

async function kirimViaBrevo(
  apiKey: string,
  fromRaw: string,
  pesanList: PesanEmail[]
): Promise<number> {
  const sender = parsePengirim(fromRaw);
  let terkirim = 0;

  // Kirim paralel dalam batch 10 agar cepat tanpa memicu rate limit
  for (let i = 0; i < pesanList.length; i += 10) {
    const chunk = pesanList.slice(i, i + 10);
    const hasil = await Promise.all(
      chunk.map(async (p) => {
        try {
          const res = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
              "api-key": apiKey,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              sender,
              to: [{ email: p.toEmail, ...(p.toName ? { name: p.toName } : {}) }],
              subject: p.subject,
              textContent: p.text,
              htmlContent: p.html,
            }),
            signal: AbortSignal.timeout(10000),
          });
          if (!res.ok) {
            console.error("Brevo gagal mengirim email, status:", res.status);
            return false;
          }
          return true;
        } catch {
          console.error("Brevo error jaringan saat mengirim email");
          return false;
        }
      })
    );
    terkirim += hasil.filter(Boolean).length;
  }

  return terkirim;
}

async function kirimViaResend(
  apiKey: string,
  fromRaw: string,
  pesanList: PesanEmail[]
): Promise<number> {
  let terkirim = 0;

  for (let i = 0; i < pesanList.length; i += 100) {
    const batch = pesanList.slice(i, i + 100);
    const payload = batch.map((p) => ({
      from: fromRaw,
      to: p.toEmail,
      subject: p.subject,
      text: p.text,
      html: p.html,
    }));

    try {
      const endpoint =
        payload.length === 1
          ? "https://api.resend.com/emails"
          : "https://api.resend.com/emails/batch";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload.length === 1 ? payload[0] : payload),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        terkirim += batch.length;
      } else {
        console.error("Resend gagal mengirim email, status:", res.status);
      }
    } catch {
      console.error("Resend error jaringan saat mengirim email");
    }
  }

  return terkirim;
}

async function kirimDaftarEmail(pesanList: PesanEmail[]): Promise<{
  terkirim: number;
  dilewatiKarenaKonfigurasi: boolean;
}> {
  if (pesanList.length === 0) {
    return { terkirim: 0, dilewatiKarenaKonfigurasi: false };
  }

  const from = process.env.EMAIL_FROM;
  const brevoKey = process.env.BREVO_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;

  if (!from || (!brevoKey && !resendKey)) {
    return { terkirim: 0, dilewatiKarenaKonfigurasi: true };
  }

  if (brevoKey) {
    const terkirim = await kirimViaBrevo(brevoKey, from, pesanList);
    return { terkirim, dilewatiKarenaKonfigurasi: false };
  }

  const terkirim = await kirimViaResend(resendKey!, from, pesanList);
  return { terkirim, dilewatiKarenaKonfigurasi: false };
}

/**
 * Kirim email konfirmasi saat pelamar baru saja mengirim lamaran di halaman Karir.
 */
export async function kirimEmailKonfirmasiLamaran(args: {
  email: string;
  nama: string;
  judulLowongan: string;
  kodeLacak?: string;
}): Promise<void> {
  const tautan = bangunTautanLacak(args.kodeLacak);

  const teksBagian = [
    `Halo ${args.nama},`,
    "",
    `Lamaran Anda untuk posisi "${args.judulLowongan}" sudah kami terima dan sedang dalam proses peninjauan.`,
  ];

  if (args.kodeLacak) {
    teksBagian.push("", `Kode pelacakan lamaran Anda: ${args.kodeLacak}`);
  }
  if (tautan) {
    teksBagian.push(`Pantau status lamaran Anda di: ${tautan}`);
  }
  teksBagian.push(
    "",
    "Kami akan menghubungi Anda jika ada informasi lebih lanjut.",
    "",
    "Salam hangat,",
    "Tim Human Capital — Yayasan Hasnur Center"
  );

  await kirimDaftarEmail([
    {
      toEmail: args.email,
      toName: args.nama,
      subject: `Lamaran Anda untuk "${args.judulLowongan}" sudah diterima`,
      text: teksBagian.join("\n"),
      html: bangunHtmlEmail({
        sapaan: `Halo ${args.nama},`,
        judul: `Lamaran untuk ${args.judulLowongan} Diterima`,
        paragraf: [
          `Terima kasih telah melamar posisi "${args.judulLowongan}" di Yayasan Hasnur Center. Lamaran Anda sudah kami terima dan sedang dalam proses peninjauan oleh tim Human Capital.`,
          "Gunakan kode di bawah ini untuk memantau perkembangan proses seleksi Anda kapan saja tanpa perlu login.",
        ],
        kodeLacak: args.kodeLacak,
        tautanLacak: tautan,
      }),
    },
  ]);
}

/**
 * Kirim email pembaruan status lamaran (mendukung 1 maupun banyak kandidat sekaligus).
 */
export async function kirimNotifikasiStatusLamaran(
  penerima: PenerimaNotifikasiStatus[]
): Promise<{
  terkirim: number;
  dilewatiKarenaKonfigurasi: boolean;
}> {
  const pesanList: PesanEmail[] = penerima.map((p) => {
    const label = LABEL_STATUS_LAMARAN[p.statusBaru] ?? p.statusBaru;
    const deskripsi =
      PESAN_PER_STATUS[p.statusBaru] ??
      `Status lamaran Anda saat ini: ${label}.`;
    const tautan = bangunTautanLacak(p.kodeLacak);

    const teksBagian = [
      `Halo ${p.nama},`,
      "",
      `Ada pembaruan status untuk lamaran Anda pada posisi "${p.judulLowongan}".`,
      `Status terbaru: ${label}`,
      "",
      deskripsi,
    ];

    if (p.catatan?.trim()) {
      teksBagian.push("", `Catatan dari tim HR: ${p.catatan.trim()}`);
    }
    if (p.kodeLacak) {
      teksBagian.push("", `Kode pelacakan lamaran Anda: ${p.kodeLacak}`);
    }
    if (tautan) {
      teksBagian.push(`Pantau perkembangan lamaran Anda di: ${tautan}`);
    }
    teksBagian.push(
      "",
      "Salam hangat,",
      "Tim Human Capital — Yayasan Hasnur Center"
    );

    return {
      toEmail: p.email,
      toName: p.nama,
      subject: `Pembaruan Status Lamaran (${label}) — ${p.judulLowongan}`,
      text: teksBagian.join("\n"),
      html: bangunHtmlEmail({
        sapaan: `Halo ${p.nama},`,
        judul: `Pembaruan Status: ${p.judulLowongan}`,
        badge: `Status Terbaru: ${label}`,
        paragraf: [deskripsi],
        catatan: p.catatan,
        kodeLacak: p.kodeLacak,
        tautanLacak: tautan,
      }),
    };
  });

  return kirimDaftarEmail(pesanList);
}
