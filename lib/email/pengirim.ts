/**
 * Transport email transaksional bersama (Brevo & fallback Resend).
 * Dipakai oleh modul Rekrutmen maupun Modul Penilaian 360°.
 */

import { LOGO_ORGANISASI } from "@/lib/label-karir";

export interface PesanEmailTransaksional {
  toEmail: string;
  toName?: string;
  subject: string;
  text: string;
  html: string;
}

export function escapeHtmlEmail(teks: string): string {
  return teks
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function parsePengirimEmail(raw: string): {
  name: string;
  email: string;
} {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name:
        match[1].trim().replace(/^["']|["']$/g, "") || "Human Capital YHC",
      email: match[2].trim(),
    };
  }
  return { name: "Human Capital YHC", email: trimmed };
}

export function bangunBaseUrlAplikasi(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://reform-yhc-test.vercel.app"
  ).replace(/\/$/, "");
}

export function bangunUrlLogoEmail(): string {
  return `${bangunBaseUrlAplikasi()}${LOGO_ORGANISASI.src}`;
}

async function kirimViaBrevo(
  apiKey: string,
  fromRaw: string,
  pesanList: PesanEmailTransaksional[]
): Promise<number> {
  const sender = parsePengirimEmail(fromRaw);
  let terkirim = 0;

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
              to: [
                {
                  email: p.toEmail,
                  ...(p.toName ? { name: p.toName } : {}),
                },
              ],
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
  pesanList: PesanEmailTransaksional[]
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

export async function kirimDaftarEmailTransaksional(
  pesanList: PesanEmailTransaksional[]
): Promise<{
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
