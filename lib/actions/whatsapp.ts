"use server";

/**
 * Server Actions WhatsApp Outreach Rekrutmen (Khusus Super Admin & HCM).
 * - CRUD template pesan WhatsApp
 * - Pencatatan log pengiriman Mode Antrean WA Web (`wa_web`)
 * - Pengiriman broadcast otomatis 1-klik bila gateway (Meta Cloud API / Fonnte) dikonfigurasi
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  normalisasiNomorWhatsapp,
  TEMPLATE_WA_BAWAAN,
  terapkanVariabelPesanWa,
  type KategoriTemplateWa,
  type TemplateWhatsapp,
} from "@/lib/whatsapp/format";
import {
  deteksiProviderWhatsapp,
  kirimPesanWhatsappViaGateway,
  type ProviderWhatsappAktif,
} from "@/lib/whatsapp/pengirim";

function buatAdminWa() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

async function pastikanAdminRekrutmen() {
  const profil = await ambilProfilSaya();
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    return null;
  }
  return profil;
}

export type HasilAksiWa<T = undefined> =
  | { berhasil: true; pesan?: string; data?: T }
  | { berhasil: false; galat: string };

export interface LogWhatsappRow {
  id: string;
  lamaran_id: number | null;
  nama_penerima: string;
  nomor_tujuan: string;
  isi_pesan: string;
  metode: "wa_web" | "fonnte" | "meta_cloud";
  status: "terbuka" | "terkirim" | "gagal";
  galat: string | null;
  dikirim_pada: string;
}

const schemaSimpanTemplate = z.object({
  id: z.string().uuid().optional(),
  nama: z
    .string()
    .trim()
    .min(3, "Nama template minimal 3 karakter.")
    .max(120, "Nama template maksimal 120 karakter."),
  kategori: z.enum([
    "wawancara",
    "screening",
    "penawaran",
    "penolakan",
    "umum",
  ]),
  isi: z
    .string()
    .trim()
    .min(10, "Isi template minimal 10 karakter.")
    .max(2500, "Isi template maksimal 2500 karakter."),
});

/**
 * Ambil konfigurasi provider aktif dan daftar template dari DB
 * (otomatis fallback ke TEMPLATE_WA_BAWAAN bila migrasi belum di-push).
 */
export async function ambilKonfigurasiWhatsapp(): Promise<{
  provider: ProviderWhatsappAktif;
  templates: TemplateWhatsapp[];
  tabelTersedia: boolean;
}> {
  const provider = deteksiProviderWhatsapp();
  const akses = await pastikanAdminRekrutmen();
  if (!akses) {
    return { provider, templates: TEMPLATE_WA_BAWAAN, tabelTersedia: false };
  }

  const admin = buatAdminWa();
  const { data, error } = await admin
    .from("template_whatsapp")
    .select("id, nama, kategori, isi")
    .eq("aktif", true)
    .order("dibuat_di", { ascending: true });

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { provider, templates: TEMPLATE_WA_BAWAAN, tabelTersedia: false };
    }
    return { provider, templates: TEMPLATE_WA_BAWAAN, tabelTersedia: true };
  }

  const rows = (data ?? []) as Array<{
    id: string;
    nama: string;
    kategori: KategoriTemplateWa;
    isi: string;
  }>;

  if (rows.length === 0) {
    return { provider, templates: TEMPLATE_WA_BAWAAN, tabelTersedia: true };
  }

  return { provider, templates: rows, tabelTersedia: true };
}

/**
 * Simpan template pesan WhatsApp baru atau perbarui template eksisting.
 */
