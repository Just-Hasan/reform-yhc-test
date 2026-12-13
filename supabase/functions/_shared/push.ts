// =====================================================
// Shared utilities untuk Push Notifications
// Dipakai oleh semua edge function push notification
// =====================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const VAPID_PUBLIC_KEY = Deno.env.get("NEXT_PUBLIC_VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;

// Baca secret key - prioritaskan format baru SUPABASE_SECRET_KEY
function getSecretKey(): string {
  // Format baru: SUPABASE_SECRET_KEY (string langsung)
  const directKey = Deno.env.get("SUPABASE_SECRET_KEY");
  if (directKey) {
    return directKey;
  }

  // Format lama: SUPABASE_SECRET_KEYS (JSON)
  const secretKeysJson = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeysJson) {
    try {
      const keys = JSON.parse(secretKeysJson);
      return keys.default || Object.values(keys)[0] || "";
    } catch {
      return "";
    }
  }

  // Legacy: SERVICE_ROLE_KEY
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  url?: string | null;
  requireInteraction?: boolean;
}

export interface PushSubscription {
  id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  user_id: string;
}

export interface PushResult {
  success: boolean;
  statusCode?: number;
  error?: string;
}

// Konfigurasi web-push
webpush.setVapidDetails(
  "mailto:admin@reform-yhc.com",
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

/**
 * Buat Supabase admin client dengan secret key
 */
export function buatSupabaseAdmin(supabaseUrl: string) {
  const secretKey = getSecretKey();
  return createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false },
  });
}

/**
 * Kirim push notification ke satu endpoint
 */
export async function kirimPushNotification(
  endpoint: string,
  keys: { p256dh: string; auth: string },
  payload: PushPayload
): Promise<PushResult> {
  try {
    await webpush.sendNotification(
      { endpoint, keys },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        icon: payload.icon || "/icon.svg",
        tag: payload.tag,
        url: payload.url,
        requireInteraction: payload.requireInteraction || false,
      })
    );
    return { success: true };
  } catch (error) {
    const err = error as { statusCode?: number; message?: string };
    console.error("Error kirim push:", err.message);
    return {
      success: false,
      statusCode: err.statusCode,
      error: err.message,
    };
  }
}

/**
 * Ambil semua push subscription
 */
export async function ambilSemuaSubscription(
  supabaseAdmin: ReturnType<typeof createClient>
): Promise<PushSubscription[]> {
  const { data, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, keys, user_id");

  if (error) {
    console.error("Error ambil subscriptions:", error);
    throw error;
  }

  return data || [];
}

/**
 * Hapus subscription yang sudah tidak valid (404/410)
 */
export async function hapusSubscriptionMati(
  supabaseAdmin: ReturnType<typeof createClient>,
  subscriptionIds: string[]
): Promise<void> {
  if (subscriptionIds.length === 0) return;

  const { error } = await supabaseAdmin
    .from("push_subscriptions")
    .delete()
    .in("id", subscriptionIds);

  if (error) {
    console.error("Error hapus subscription mati:", error);
  }
}

/**
 * Kirim push notification ke banyak subscriber dengan batching
 */
export async function kirimBatchPush(
  subscriptions: PushSubscription[],
  payload: PushPayload,
  supabaseAdmin: ReturnType<typeof createClient>,
  batchSize: number = 15
): Promise<{
  successCount: number;
  failCount: number;
  staleIds: string[];
  allFailed: boolean;
}> {
  let successCount = 0;
  let failCount = 0;
  const staleIds: string[] = [];

  for (let i = 0; i < subscriptions.length; i += batchSize) {
    const batch = subscriptions.slice(i, i + batchSize);

    const results = await Promise.all(
      batch.map((sub) =>
        kirimPushNotification(sub.endpoint, sub.keys, payload)
      )
    );

    for (let j = 0; j < results.length; j++) {
      const result = results[j];
      const sub = batch[j];

      if (result.success) {
        successCount++;
      } else {
        failCount++;
        if (result.statusCode === 404 || result.statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    }
  }

  if (staleIds.length > 0) {
    await hapusSubscriptionMati(supabaseAdmin, staleIds);
  }

  return {
    successCount,
    failCount,
    staleIds,
    allFailed: failCount === subscriptions.length,
  };
}
