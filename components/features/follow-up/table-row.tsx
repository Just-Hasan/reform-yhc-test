"use client";

/**
 * Baris tabel To-Do List (mendukung quick status change bagi pemilik).
 */

import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Eye,
  Globe,
  Lock,
  MoreHorizontal,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  LABEL_STATUS_TODO,
  pecahNamaPic,
  STATUS_TODO,
  type StatusTodo,
  type TodoItemRingkas,
} from "@/lib/schemas/follow-up";
import { formatTanggalSingkat } from "@/lib/tanggal";
import { KELAS_PRIORITAS_TODO, KELAS_STATUS_TODO } from "./card";

interface FollowUpTableRowProps {
  item: TodoItemRingkas;
  hariIniWita: string;
  isOwner: boolean;
  onUbahStatus?: (statusBaru: StatusTodo) => void;
  onHapus?: () => void;
  onUbahVisibilitas?: () => void;
}

export function FollowUpTableRow({
  item,
  hariIniWita,
  isOwner,
  onUbahStatus,
  onHapus,
  onUbahVisibilitas,
}: FollowUpTableRowProps) {
  const isPrivate = item.visibilitas === "pribadi";
  const terlewat = apakahTodoTerlewat(item.tenggat, item.status, hariIniWita);
  const judulTampil =
    item.judul || item.ringkasan.substring(0, 60) || "Tanpa judul";
  const daftarPic = pecahNamaPic(item.pic_nama);

  return (
    <TableRow className={terlewat ? "bg-destructive/[0.03]" : undefined}>
      <TableCell className="max-w-[280px]">
        <Link
          href={`/follow-up/${item.id}`}
          className="line-clamp-2 font-medium hover:text-primary hover:underline"
        >
          {judulTampil}
        </Link>
        {!isOwner && item.profil?.nama && (
          <p className="text-[11px] text-muted-foreground">
            oleh {item.profil.nama}
          </p>
        )}
      </TableCell>

      <TableCell>
        {isOwner && onUbahStatus ? (
          <Select
            value={item.status}
            onValueChange={(v) => v && onUbahStatus(v as StatusTodo)}
          >
            <SelectTrigger className="h-7 w-[145px] text-xs">
              <SelectValue>
                {(val: string | null) =>
                  val
                    ? (LABEL_STATUS_TODO[val as StatusTodo] ?? val)
                    : "Status"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {STATUS_TODO.map((st) => (
                <SelectItem key={st} value={st}>
                  {LABEL_STATUS_TODO[st]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${KELAS_STATUS_TODO[item.status] ?? ""}`}
          >
            {LABEL_STATUS_TODO[item.status] ?? item.status}
          </span>
        )}
      </TableCell>

      <TableCell>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${KELAS_PRIORITAS_TODO[item.prioritas] ?? ""}`}
        >
          {LABEL_PRIORITAS_TODO[item.prioritas] ?? item.prioritas}
        </span>
      </TableCell>

      <TableCell className="max-w-[220px] text-xs">
        {daftarPic.length > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1"
            title={daftarPic.join(", ")}
          >
            {daftarPic.slice(0, 2).map((nama) => (
              <Badge
                key={nama}
                variant="secondary"
                className="max-w-[130px] truncate px-1.5 py-0 text-[11px] font-normal"
              >
                {nama}
              </Badge>
            ))}
            {daftarPic.length > 2 && (
              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                +{daftarPic.length - 2}
              </Badge>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>

      <TableCell className="text-xs">
        {item.tenggat ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 ${
                terlewat
                  ? "font-semibold text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              <Calendar className="size-3" />
              {formatTanggalSingkat(item.tenggat)}
            </span>
            {terlewat && (
              <Badge variant="destructive" className="gap-0.5 text-[10px]">
                <AlertTriangle className="size-2.5" />
                Terlewat
              </Badge>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>

      <TableCell>
        <Badge
          variant={isPrivate ? "secondary" : "outline"}
          className="gap-1 text-[11px]"
        >
          {isPrivate ? (
            <Lock className="size-3" />
          ) : (
            <Globe className="size-3" />
          )}
          {isPrivate ? "Pribadi" : "Publik"}
        </Badge>
      </TableCell>

      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-xs" />}
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              render={
                <Link
                  href={`/follow-up/${item.id}`}
                  className="flex cursor-pointer items-center"
                />
              }
            >
              <Eye className="mr-2 size-4" />
              Buka Dokumen
            </DropdownMenuItem>

            {isOwner && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onUbahVisibilitas}>
                  {isPrivate ? (
                    <>
                      <Globe className="mr-2 size-4" />
                      Jadikan Publik
                    </>
                  ) : (
                    <>
                      <Lock className="mr-2 size-4" />
                      Jadikan Pribadi
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onHapus}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 size-4" />
                  Hapus
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
