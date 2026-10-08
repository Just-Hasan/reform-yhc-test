// =====================================================
// Edge Function: send-daily-work-reminder
// Dipanggil via pg_cron setiap 30 menit
// Mengirim notifikasi pengingat pekerjaan harian yang belum selesai
// =====================================================

import {
  buatSupabaseAdmin,
  kirimBatchPush,
  PushPayload,
  PushSubscription,
} from "../_shared/push.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
if (!SUPABASE_URL) {
  throw new Error("SUPABASE_URL environment variable is required");
}

interface KlaimHasil {
  user_id: string;
  menit_sebelum_pulang: number;
  tanggal: string;
  jumlah_pekerjaan: number;
}

// Format label menit sebelum pulang
function formatLabelMenit(menit: number): string {
  if (menit < 60) return `${menit} menit`;
  if (menit === 60) return "1 jam";
  return `${menit / 60} jam`;
}

// Bangun payload untuk satu user
function bangunPayload(
  userId: string,
  jumlahPekerjaan: number,
  menit: number
): PushPayload {
  const labelMenit = formatLabelMenit(menit);

  let body: string;
  if (jumlahPekerjaan === 1) {
    body = `Ada 1 pekerjaan harian yang masih ${menit < 60 ? `${labelMenit} sebelum pulang - ` : ""}belum dimulai atau tertunda. Segera selesaikan!`;
  } else {
    body = `Ada ${jumlahPekerjaan} pekerjaan harian yang masih ${menit < 60 ? `${labelMenit} sebelum pulang - ` : ""}belum dimulai atau tertunda. Segera selesaikan!`;
  }

  return {
    title: "📋 Pengingat Pekerjaan Harian",
    body,
    icon: "/icon-192x192.png",
    tag: "pekerjaan-harian-reminder",
    url: "/pekerjaan",
    requireInteraction: true,
  };
}

Deno.serve(async () => {
  try {
    console.log("=== MULAI PENGINGAT PEKERJAAN HARIAN ===");
    console.log("SUPABASE_URL:", SUPABASE_URL);

    const supabaseAdmin = buatSupabaseAdmin(SUPABASE_URL);

    // 1. Ambil semua push subscription
    const { data: subscriptions, error: subError } =
      await supabaseAdmin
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
      "klaim_pengingat_pekerjaan_harian"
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

    const grupList: KlaimHasil[] = Array.isArray(klaimData)
      ? klaimData
      : [klaimData];

    // Group by user_id untuk agregasi
    const userGroups = new Map<
      string,
      { jumlah: number; menit: number }
    >();

    for (const grup of grupList) {
      if (!grup.user_id || grup.jumlah_pekerjaan <= 0) continue;

      const existing = userGroups.get(grup.user_id);
      if (existing) {
        existing.jumlah += grup.jumlah_pekerjaan;
        // Gunakan menit terkecil (paling mendesak)
        existing.menit = Math.min(existing.menit, grup.menit_sebelum_pulang);
      } else {
        userGroups.set(grup.user_id, {
          jumlah: grup.jumlah_pekerjaan,
          menit: grup.menit_sebelum_pulang,
        });
      }
    }

    // Kirim notifikasi ke setiap user
    let totalSuccess = 0;
    let totalFail = 0;

    for (const [userId, data] of userGroups) {
      // Filter subscription untuk user ini
      const userSubs: PushSubscription[] = subs.filter((s: PushSubscription) => s.user_id === userId);

      if (userSubs.length === 0) {
        console.log(`User ${userId}: tidak ada subscription, skip`);
        continue;
      }

      const payload = bangunPayload(userId, data.jumlah, data.menit);
      console.log(
        `User ${userId}: ${data.jumlah} pekerjaan, ${data.menit} menit`
      );
      console.log("Payload:", payload.title);

      const hasil = await kirimBatchPush(userSubs, payload, supabaseAdmin, 15);
      console.log(`Hasil: ${hasil.successCount} sukses, ${hasil.failCount} gagal`);

      totalSuccess += hasil.successCount;
      totalFail += hasil.failCount;
    }

    console.log(`Total: ${totalSuccess} sukses, ${totalFail} gagal`);
    console.log("=== SELESAI ===");

    return new Response(
      JSON.stringify({
        message: "OK",
        grup: grupList.length,
        userGroups: userGroups.size,
        totalSuccess,
        totalFail,
      }),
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
