"use client";

/**
 * Bus event ringan untuk sinkronisasi notifikasi lintas tab (`BroadcastChannel`)
 * dan lintas komponen dalam tab yang sama (`CustomEvent`).
 *
 * Kegunaan:
 * - Sinkronisasi status `dibaca_pada` secara instan antar-tab
 * - Memberitahu `DaftarPelamarKlien` saat ada `lamaran_baru` masuk agar menampilkan
 *   banner "Ada lamaran baru" tanpa menggeser halaman paginasi yang sedang dibaca
 */

const CHANNEL_NAME = "reform-notifikasi-sync";
const WINDOW_EVENT = "reform:notifikasi-event";

export type EventBusNotifikasi =
  | { tipe: "baca_satu"; id: string; dibacaPada: string }
  | { tipe: "baca_semua"; dibacaPada: string }
  | { tipe: "hapus_satu"; id: string }
  | { tipe: "hapus_semua" }
  | { tipe: "lamaran_baru"; lamaranId?: number; dedupeKey: string };

export function kirimEventNotifikasi(event: EventBusNotifikasi): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new CustomEvent(WINDOW_EVENT, { detail: event }));

  if ("BroadcastChannel" in window) {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(event);
      ch.close();
    } catch {
      // Abaikan jika browser membatasi BroadcastChannel
    }
  }
}

export function langgananEventNotifikasi(
  handler: (event: EventBusNotifikasi) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const onWindowEvent = (e: Event) => {
    const custom = e as CustomEvent<EventBusNotifikasi>;
    if (custom.detail) handler(custom.detail);
  };
  window.addEventListener(WINDOW_EVENT, onWindowEvent);

  let ch: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    try {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (msg) => {
        if (msg.data) handler(msg.data as EventBusNotifikasi);
      };
    } catch {
      ch = null;
    }
  }

  return () => {
    window.removeEventListener(WINDOW_EVENT, onWindowEvent);
    if (ch) ch.close();
  };
}
