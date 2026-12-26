/**
 * Cron & Trigger Pengingat To-Do / Schedule ke seluruh PIC via:
 * 1. In-App Notification (`public.notifikasi`, Realtime lonceng)
 * 2. Web Push Background (`public.push_subscriptions`, RFC 8291/8292)
 *
 * Hanya PIC yang telah mengaktifkan Web Push di perangkatnya yang akan menerima
 * push browser/HP; namun seluruh PIC tetap menerima notifikasi In-App di lonceng.
 *
 * Keamanan:
 * - `GET`: Dilindungi header `Authorization: Bearer <CRON_SECRET>` (dipanggil Vercel Cron / Supabase pg_cron).
 * - `POST`: Dapat dipanggil pengguna terautentikasi untuk menjalankan pemeriksaan pengingat jatuh tempo secara manual.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClientAdmin } from "@/lib/supabase/admin";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import { kirimWebPushSatu, type LanggananPush } from "@/lib/notifikasi/web-push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface BarisTodoReminder {
  id: string;
  judul: string | null;
  pemilik_id: string;
  pic_id: string | null;
  pic_ids: string[] | null;
  tanggal_mulai: string | null;
  tenggat: string | null;
  waktu_mulai: string | null;
  remind_at: string;
}

async function prosesPengingatJatuhTempo(): Promise<{
  diproses: number;
  notifikasiInApp: number;
  webPushTerkirim: number;
  langgananDibersihkan: number;
}> {
  const admin = createClientAdmin();
  const sekarangIso = new Date().toISOString();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rows, error } = await (admin as any)
    .from("follow_up")
    .select(
      "id, judul, pemilik_id, pic_id, pic_ids, tanggal_mulai, tenggat, waktu_mulai, remind_at"
    )
    .neq("status", "selesai")
    .is("reminder_terkirim_pada", null)
    .not("remind_at", "is", null)
    .lte("remind_at", sekarangIso)
    .limit(50);

  if (error || !Array.isArray(rows) || rows.length === 0) {
    return {
      diproses: 0,
      notifikasiInApp: 0,
      webPushTerkirim: 0,
      langgananDibersihkan: 0,
    };
  }

  const daftar = rows as BarisTodoReminder[];
  let notifikasiInApp = 0;
  let webPushTerkirim = 0;
  const langgananKedaluwarsa = new Set<string>();

  for (const todo of daftar) {
    // Penerima: seluruh PIC (pic_ids + pic_id); fallback ke pemilik bila belum ada PIC
    const penerimaSet = new Set<string>();
    if (Array.isArray(todo.pic_ids)) {
      for (const uid of todo.pic_ids) {
        if (typeof uid === "string" && uid) penerimaSet.add(uid);
      }
    }
    if (todo.pic_id) penerimaSet.add(todo.pic_id);
    if (penerimaSet.size === 0 && todo.pemilik_id) {
      penerimaSet.add(todo.pemilik_id);
    }

    const penerimaIds = Array.from(penerimaSet);
    if (penerimaIds.length === 0) continue;

    const namaTugas = (todo.judul?.trim() || "Tugas To-Do").slice(0, 120);
    const tanggalInfo = todo.tanggal_mulai || todo.tenggat || "";
    const jamInfo = todo.waktu_mulai ? ` pukul ${todo.waktu_mulai} WITA` : "";
    const dedupeKey = `todo:remind:${todo.id}:${todo.remind_at}`;
    const pesan = tanggalInfo
      ? `Pengingat tugas "${namaTugas}" dijadwalkan pada ${tanggalInfo}${jamInfo}.`
      : `Pengingat tugas "${namaTugas}".`;

    // 1. Insert In-App notification (idempoten)
    const barisNotif = penerimaIds.map((penerimaId) => ({
      penerima_id: penerimaId,
      dedupe_key: dedupeKey,
      tipe: "sistem",
      judul: "Pengingat To-Do",
      pesan: pesan.slice(0, 480),
      tautan: "/follow-up",
      metadata_json: {
        follow_up_id: todo.id,
        remind_at: todo.remind_at,
      },
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: notifErr } = await (admin as any)
      .from("notifikasi")
      .upsert(barisNotif, {
        onConflict: "penerima_id,dedupe_key",
        ignoreDuplicates: true,
      });

    if (!notifErr) {
      notifikasiInApp += barisNotif.length;
    }

    // 2. Kirim Web Push ke PIC yang mengaktifkan Web Push
    const { data: subRows } = await admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, keys")
      .in("user_id", penerimaIds);

    if (subRows && subRows.length > 0) {
      const payloadPush = {
        title: "Pengingat To-Do",
        body: pesan.slice(0, 180),
        url: "/follow-up",
        icon: "/reform-192.png",
        tag: `todo-${todo.id}`,
        dedupeKey,
        requireInteraction: true,
      };

      await Promise.allSettled(
        subRows.map(async (row) => {
          const keysObj = row.keys as unknown as {
            p256dh?: string;
            auth?: string;
          } | null;
          if (!row.endpoint || !keysObj?.p256dh || !keysObj?.auth) return;

          const langganan: LanggananPush = {
            id: row.id,
            endpoint: row.endpoint,
            keys: { p256dh: keysObj.p256dh, auth: keysObj.auth },
          };

          const hasil = await kirimWebPushSatu(langganan, payloadPush);
          if (hasil.berhasil) {
            webPushTerkirim += 1;
          }
          if (hasil.kedaluwarsa && row.id) {
            langgananKedaluwarsa.add(row.id);
          }
        })
      );
    }

    // 3. Tandai pengingat sudah terkirim agar tidak dobel
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin as any)
      .from("follow_up")
      .update({ reminder_terkirim_pada: sekarangIso })
      .eq("id", todo.id);
  }

  if (langgananKedaluwarsa.size > 0) {
    await admin
      .from("push_subscriptions")
      .delete()
      .in("id", Array.from(langgananKedaluwarsa));
  }

  return {
    diproses: daftar.length,
    notifikasiInApp,
    webPushTerkirim,
    langgananDibersihkan: langgananKedaluwarsa.size,
  };
}

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { galat: "Tidak diizinkan menjalankan cron pengingat." },
      { status: 401 }
    );
  }

  const hasil = await prosesPengingatJatuhTempo();
  return NextResponse.json({ berhasil: true, ...hasil });
}

export async function POST() {
  const profil = await ambilProfilSaya();
  if (!profil) {
    return NextResponse.json({ galat: "Harus masuk terlebih dahulu." }, { status: 401 });
  }

  const hasil = await prosesPengingatJatuhTempo();
  return NextResponse.json({ berhasil: true, ...hasil });
}
