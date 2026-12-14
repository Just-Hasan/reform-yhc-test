"use client";

/**
 * Card To-Do List pada tampilan grid.
 * Menampilkan Status, Prioritas, PIC, Tenggat, indikator Terlewat, dan Visibilitas.
 */

import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Globe,
  Lock,
  Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  LABEL_STATUS_TODO,
  pecahNamaPic,
  type TodoItemRingkas,
} from "@/lib/schemas/follow-up";
import { formatTanggalSingkat } from "@/lib/tanggal";

export const KELAS_STATUS_TODO: Record<string, string> = {
  belum_mulai:
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  sedang_berjalan:
    "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  selesai:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
};

export const KELAS_PRIORITAS_TODO: Record<string, string> = {
  high: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  medium:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  perlu_follow_up:
    "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
};

interface FollowUpCardProps {
  item: TodoItemRingkas;
  hariIniWita: string;
  isOwner: boolean;
}

export function FollowUpCard({
  item,
  hariIniWita,
  isOwner,
}: FollowUpCardProps) {
  const isPrivate = item.visibilitas === "pribadi";
  const terlewat = apakahTodoTerlewat(item.tenggat, item.status, hariIniWita);
  const waktuFormat = formatDistanceToNow(new Date(item.diperbarui_di), {
    addSuffix: true,
    locale: localeId,
  });

  const judulTampil =
    item.judul || item.ringkasan.substring(0, 60) || "Tanpa judul";
  const daftarPic = pecahNamaPic(item.pic_nama);

  return (
    <Link href={`/follow-up/${item.id}`} className="block h-full">
      <Card
        className={`flex h-full flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md ${
          terlewat ? "border-destructive/50" : ""
        }`}
      >
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center gap-1.5 pb-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${KELAS_STATUS_TODO[item.status] ?? ""}`}
            >
              {LABEL_STATUS_TODO[item.status] ?? item.status}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${KELAS_PRIORITAS_TODO[item.prioritas] ?? ""}`}
            >
              {LABEL_PRIORITAS_TODO[item.prioritas] ?? item.prioritas}
            </span>
            {terlewat && (
              <Badge variant="destructive" className="gap-1 text-[10px]">
                <AlertTriangle className="size-2.5" />
                Terlewat
              </Badge>
            )}
          </div>

          <div className="flex items-start gap-2">
            {isPrivate ? (
              <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <Globe className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <CardTitle className="line-clamp-2 text-base font-semibold leading-snug">
              {judulTampil}
            </CardTitle>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-0">
          {item.ringkasan && (
            <CardDescription className="line-clamp-2 text-xs">
              {item.ringkasan}
            </CardDescription>
          )}

          <div className="space-y-1.5 border-t pt-2.5 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex min-w-0 flex-wrap items-center gap-1"
                title={daftarPic.length > 0 ? daftarPic.join(", ") : undefined}
              >
                <Users className="size-3 shrink-0" />
                {daftarPic.length === 0 ? (
                  <span>Belum ditentukan</span>
                ) : (
                  <>
                    {daftarPic.slice(0, 2).map((nama) => (
                      <Badge
                        key={nama}
                        variant="secondary"
                        className="max-w-[120px] truncate px-1.5 py-0 text-[10px] font-medium"
                      >
                        {nama}
                      </Badge>
                    ))}
                    {daftarPic.length > 2 && (
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        +{daftarPic.length - 2}
                      </Badge>
                    )}
                  </>
                )}
              </div>
              {item.tenggat && (
                <span
                  className={`inline-flex items-center gap-1 ${
                    terlewat
                      ? "font-semibold text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  <Calendar className="size-3 shrink-0" />
                  {formatTanggalSingkat(item.tenggat)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 shrink-0" />
                {waktuFormat}
              </span>
              <span>
                {isOwner
                  ? isPrivate
                    ? "Pribadi"
                    : "Publik • Saya"
                  : `oleh ${item.profil?.nama || "Tim"}`}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
