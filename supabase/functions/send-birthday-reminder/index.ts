// =====================================================
// Edge Function: send-birthday-reminder
// Dipanggil via pg_cron -> pg_net setiap 15 menit
// Mengirim notifikasi pengingat ulang tahun
// =====================================================

import { buatSupabaseAdmin, kirimBatchPush, PushPayload } from "../_shared/push.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
if (!SUPABASE_URL) {
  throw new Error("SUPABASE_URL environment variable is required");
}

interface KlaimHasil {
  hari_sebelum: number;
  tanggal_target: string;
  karyawan: {
    id: number;
    nama_karyawan: string;
    jabatan: string | null;
    unit: string | null;
  }[];
}

// Format label berdasarkan hari_sebelum
function formatLabel(hari: number): string {
  if (hari === 0) return "Hari Ini";
  if (hari === 1) return "Besok";
  return `${hari} Hari Lagi`;
}

// Format nama lengkap dengan jabatan/unit
function formatNamaLengkap(
  nama: string,
  jabatan: string | null,
  unit: string | null
): string {
  const bagian: string[] = [nama];
  if (jabatan) bagian.push(jabatan);
  if (unit) bagian.push(unit);
  return bagian.join(" · ");
}

// Bangun payload untuk satu kelompok
function bangunPayload(grup: KlaimHasil): PushPayload {
  const karyawan = grup.karyawan;
  const label = formatLabel(grup.hari_sebelum);

  let title: string;
  let body: string;

  if (karyawan.length === 1) {
    const k = karyawan[0];
    title = `Ulang Tahun ${label} 🎂`;
    body = formatNamaLengkap(k.nama_karyawan, k.jabatan, k.unit);
  } else {
    const maxTampil = 4;
    const tampil = karyawan.slice(0, maxTampil);
    const sisanya = karyawan.length - maxTampil;
    title = `${karyawan.length} Ulang Tahun ${label} 🎂`;
    const baris = tampil.map((k) =>
      formatNamaLengkap(k.nama_karyawan, k.jabatan, k.unit)
    );
    if (sisanya > 0) {
      baris.push(`+${sisanya} lainnya`);
    }
    body = baris.join("\n");
  }

  return {
    title,
    body,
    icon: "/icon-192x192.png",
    tag: `ulang-tahun-h${grup.hari_sebelum}`,
    url: null,
    requireInteraction: false,
  };
}

Deno.serve(async () => {
  try {
    console.log("=== MULAI PENGINGAT ULANG TAHUN ===");
    console.log("SUPABASE_URL:", SUPABASE_URL);

    const supabaseAdmin = buatSupabaseAdmin(SUPABASE_URL);

    // 1. Ambil semua push subscription
    const { data: subscriptions, error: subError } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, keys, user_id");

    if (subError) {
      console.error("Error ambil subscriptions:", subError);
      throw subError;
    }

    const subs = subscriptions || [];

    if (subs.length === 0) {
      console.log("Tidak ada subscriber");
      return new Response(
        JSON.stringify({ message: "Tidak ada subscriber" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`Subscriber: ${subs.length}`);

    // 2. Klaim pengingat
    const { data: klaimData, error: klaimError } = await supabaseAdmin.rpc(
      "klaim_pengingat_ulang_tahun"
    );

    if (klaimError) {
      console.error("Error klaim:", klaimError);
      throw klaimError;
    }

    if (!Array.isArray(klaimData) || klaimData.length === 0) {
      console.log("Tidak ada yang perlu dikirm");
      return new Response(
        JSON.stringify({ message: "Selesai" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log("Klaim:", JSON.stringify(klaimData));

    const grupList: KlaimHasil[] = Array.isArray(klaimData) ? klaimData : [klaimData];

    for (const grup of grupList) {
      if (!grup.karyawan?.length) continue;

      console.log(`Grup: H-${grup.hari_sebelum}, ${grup.karyawan.length} karyawan`);

      const payload = bangunPayload(grup);
      console.log("Payload:", payload.title);

      const hasil = await kirimBatchPush(subs, payload, supabaseAdmin, 15);
      console.log(`Hasil: ${hasil.successCount} sukses, ${hasil.failCount} gagal`);

      if (hasil.allFailed) {
        console.log("Semua gagal, batalkan klaim...");
        for (const k of grup.karyawan) {
          await supabaseAdmin.rpc("batalkan_klaim_pengingat", {
            p_karyawan_id: k.id,
            p_hari_sebelum: grup.hari_sebelum,
            p_tanggal_target: grup.tanggal_target,
          });
        }
      }
    }

    console.log("=== SELESAI ===");

    return new Response(
      JSON.stringify({ message: "OK", grup: grupList.length }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
