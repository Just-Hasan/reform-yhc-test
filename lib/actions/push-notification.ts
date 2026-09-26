"use server";

/**
 * Server Actions untuk Push Notifications
 */

import { buatKlienServer } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// VAPID keys - harus diset di environment variables
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";

export type HasilOperasi<T = unknown> =
  | { berhasil: true; data?: T; pesan?: string }
  | { berhasil: false; galat: string };

/**
 * Simpan push subscription untuk user
 */
export async function simpanPushSubscription(subscription: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Ambil user yang login
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  // Simpan atau update subscription
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,endpoint",
      }
    );

  if (error) {
    return { berhasil: false, galat: `Gagal menyimpan subscription: ${error.message}` };
  }

  return { berhasil: true, pesan: "Push notification berhasil diaktifkan" };
}

/**
 * Hapus push subscription
 */
export async function hapusPushSubscription(endpoint: string): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { berhasil: false, galat: "Sesi login tidak valid" };
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", endpoint);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus subscription: ${error.message}` };
  }

  return { berhasil: true, pesan: "Push notification berhasil dinonaktifkan" };
}

/**
 * Kirim push notification ke semua HC (untuk pekerjaan non-privat)
 */
export async function kirimNotifikasiPekerjaanBaru(pekerjaan: {
  id: number;
  nama: string;
  jenis: string;
  pembuat_id: string;
  penanggung_jawab_id: string;
}): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Ambil semua subscription HC (kecuali pembuat)
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, keys, user_id")
    .neq("user_id", pekerjaan.pembuat_id);

  if (error) {
    console.error("Error mengambil subscriptions:", error);
    return { berhasil: false, galat: "Gagal mengambil daftar subscription" };
  }

  if (!subscriptions || subscriptions.length === 0) {
    return { berhasil: true, pesan: "Tidak ada user untuk dikirim notifikasi" };
  }

  // Kirim notifikasi ke semua subscriber
  const results = await Promise.allSettled(
    subscriptions.map(async (sub) => {
      const payload = JSON.stringify({
        title: "📋 Pekerjaan Baru",
        body: `${pekerjaan.pembuat_id === sub.user_id ? "Anda" : "Tim HC"} membuat pekerjaan baru: ${pekerjaan.nama}`,
        url: `/pekerjaan/${pekerjaan.id}`,
        icon: "/icon-192x192.png",
      });

      try {
        await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            TTL: "86400",
          },
          body: payload,
        });
      } catch (err) {
        console.error("Error mengirim notifikasi:", err);
      }
    })
  );

  const successCount = results.filter((r) => r.status === "fulfilled").length;

  return {
    berhasil: true,
    data: { sent: successCount, total: subscriptions.length },
    pesan: `Notifikasi dikirim ke ${successCount} user`,
  };
}

/**
 * Jadwalkan deadline reminder
 */
export async function jadwalkanDeadlineReminder(pekerjaan: {
  id: number;
  nama: string;
  tanggal_selesai: string | null;
  penanggung_jawab_id: string;
  pembuat_id: string;
}): Promise<HasilOperasi> {
  const supabase = await buatKlienServer();

  // Hitung 1 hari sebelum deadline
  if (!pekerjaan.tanggal_selesai) {
    return { berhasil: true, pesan: "Tidak ada deadline untuk dijadwalkan" };
  }

  const deadlineDate = new Date(pekerjaan.tanggal_selesai);
  const reminderDate = new Date(deadlineDate);
  reminderDate.setDate(reminderDate.getDate() - 1);

  // Jangan jadwalkan jika sudah lewat
  if (reminderDate <= new Date()) {
    return { berhasil: true, pesan: "Deadline sudah lewat" };
  }

  // Jadwalkan untuk penanggung jawab dan pembuat
  const userIds = [pekerjaan.penanggung_jawab_id, pekerjaan.pembuat_id];

  for (const userId of userIds) {
    // Cek apakah sudah ada notifikasi terjadwal
    const { data: existing } = await supabase
      .from("scheduled_notifications")
      .select("id")
      .eq("pekerjaan_id", pekerjaan.id)
      .eq("user_id", userId)
      .eq("type", "deadline_reminder")
      .is("sent_at", null)
      .single();

    if (existing) {
      // Update jadwal yang sudah ada
      await supabase
        .from("scheduled_notifications")
        .update({
          scheduled_for: reminderDate.toISOString(),
          title: `⏰ Deadline Besok: ${pekerjaan.nama}`,
          body: `Pekerjaan "${pekerjaan.nama}" deadline besok. Jangan lupa diselesaikan!`,
        })
        .eq("id", existing.id);
    } else {
      // Insert notifikasi baru
      await supabase.from("scheduled_notifications").insert({
        pekerjaan_id: pekerjaan.id,
        user_id: userId,
        type: "deadline_reminder",
        title: `⏰ Deadline Besok: ${pekerjaan.nama}`,
        body: `Pekerjaan "${pekerjaan.nama}" deadline besok. Jangan lupa diselesaikan!`,
        scheduled_for: reminderDate.toISOString(),
        metadata: { tanggal_selesai: pekerjaan.tanggal_selesai },
      });
    }
  }

  return { berhasil: true, pesan: `Reminder dijadwalkan untuk ${reminderDate.toLocaleString("id-ID")}` };
}

/**
 * Get deadline reminders yang perlu dikirim sekarang
 */
export async function getDeadlineRemindersToSend(): Promise<
  Array<{
    id: string;
    pekerjaan_id: number;
    user_id: string;
    title: string;
    body: string;
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }>
> {
  const supabase = await buatKlienServer();

  const now = new Date().toISOString();

  // Ambil notifikasi yang sudah waktunya
  const { data: notifications } = await supabase
    .from("scheduled_notifications")
    .select(
      `
      id,
      pekerjaan_id,
      user_id,
      title,
      body,
      scheduled_for
    `
    )
    .eq("type", "deadline_reminder")
    .is("sent_at", null)
    .lte("scheduled_for", now);

  if (!notifications || notifications.length === 0) {
    return [];
  }

  // Ambil subscriptions untuk user terkait
  const userIds = [...new Set(notifications.map((n) => n.user_id))];

  const { data: subscriptions } = await supabase
    .from("push_subscriptions")
    .select("user_id, endpoint, keys")
    .in("user_id", userIds);

  if (!subscriptions || subscriptions.length === 0) {
    return [];
  }

  // Gabungkan data
  return notifications
    .map((n) => {
      const sub = subscriptions.find((s) => s.user_id === n.user_id);
      if (!sub) return null;
      return {
        id: n.id,
        pekerjaan_id: n.pekerjaan_id,
        user_id: n.user_id,
        title: n.title,
        body: n.body,
        endpoint: sub.endpoint,
        keys: sub.keys,
      };
    })
    .filter(Boolean) as any;
}

/**
 * Tandai notifikasi sudah dikirim
 */
export async function tandaiNotifikasiTerkitim(id: string): Promise<void> {
  const supabase = await buatKlienServer();
  await supabase
    .from("scheduled_notifications")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", id);
}

/**
 * Get VAPID public key untuk client
 */
export async function getVapidPublicKey(): Promise<string> {
  return VAPID_PUBLIC_KEY;
}
