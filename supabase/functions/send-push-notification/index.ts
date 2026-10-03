// =====================================================
// Edge Function: send-push-notification
// Dipanggil via Database Webhook saat ada job baru
// =====================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const VAPID_PUBLIC_KEY = Deno.env.get("NEXT_PUBLIC_VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SECRET_KEY = Deno.env.get("SUPABASE_SECRET_KEY")!;

// web-push yang urus JWT signing (ES256) dan payload encryption (aes128gcm)
// sesuai spesifikasi Web Push -- jangan bangun manual, gampang salah.
webpush.setVapidDetails(
  "mailto:admin@reform-yhc.com",
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

// Format payload dari Supabase Database Webhook
interface WebhookPayload {
  type: string;
  table: string;
  record: {
    id: string;
    pekerjaan_id: number;
    pembuat_id: string | null;
    judul: string;
    jenis_pekerjaan: string;
    url: string;
  };
  old_record: null | Record<string, unknown>;
}

type PushResult = { success: boolean; statusCode?: number };

// Kirim push notification ke satu endpoint
async function kirimPushNotification(
  endpoint: string,
  keys: { p256dh: string; auth: string },
  payload: { title: string; body: string; url: string; icon?: string; tag?: string; requireInteraction?: boolean }
): Promise<PushResult> {
  try {
    await webpush.sendNotification({ endpoint, keys }, JSON.stringify(payload));
    return { success: true };
  } catch (error) {
    const statusCode = (error as { statusCode?: number })?.statusCode;
    console.error("Error mengirim push notification:", error);
    return { success: false, statusCode };
  }
}

Deno.serve(async (req) => {
  try {
    const rawBody = await req.text();
    console.log("Raw webhook payload:", rawBody);

    const payload: WebhookPayload = JSON.parse(rawBody);

    // Log untuk debugging
    console.log("Event type:", payload.type);
    console.log("Table:", payload.table);

    // Cek apakah ini INSERT event untuk push_notification_jobs
    // if (payload.type !== "INSERT" || payload.table !== "push_notification_jobs") {
    //   console.log("Skipped: bukan INSERT event untuk push_notification_jobs");
    //   return new Response(JSON.stringify({
    //     message: "Skipped",
    //     reason: `event: ${payload.type}, table: ${payload.table}`
    //   }), {
    //     status: 200,
    //     headers: { "Content-Type": "application/json" },
    //   });
    // }

    const job = payload.record;
    console.log(`Memproses push notification job: ${job.id}`);
    console.log(`Pekerjaan: ${job.judul} (${job.jenis_pekerjaan})`);

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: { persistSession: false },
    });

    // Ambil semua push subscription (kecuali pembuat job-nya sendiri)
    const { data: subscriptions, error: subError } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, keys, user_id")
      .neq("user_id", job.pembuat_id);

    if (subError) {
      console.error("Error mengambil subscriptions:", subError);
      throw subError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log("Tidak ada subscriber untuk dikirimi notifikasi");

      await supabaseAdmin
        .from("push_notification_jobs")
        .update({ status: "completed", processed_at: new Date().toISOString() })
        .eq("id", job.id);

      return new Response(JSON.stringify({ message: "Tidak ada subscriber" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const notificationPayload = {
      title: `Pekerjaan Baru: ${job.judul}`,
      body: `Jenis: ${job.jenis_pekerjaan}. Klik untuk melihat detail.`,
      url: job.url,
      icon: "/icon-192x192.png",
      tag: `job-${job.pekerjaan_id}`,
      requireInteraction: true,
    };

    let successCount = 0;
    let failCount = 0;
    const staleSubscriptionIds: string[] = [];

    for (const sub of subscriptions) {
      const result = await kirimPushNotification(sub.endpoint, sub.keys, notificationPayload);
      if (result.success) {
        successCount++;
      } else {
        failCount++;
        // 404/410 = push service bilang subscription ini sudah mati, bersihkan.
        if (result.statusCode === 404 || result.statusCode === 410) {
          staleSubscriptionIds.push(sub.id);
        }
      }
    }

    if (staleSubscriptionIds.length > 0) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", staleSubscriptionIds);
    }

    console.log(`Notifikasi dikirim: ${successCount} sukses, ${failCount} gagal`);

    await supabaseAdmin
      .from("push_notification_jobs")
      .update({
        status: failCount === subscriptions.length ? "failed" : "completed",
        processed_at: new Date().toISOString(),
        attempts: 1,
        error_message:
          failCount > 0 ? `${failCount} dari ${subscriptions.length} gagal dikirim` : null,
      })
      .eq("id", job.id);

    return new Response(
      JSON.stringify({
        message: "Push notification job processed",
        successCount,
        failCount,
        totalSubscribers: subscriptions.length,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error processing push notification job:", error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});