export async function simpanTemplateWhatsapp(input: {
  id?: string;
  nama: string;
  kategori: KategoriTemplateWa;
  isi: string;
}): Promise<HasilAksiWa<TemplateWhatsapp>> {
  const saya = await pastikanAdminRekrutmen();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const parsed = schemaSimpanTemplate.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data template tidak valid.",
    };
  }

  const admin = buatAdminWa();
  if (parsed.data.id) {
    const { data, error } = await admin
      .from("template_whatsapp")
      .update({
        nama: parsed.data.nama,
        kategori: parsed.data.kategori,
        isi: parsed.data.isi,
        diperbarui_di: new Date().toISOString(),
      })
      .eq("id", parsed.data.id)
      .select("id, nama, kategori, isi")
      .single();

    if (error || !data) {
      return {
        berhasil: false,
        galat:
          error?.code === "42P01" || error?.code === "PGRST205"
            ? "Tabel template_whatsapp belum tersedia. Jalankan `supabase db push` terlebih dahulu."
            : "Gagal memperbarui template WhatsApp.",
      };
    }

    revalidatePath("/rekrutmen/pelamar");
    return {
      berhasil: true,
      pesan: "Template WhatsApp diperbarui.",
      data: data as TemplateWhatsapp,
    };
  }

  const { data, error } = await admin
    .from("template_whatsapp")
    .insert({
      nama: parsed.data.nama,
      kategori: parsed.data.kategori,
      isi: parsed.data.isi,
      dibuat_oleh: saya.id,
    })
    .select("id, nama, kategori, isi")
    .single();

  if (error || !data) {
    return {
      berhasil: false,
      galat:
        error?.code === "42P01" || error?.code === "PGRST205"
          ? "Tabel template_whatsapp belum tersedia. Jalankan `supabase db push` terlebih dahulu."
          : "Gagal menyimpan template WhatsApp baru.",
    };
  }

  revalidatePath("/rekrutmen/pelamar");
  return {
    berhasil: true,
    pesan: "Template WhatsApp baru disimpan.",
    data: data as TemplateWhatsapp,
  };
}

/**
 * Hapus template pesan WhatsApp kustom.
 */
