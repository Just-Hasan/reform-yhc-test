"use client";

/**
 * Row untuk menampilkan catatan follow-up di mode tabel
 */

import Link from "next/link";
import { TableCell, TableRow } from "@/components/ui/table";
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
  Lock,
  Globe,
  Calendar,
  Eye,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface FollowUpTableRowProps {
  id: string;
  judul: string | null;
  ringkasan: string;
  visibilitas: string;
  pemilik_id: string;
  diperbarui_di: string;
  namaPemilik?: string;
  isOwner?: boolean;
  onHapus?: () => void;
  onUbahVisibilitas?: () => void;
}

export function FollowUpTableRow({
  id,
  judul,
  ringkasan,
  visibilitas,
  diperbarui_di,
  namaPemilik,
  isOwner,
  onHapus,
  onUbahVisibilitas,
}: FollowUpTableRowProps) {
  const isPrivate = visibilitas === "pribadi";
  const waktu = new Date(diperbarui_di);
  const waktuFormat = formatDistanceToNow(waktu, { addSuffix: true });

  // Tentukan Judul yang ditampilkan
  const judulTampil = judul || ringkasan.substring(0, 50) || "Tanpa judul";

  return (
    <TableRow>
      <TableCell className="max-w-[300px]">
        <Link
          href={`/follow-up/${id}`}
          className="font-medium hover:underline line-clamp-2"
        >
          {judulTampil}
        </Link>
      </TableCell>
      <TableCell>
        {namaPemilik && !isOwner ? (
          <span className="text-sm">{namaPemilik}</span>
        ) : (
          <Badge variant="outline" className="text-xs">
            {isOwner ? "Saya" : "-"}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <Badge variant={isPrivate ? "secondary" : "outline"} className="text-xs gap-1">
          {isPrivate ? (
            <Lock className="size-3" />
          ) : (
            <Globe className="size-3" />
          )}
          {isPrivate ? "Pribadi" : "Publik"}
        </Badge>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        <div className="flex items-center gap-1">
          <Calendar className="size-3" />
          {waktuFormat}
        </div>
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem render={<Link href={`/follow-up/${id}`} className="flex items-center cursor-pointer" />}>
              <Eye className="size-4 mr-2" />
              Buka
            </DropdownMenuItem>

            {isOwner && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onUbahVisibilitas}>
                  {isPrivate ? (
                    <>
                      <Globe className="size-4 mr-2" />
                      Jadikan Publik
                    </>
                  ) : (
                    <>
                      <Lock className="size-4 mr-2" />
                      Jadikan Pribadi
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onHapus} className="text-destructive">
                  <Trash2 className="size-4 mr-2" />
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
