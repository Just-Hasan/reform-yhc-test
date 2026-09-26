"use client";

/**
 * Push Notification Manager
 * Handle subscribe, unsubscribe, dan notifications
 */

import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  simpanPushSubscription,
  hapusPushSubscription,
  getVapidPublicKey,
} from "@/lib/actions/push-notification";

interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if Push API is supported
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      setIsSupported(true);
      checkExistingSubscription();
    } else {
      setIsSupported(false);
      setIsLoading(false);
    }
  }, []);

  async function checkExistingSubscription() {
    try {
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();

      if (existingSub) {
        const sub = existingSub.toJSON() as PushSubscription;
        setSubscription(sub);

        // Verify with server
        await simpanPushSubscription(sub);
      }
    } catch (err) {
      console.error("Error checking subscription:", err);
    } finally {
      setIsLoading(false);
    }
  }

  async function subscribe() {
    if (!isSupported) {
      toast.error("Push notifications tidak didukung browser ini");
      return;
    }

    try {
      // Request permission
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        toast.error("Izin notifikasi ditolak");
        return;
      }

      // Get VAPID public key
      const vapidPublicKey = await getVapidPublicKey();

      if (!vapidPublicKey) {
        toast.error("VAPID key belum dikonfigurasi");
        return;
      }

      // Convert VAPID key
      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

      // Subscribe to push
      const registration = await navigator.serviceWorker.ready;
      const newSub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as unknown as BufferSource,
      });

      const sub = newSub.toJSON() as PushSubscription;
      setSubscription(sub);

      // Save to server
      const hasil = await simpanPushSubscription(sub);

      if (hasil.berhasil) {
        toast.success("Notifikasi push berhasil diaktifkan! 🔔");
      } else {
        toast.error(hasil.galat);
      }
    } catch (err) {
      console.error("Error subscribing:", err);
      toast.error("Gagal mengaktifkan notifikasi push");
    }
  }

  async function unsubscribe() {
    if (!subscription) return;

    try {
      // Get the actual PushSubscription object
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();

      if (existingSub) {
        await existingSub.unsubscribe();
      }

      // Remove from server
      await hapusPushSubscription(subscription.endpoint);

      setSubscription(null);
      toast.success("Notifikasi push dinonaktifkan");
    } catch (err) {
      console.error("Error unsubscribing:", err);
      toast.error("Gagal menonaktifkan notifikasi push");
    }
  }

  return {
    isSupported,
    subscription,
    isLoading,
    subscribe,
    unsubscribe,
  };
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

/**
 * Komponen untuk toggle push notifications
 */
export function PushNotificationToggle() {
  const { isSupported, subscription, isLoading, subscribe, unsubscribe } =
    usePushNotifications();

  if (isLoading) {
    return (
      <button disabled className="text-sm text-muted-foreground">
        Memuat...
      </button>
    );
  }

  if (!isSupported) {
    return (
      <span className="text-sm text-muted-foreground">
        Browser tidak mendukung push notifications
      </span>
    );
  }

  if (subscription) {
    return (
      <button
        onClick={unsubscribe}
        className="text-sm text-green-600 hover:text-green-700"
      >
        🔔 Notifikasi Aktif
      </button>
    );
  }

  return (
    <button
      onClick={subscribe}
      className="text-sm text-blue-600 hover:text-blue-700"
    >
      🔕 Aktifkan Notifikasi
    </button>
  );
}
