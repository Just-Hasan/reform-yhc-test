/**
 * Adapter Pengirim WhatsApp Otomatis (Server-Side Gateway).
 *
 * Prioritas provider otomatis bila env dikonfigurasi:
 * 1. Meta WhatsApp Business Cloud API resmi (`WHATSAPP_CLOUD_API_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`)
 * 2. Fonnte Gateway (`FONNTE_TOKEN`) — populer di HRMS UMKM/Yayasan Indonesia
 * 3. Jika keduanya belum diset -> aplikasi memakai Mode Antrean WA Web (`wa.me`) gratis.
 */

export type ProviderWhatsappAktif = "meta_cloud" | "fonnte" | "wa_web";

export function deteksiProviderWhatsapp(): ProviderWhatsappAktif {
  if (
    process.env.WHATSAPP_CLOUD_API_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID
  ) {
    return "meta_cloud";
  }
  if (process.env.FONNTE_TOKEN) {
    return "fonnte";
  }
  return "wa_web";
}

export interface HasilKirimWaSatuan {
  berhasil: boolean;
  metode: ProviderWhatsappAktif;
  galat?: string;
}

export async function kirimPesanWhatsappViaGateway(args: {
  nomorNormal: string;
  pesan: string;
}): Promise<HasilKirimWaSatuan> {
  const provider = deteksiProviderWhatsapp();

  if (provider === "meta_cloud") {
    const token = process.env.WHATSAPP_CLOUD_API_TOKEN!;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: args.nomorNormal,
            type: "text",
            text: {
              preview_url: true,
              body: args.pesan,
            },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        console.error("Meta WA Cloud API gagal:", res.status, detail.slice(0, 200));
        return {
          berhasil: false,
          metode: "meta_cloud",
          galat: `Meta Cloud API menolak permintaan (HTTP ${res.status}).`,
        };
      }
      return { berhasil: true, metode: "meta_cloud" };
    } catch {
      return {
        berhasil: false,
        metode: "meta_cloud",
        galat: "Gagal menghubungi Meta WhatsApp Cloud API.",
      };
    }
  }

  if (provider === "fonnte") {
    const token = process.env.FONNTE_TOKEN!;
    try {
      const form = new URLSearchParams();
      form.set("target", args.nomorNormal);
      form.set("message", args.pesan);
      form.set("countryCode", "62");

      const res = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: token,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
        signal: AbortSignal.timeout(12000),
      });

      const json = (await res.json().catch(() => null)) as {
        status?: boolean;
        reason?: string;
      } | null;

      if (!res.ok || json?.status === false) {
        return {
          berhasil: false,
          metode: "fonnte",
          galat: json?.reason ?? `Fonnte gagal mengirim (HTTP ${res.status}).`,
        };
      }
      return { berhasil: true, metode: "fonnte" };
    } catch {
      return {
        berhasil: false,
        metode: "fonnte",
        galat: "Gagal menghubungi Fonnte Gateway.",
      };
    }
  }

  return {
    berhasil: false,
    metode: "wa_web",
    galat: "Gateway otomatis belum dikonfigurasi; gunakan Mode Antrean WA Web.",
  };
}
