"use client";

/**
 * Lonceng Notifikasi Real-Time:
 * - Sumber kebenaran in-app dari tabel `public.notifikasi` via Supabase Realtime (`postgres_changes`)
 * - Deduplikasi ketat berbasis `id` & `dedupe_key` agar tidak pernah duplikat/dobel toast
 * - Sinkronisasi status `dibaca_pada` lintas tab via Realtime UPDATE + BroadcastChannel
 * - Memancarkan sinyal `lamaran_baru` ke Daftar Pelamar agar muncul banner (anti race-condition paginasi)
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ExternalLink,
  Settings,
  Trash2,
  UserPlus,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { createClientBrowser } from "@/lib/supabase/browser";
import {
  kirimEventNotifikasi,
  langgananEventNotifikasi,
} from "@/lib/notifikasi/bus-klien";
import type { ItemNotifikasi } from "@/app/api/notifikasi/route";

interface LoncengNotifikasiProps {
  userId?: string | null;
  className?: string;
}

export function LoncengNotifikasi({
  userId,
  className,
}: LoncengNotifikasiProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [daftar, setDaftar] = useState<ItemNotifikasi[]>([]);
  const [belumDibaca, setBelumDibaca] = useState(0);
  const [sedangMuat, setSedangMuat] = useState(false);

  const dedupeTerlihatRef = useRef<Set<string>>(new Set());

  const ambilDataNotifikasi = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch("/api/notifikasi", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifikasi?: ItemNotifikasi[];
        belumDibaca?: number;
      };
      const items = data.notifikasi ?? [];
      for (const item of items) {
        dedupeTerlihatRef.current.add(item.id);
        if (item.dedupe_key) dedupeTerlihatRef.current.add(item.dedupe_key);
      }
      setDaftar(items);
      setBelumDibaca(data.belumDibaca ?? 0);
    } catch {
      // Abaikan kesalahan jaringan sementara
    }
  }, [userId]);

  const muatNotifikasi = useCallback(async () => {
    if (!userId) return;
    setSedangMuat(true);
    try {
      await ambilDataNotifikasi();
    } finally {
      setSedangMuat(false);
    }
  }, [userId, ambilDataNotifikasi]);

  useEffect(() => {
    if (!userId) return;
    let aktif = true;
    const jalankan = async () => {
      if (!aktif) return;
      await ambilDataNotifikasi();
    };
    void jalankan();
    return () => {
      aktif = false;
    };
  }, [userId, ambilDataNotifikasi]);

  // Langganan Supabase Realtime (INSERT & UPDATE) khusus penerima_id = userId
  useEffect(() => {
    if (!userId) return;

    const supabase = createClientBrowser();
    const channel = supabase
      .channel(`notifikasi:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifikasi",
          filter: `penerima_id=eq.${userId}`,
        },
        (payload) => {
          const baru = payload.new as ItemNotifikasi | undefined;
          if (!baru?.id) return;

          // Cegah duplikasi event (reconnect / dedupe_key sama)
          if (
            dedupeTerlihatRef.current.has(baru.id) ||
            (baru.dedupe_key && dedupeTerlihatRef.current.has(baru.dedupe_key))
          ) {
            return;
          }
          dedupeTerlihatRef.current.add(baru.id);
          if (baru.dedupe_key) dedupeTerlihatRef.current.add(baru.dedupe_key);

          setDaftar((prev) => [baru, ...prev].slice(0, 25));
          if (!baru.dibaca_pada) {
            setBelumDibaca((c) => c + 1);
          }

          // Beri sinyal ke halaman Pelamar (jika sedang dibuka) agar tampilkan banner muat ulang
          if (baru.tipe === "lamaran_baru") {
            const rawId = baru.metadata_json?.lamaran_id;
            const lamaranId =
              typeof rawId === "number" ? rawId : Number(rawId) || undefined;
            kirimEventNotifikasi({
              tipe: "lamaran_baru",
              lamaranId,
              dedupeKey: baru.dedupe_key || baru.id,
            });
          }

          // Tampilkan toast ringan hanya di tab yang sedang terlihat
          if (document.visibilityState === "visible") {
            toast.info(baru.judul, {
              id: baru.dedupe_key || baru.id,
              description: baru.pesan,
              action: baru.tautan
                ? {
                    label: "Lihat",
                    onClick: () => router.push(baru.tautan!),
                  }
                : undefined,
            });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifikasi",
          filter: `penerima_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as ItemNotifikasi | undefined;
          if (!updated?.id) return;
          setDaftar((prev) => {
            const ada = prev.find((n) => n.id === updated.id);
            if (!ada) return prev;
            const sebelumnyaBelum = !ada.dibaca_pada;
            const sekarangSudah = Boolean(updated.dibaca_pada);
            if (sebelumnyaBelum && sekarangSudah) {
              setBelumDibaca((c) => Math.max(0, c - 1));
            }
            return prev.map((n) => (n.id === updated.id ? updated : n));
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  // Sinkronisasi status baca antar-tab lewat BroadcastChannel
  useEffect(() => {
    if (!userId) return;
    return langgananEventNotifikasi((ev) => {
      if (ev.tipe === "baca_semua") {
        setDaftar((prev) =>
          prev.map((n) =>
            n.dibaca_pada ? n : { ...n, dibaca_pada: ev.dibacaPada }
          )
        );
        setBelumDibaca(0);
      } else if (ev.tipe === "baca_satu") {
        setDaftar((prev) => {
          const target = prev.find((n) => n.id === ev.id);
          if (target && !target.dibaca_pada) {
            setBelumDibaca((c) => Math.max(0, c - 1));
          }
          return prev.map((n) =>
            n.id === ev.id ? { ...n, dibaca_pada: ev.dibacaPada } : n
          );
        });
      } else if (ev.tipe === "hapus_satu") {
        setDaftar((prev) => {
          const target = prev.find((n) => n.id === ev.id);
          if (target && !target.dibaca_pada) {
            setBelumDibaca((c) => Math.max(0, c - 1));
          }
          return prev.filter((n) => n.id !== ev.id);
        });
      } else if (ev.tipe === "hapus_semua") {
        setDaftar([]);
        setBelumDibaca(0);
      }
    });
  }, [userId]);

  if (!userId) return null;

  const handleTandaiSatu = async (item: ItemNotifikasi) => {
    if (!item.dibaca_pada) {
      const sekarang = new Date().toISOString();
      setDaftar((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, dibaca_pada: sekarang } : n))
      );
      setBelumDibaca((c) => Math.max(0, c - 1));
      kirimEventNotifikasi({
        tipe: "baca_satu",
        id: item.id,
        dibacaPada: sekarang,
      });

      await fetch("/api/notifikasi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }

    if (item.tautan) {
      setOpen(false);
      router.push(item.tautan);
    }
  };

  const handleTandaiSemua = async () => {
    if (belumDibaca === 0) return;
    const sekarang = new Date().toISOString();
    setDaftar((prev) =>
      prev.map((n) => (n.dibaca_pada ? n : { ...n, dibaca_pada: sekarang }))
    );
    setBelumDibaca(0);
    kirimEventNotifikasi({ tipe: "baca_semua", dibacaPada: sekarang });

    await fetch("/api/notifikasi", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ semua: true }),
    }).catch(() => {});
  };

  const handleHapusSatu = async (
    e: React.MouseEvent,
    item: ItemNotifikasi
  ) => {
    e.stopPropagation();
    setDaftar((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.dibaca_pada) {
      setBelumDibaca((c) => Math.max(0, c - 1));
    }
    kirimEventNotifikasi({ tipe: "hapus_satu", id: item.id });

    const res = await fetch("/api/notifikasi", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    }).catch(() => null);

    if (!res?.ok) {
      toast.error("Gagal menghapus notifikasi.");
      void ambilDataNotifikasi();
    }
  };

  const handleHapusSemua = async () => {
    if (daftar.length === 0) return;
    setDaftar([]);
    setBelumDibaca(0);
    kirimEventNotifikasi({ tipe: "hapus_semua" });

    const res = await fetch("/api/notifikasi", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ semua: true }),
    }).catch(() => null);

    if (!res?.ok) {
      toast.error("Gagal menghapus semua notifikasi.");
      void ambilDataNotifikasi();
    } else {
      toast.success("Semua notifikasi dihapus.");
    }
  };

  const labelBadge = belumDibaca > 9 ? "9+" : String(belumDibaca);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) void muatNotifikasi();
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={
              belumDibaca > 0
                ? `Notifikasi (${belumDibaca} belum dibaca)`
                : "Notifikasi"
            }
            className={`relative ${className ?? ""}`}
          />
        }
      >
        <Bell className="size-4" />
        {belumDibaca > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-4 text-white shadow-sm">
            {labelBadge}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between border-b px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Notifikasi</span>
            {belumDibaca > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {belumDibaca} baru
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {belumDibaca > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={handleTandaiSemua}
                title="Tandai semua sudah dibaca"
              >
                <CheckCheck className="size-3.5" />
                Dibaca
              </Button>
            )}
            {daftar.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                onClick={handleHapusSemua}
                title="Hapus semua notifikasi"
              >
                <Trash2 className="size-3.5" />
                Hapus
              </Button>
            )}
          </div>
        </div>

        <div className="max-h-80 divide-y overflow-y-auto">
          {sedangMuat && daftar.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Memuat notifikasi...
            </p>
          ) : daftar.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-8 text-center">
              <Bell className="size-5 text-muted-foreground/50" />
              <p className="text-xs font-medium text-muted-foreground">
                Belum ada notifikasi
              </p>
              <p className="px-4 text-[11px] text-muted-foreground/80">
                Lamaran baru dan pembaruan penting akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            daftar.map((item) => {
              const belum = !item.dibaca_pada;
              const waktu = formatDistanceToNow(new Date(item.dibuat_di), {
                addSuffix: true,
                locale: localeId,
              });
              return (
                <div
                  key={item.id}
                  className={`group flex items-start gap-1 pr-2 transition-colors hover:bg-muted/60 ${
                    belum ? "bg-primary/[0.04]" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleTandaiSatu(item)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 py-2.5 pl-3.5 pr-1 text-left"
                  >
                    <div
                      className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${
                        belum
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <UserPlus className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            belum ? "font-semibold" : "font-medium"
                          }`}
                        >
                          {item.judul}
                        </p>
                        {belum && (
                          <span className="size-2 shrink-0 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {item.pesan}
                      </p>
                      <div className="flex items-center justify-between pt-0.5 text-[10px] text-muted-foreground/80">
                        <span>{waktu}</span>
                        {item.tautan && (
                          <span className="inline-flex items-center gap-0.5 text-primary">
                            Buka <ExternalLink className="size-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => void handleHapusSatu(e, item)}
                    title="Hapus notifikasi"
                    aria-label={`Hapus notifikasi ${item.judul}`}
                    className="mt-2.5 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/20 px-3.5 py-2">
          <Link
            href="/profil"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Settings className="size-3" />
            Pengaturan Web Push
          </Link>
          <Link
            href="/rekrutmen/pelamar"
            onClick={() => setOpen(false)}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            Lihat Pelamar
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