export async function hapusTemplateWhatsapp(
  id: string
): Promise<HasilAksiWa> {
  if (!(await pastikanAdminRekrutmen())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const admin = buatAdminWa();
  const { error } = await admin
    .from("template_whatsapp")
    .delete()
    .eq("id", id);

  if (error) {
    return { berhasil: false, galat: "Gagal menghapus template WhatsApp." };
  }

  revalidatePath("/rekrutmen/pelamar");
  return { berhasil: true, pesan: "Template dihapus." };
}

/**
 * Catat log saat HR membuka tautan WhatsApp (`wa.me`) pada Mode Antrean.
 */
export async function catatLogWhatsappWeb(input: {
  lamaranId: number;
  namaPenerima: string;
  nomorTujuan: string;
  isiPesan: string;
}): Promise<void> {
  const saya = await pastikanAdminRekrutmen();
  if (!saya) return;

  const admin = buatAdminWa();
  await admin.from("log_whatsapp").insert({
    lamaran_id: input.lamaranId,
    nama_penerima: input.namaPenerima,
    nomor_tujuan: input.nomorTujuan,
    isi_pesan: input.isiPesan.slice(0, 2500),
    metode: "wa_web",
    status: "terbuka",
    dikirim_oleh: saya.id,
  });
}

/**
 * Ambil riwayat pengiriman WhatsApp untuk 1 pelamar (di halaman Detail Pelamar).
 */
export async function ambilRiwayatWhatsappPelamar(
  lamaranId: number
): Promise<LogWhatsappRow[]> {
  if (!(await pastikanAdminRekrutmen())) return [];

  const admin = buatAdminWa();
  const { data, error } = await admin
    .from("log_whatsapp")
    .select(
      "id, lamaran_id, nama_penerima, nomor_tujuan, isi_pesan, metode, status, galat, dikirim_pada"
    )
    .eq("lamaran_id", lamaranId)
    .order("dikirim_pada", { ascending: false })
    .limit(20);

  if (error) return [];
  return (data ?? []) as LogWhatsappRow[];
}

const schemaBroadcast = z.object({
  templateIsi: z.string().trim().min(5).max(2500),
  tanggal: z.string().max(80).optional(),
  jam: z.string().max(40).optional(),
  lokasi: z.string().max(400).optional(),
  penerima: z
    .array(
      z.object({
        lamaranId: z.number().int().positive(),
        nama: z.string().min(1),
        telepon: z.string(),
        posisi: z.string(),
        unit: z.string().nullable().optional(),
      })
    )
    .min(1)
    .max(50, "Maksimal 50 kandidat per batch broadcast otomatis."),
});

/**
 * Broadcast 1-klik otomatis via Gateway (Meta Cloud API / Fonnte).
 * Memberi jeda aman antar pesan dan mencatat seluruh status ke log_whatsapp.
 */
export async function kirimBroadcastWhatsappOtomatis(
  input: z.input<typeof schemaBroadcast>
): Promise<
  HasilAksiWa<{
    terkirim: number;
    gagal: number;
    dilewatiNomor: number;
    detailGagal: Array<{ lamaranId: number; nama: string; alasan: string }>;
  }>
> {
  const saya = await pastikanAdminRekrutmen();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const provider = deteksiProviderWhatsapp();
  if (provider === "wa_web") {
    return {
      berhasil: false,
      galat:
        "Gateway otomatis (FONNTE_TOKEN atau WHATSAPP_CLOUD_API_TOKEN) belum diatur. Gunakan Mode Antrean WA Web di bawah.",
    };
  }

  const parsed = schemaBroadcast.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data broadcast tidak valid.",
    };
  }

  const admin = buatAdminWa();
  let terkirim = 0;
  let gagal = 0;
  let dilewatiNomor = 0;
  const detailGagal: Array<{ lamaranId: number; nama: string; alasan: string }> =
    [];

  const jedaMs = provider === "fonnte" ? 1200 : 250;

  for (let i = 0; i < parsed.data.penerima.length; i++) {
    const p = parsed.data.penerima[i];
    const nomor = normalisasiNomorWhatsapp(p.telepon);
    if (!nomor) {
      dilewatiNomor += 1;
      detailGagal.push({
        lamaranId: p.lamaranId,
        nama: p.nama,
        alasan: "Nomor telepon tidak valid.",
      });
      continue;
    }

    const pesanFinal = terapkanVariabelPesanWa(parsed.data.templateIsi, {
      nama: p.nama,
      posisi: p.posisi,
      unit: p.unit,
      tanggal: parsed.data.tanggal,
      jam: parsed.data.jam,
      lokasi: parsed.data.lokasi,
    });

    const res = await kirimPesanWhatsappViaGateway({
      nomorNormal: nomor,
      pesan: pesanFinal,
    });

    if (res.berhasil) {
      terkirim += 1;
    } else {
      gagal += 1;
      detailGagal.push({
        lamaranId: p.lamaranId,
        nama: p.nama,
        alasan: res.galat ?? "Gagal mengirim pesan.",
      });
    }

    await admin.from("log_whatsapp").insert({
      lamaran_id: p.lamaranId,
      nama_penerima: p.nama,
      nomor_tujuan: nomor,
      isi_pesan: pesanFinal.slice(0, 2500),
      metode: provider,
      status: res.berhasil ? "terkirim" : "gagal",
      galat: res.galat ?? null,
      dikirim_oleh: saya.id,
    });

    if (i < parsed.data.penerima.length - 1) {
      await new Promise((r) => setTimeout(r, jedaMs));
    }
  }

  revalidatePath("/rekrutmen/pelamar");

  return {
    berhasil: true,
    pesan: `Broadcast selesai: ${terkirim} terkirim${
      gagal > 0 ? `, ${gagal} gagal` : ""
    }${dilewatiNomor > 0 ? `, ${dilewatiNomor} nomor tidak valid` : ""}.`,
    data: { terkirim, gagal, dilewatiNomor, detailGagal },
  };
}
