"use client";

/**
 * Push Notification Settings Component
 * UI untuk manage push notification subscription
 */

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import {
  simpanPushSubscription,
  hapusPushSubscription,
} from "@/lib/actions/push-notification";

interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export function PushNotificationSettings() {
  const [isSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window
  );
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(isSupported);
  const [isSubscribing, setIsSubscribing] = useState(false);

  useEffect(() => {
    if (!isSupported) return;
    let aktif = true;

    async function checkExistingSubscription() {
      try {
        const registration = await navigator.serviceWorker.ready;
        const existingSub = await registration.pushManager.getSubscription();

        if (aktif && existingSub) {
          const sub = existingSub.toJSON() as PushSubscription;
          setSubscription(sub);
        }
      } catch (err) {
        console.error("Error checking subscription:", err);
      } finally {
        if (aktif) setIsLoading(false);
      }
    }

    void checkExistingSubscription();
    return () => {
      aktif = false;
    };
  }, [isSupported]);

  async function subscribe() {
    setIsSubscribing(true);

    try {
      // Request permission
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        toast.error("Izin notifikasi ditolak. Aktifkan di pengaturan browser.");
        return;
      }

      // Get VAPID public key from server
      const { getVapidPublicKey } = await import("@/lib/actions/push-notification");
      const vapidPublicKey = await getVapidPublicKey();

      if (!vapidPublicKey) {
        toast.error("Konfigurasi VAPID belum tersedia. Hubungi administrator.");
        return;
      }

      // Convert VAPID key
      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

      // Subscribe (jika ada langganan lama dengan VAPID key berbeda / rotasi key, cabut dulu)
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();
      if (existingSub) {
        const oldKey = existingSub.options?.applicationServerKey
          ? new Uint8Array(existingSub.options.applicationServerKey)
          : null;
        const kunciSama =
          oldKey &&
          oldKey.length === applicationServerKey.length &&
          oldKey.every((b, idx) => b === applicationServerKey[idx]);
        if (!kunciSama) {
          await existingSub.unsubscribe().catch(() => {});
          await hapusPushSubscription(existingSub.endpoint).catch(() => {});
        }
      }

      const newSub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as unknown as BufferSource,
      });

      const sub = newSub.toJSON() as PushSubscription;
      setSubscription(sub);

      // Save to server
      const hasil = await simpanPushSubscription(sub);

      if (hasil.berhasil) {
        toast.success("Notifikasi push berhasil diaktifkan!");
      } else {
        toast.error(hasil.galat);
      }
    } catch (err) {
      console.error("Error subscribing:", err);
      toast.error("Gagal mengaktifkan notifikasi push");
    } finally {
      setIsSubscribing(false);
    }
  }

  async function unsubscribe() {
    setIsSubscribing(true);

    try {
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();

      if (existingSub) {
        await existingSub.unsubscribe();
      }

      if (subscription) {
        await hapusPushSubscription(subscription.endpoint);
      }

      setSubscription(null);
      toast.success("Notifikasi push dinonaktifkan");
    } catch (err) {
      console.error("Error unsubscribing:", err);
      toast.error("Gagal menonaktifkan notifikasi push");
    } finally {
      setIsSubscribing(false);
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-4">
          <p className="text-sm text-muted-foreground">Memuat...</p>
        </CardContent>
      </Card>
    );
  }

  if (!isSupported) {
    return (
      <Card>
        <CardContent className="py-4">
          <p className="text-sm text-muted-foreground">
            Browser Anda tidak mendukung push notifications
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {subscription ? "Notifikasi Aktif" : "Notifikasi Nonaktif"}
            </p>
            <p className="text-xs text-muted-foreground">
              {subscription
                ? "Anda akan menerima notifikasi di HP"
                : "Aktifkan untuk menerima notifikasi"}
            </p>
          </div>
          {subscription ? (
            <Button variant="outline" size="sm" onClick={unsubscribe} disabled={isSubscribing}>
              {isSubscribing ? "Memuat..." : "Matikan"}
            </Button>
          ) : (
            <Button size="sm" onClick={subscribe} disabled={isSubscribing}>
              {isSubscribing ? "Mengaktifkan..." : "Aktifkan"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Helper function to convert VAPID key
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
