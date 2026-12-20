/**
 * Dispatcher notifikasi dual-layer untuk Rekrutmen:
 * 1. In-App Real-Time: Insert idempoten (dedupe_key unik) ke tabel `public.notifikasi`
 *    untuk seluruh tim rekruter (`super_admin` & `hcm`) -> memicu Supabase Realtime di tab aktif.
 * 2. Web Push (Background): Kirim payload MINIMAL NON-PII ke `push_subscriptions` milik
 *    penerima yang sama + bersihkan otomatis subscription HTTP 404/410 yang kedaluwarsa.
 *
 * Prinsip privasi:
 * - Payload Web Push TIDAK PERNAH memuat nama pelamar, email, nomor HP, atau URL CV.
 * - Detail pelamar hanya dimuat di aplikasi setelah pengguna terautentikasi.
 */

import { createClientAdmin } from "@/lib/supabase/admin";
import { kirimWebPushSatu, type LanggananPush } from "./web-push";

interface InputNotifikasiLamaranBaru {
  lamaranId: number;
  lowonganId: number;
  judulLowongan: string;
}

export async function sebarkanNotifikasiLamaranBaru(
  input: InputNotifikasiLamaranBaru
): Promise<void> {
  const admin = createClientAdmin();

  // 1. Cari seluruh penerima yang berhak melihat data pelamar (super_admin & hcm)
  const { data: penerimaRows, error: penerimaErr } = await admin
    .from("profil")
    .select("id")
    .in("peran", ["super_admin", "hcm"]);

  if (penerimaErr || !penerimaRows || penerimaRows.length === 0) {
    return;
  }

  const penerimaIds = penerimaRows.map((p) => p.id);
  const dedupeKey = `lamaran:masuk:${input.lamaranId}`;
  const tautan = `/rekrutmen/pelamar/${input.lamaranId}`;

  // 2. Simpan ke tabel `notifikasi` (sumber kebenaran badge lonceng & Realtime in-app)
  // Memakai upsert ignoreDuplicates pada (penerima_id, dedupe_key) agar tidak pernah duplikat.
  const barisNotifikasi = penerimaIds.map((penerimaId) => ({
    penerima_id: penerimaId,
    dedupe_key: dedupeKey,
    tipe: "lamaran_baru",
    judul: "Lamaran Baru Masuk",
    pesan: `Ada 1 lamaran baru masuk untuk posisi ${input.judulLowongan}.`,
    tautan,
    metadata_json: {
      lamaran_id: input.lamaranId,
      lowongan_id: input.lowonganId,
    },
  }));

  const notifTable = admin.from("notifikasi" as never) as unknown as {
    upsert: (
      rows: unknown[],
      opts: { onConflict: string; ignoreDuplicates: boolean }
    ) => Promise<{ error: { code?: string; message?: string } | null }>;
  };

  const { error: notifErr } = await notifTable.upsert(barisNotifikasi, {
    onConflict: "penerima_id,dedupe_key",
    ignoreDuplicates: true,
  });

  if (notifErr && notifErr.code !== "42P01") {
    console.warn("Gagal menyimpan notifikasi in-app:", notifErr.message);
  }

  // 3. Kirim Web Push untuk tab tertutup / perangkat mobile (payload minimal TANPA PII)
  const { data: subRows, error: subErr } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, keys")
    .in("user_id", penerimaIds);

  if (subErr || !subRows || subRows.length === 0) {
    return;
  }

  const payloadMinimal = {
    title: "Lamaran Baru Masuk",
    body: "Ada 1 lamaran baru masuk. Buka Re:Form untuk meninjau.",
    url: tautan,
    icon: "/reform-192.png",
    tag: `lamaran-${input.lamaranId}`,
    dedupeKey,
    lamaranId: input.lamaranId,
    requireInteraction: false,
  };

  const langgananKedaluwarsa: string[] = [];

  await Promise.allSettled(
    subRows.map(async (row) => {
      const keysObj = row.keys as unknown as { p256dh?: string; auth?: string } | null;
      if (!row.endpoint || !keysObj?.p256dh || !keysObj?.auth) return;

      const langganan: LanggananPush = {
        id: row.id,
        endpoint: row.endpoint,
        keys: { p256dh: keysObj.p256dh, auth: keysObj.auth },
      };

      const hasil = await kirimWebPushSatu(langganan, payloadMinimal);
      if (hasil.kedaluwarsa && row.id) {
        langgananKedaluwarsa.push(row.id);
      }
    })
  );

  // Bersihkan otomatis subscription yang mati (HTTP 404/410)
  if (langgananKedaluwarsa.length > 0) {
    await admin
      .from("push_subscriptions")
      .delete()
      .in("id", langgananKedaluwarsa);
  }
}
