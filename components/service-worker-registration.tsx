"use client";

/**
 * Service Worker Registration Component
 * Registers the service worker for push notifications
 */

import { useEffect } from "react";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      // Register service worker with explicit scope
      const scope = typeof window !== "undefined" ? window.location.origin : "/";

      navigator.serviceWorker
        .register(`${scope}/sw.js`, { scope })
        .then((registration) => {
          console.log("Service Worker registered:", registration.scope);
        })
        .catch((error) => {
          console.error("Service Worker registration failed:", error);
        });
    }
  }, []);

  return null;
}
