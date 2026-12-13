"use client";

/**
 * Kolom tindakan dengan dropdown menu
 */

import { useRouter } from "next/navigation";
import { MoreHorizontal, Eye, Pencil, Copy, Send, X, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { toast } from "sonner";
import type { StatusLowongan } from "@/lib/schemas/rekrutmen";

interface KolomTindakanProps {
  id: number;
  judul: string;
  status: StatusLowongan;
  onLihat?: () => void;
  onUbah?: () => void;
  onDuplikat?: () => void;
  onTerbitkan?: () => void;
  onTutup?: () => void;
  onBukaKembali?: () => void;
  onHapus?: () => void;
  isLoading?: boolean;
}

export function KolomTindakan({
  id,
  judul,
  status,
  onLihat,
  onUbah,
  onDuplikat,
  onTerbitkan,
  onTutup,
  onBukaKembali,
  onHapus,
  isLoading,
}: KolomTindakanProps) {
  const router = useRouter();
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);

  const handleLihat = () => {
    if (onLihat) onLihat();
    else router.push(`/rekrutmen/lowongan/${id}`);
  };

  const handleUbah = () => {
    if (onUbah) onUbah();
    else router.push(`/rekrutmen/lowongan/${id}/ubah`);
  };

  const handleHapusConfirm = () => {
    setHapusDialogOpen(false);
    onHapus?.();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" disabled={isLoading} />}>
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {/* Lihat */}
          <DropdownMenuItem onClick={handleLihat}>
            <Eye className="size-4 mr-2" />
            Lihat
          </DropdownMenuItem>

          {/* Ubah */}
          <DropdownMenuItem onClick={handleUbah}>
            <Pencil className="size-4 mr-2" />
            Ubah
          </DropdownMenuItem>

          {/* Duplikat */}
          <DropdownMenuItem onClick={onDuplikat}>
            <Copy className="size-4 mr-2" />
            Duplikat
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          {/* Terbitkan (hanya untuk draft) */}
          {status === "draft" && onTerbitkan && (
            <DropdownMenuItem onClick={onTerbitkan} className="text-green-600">
              <Send className="size-4 mr-2" />
              Terbitkan
            </DropdownMenuItem>
          )}

          {/* Tutup (hanya untuk terbit) */}
          {status === "terbit" && onTutup && (
            <DropdownMenuItem onClick={onTutup} className="text-orange-600">
              <X className="size-4 mr-2" />
              Tutup
            </DropdownMenuItem>
          )}

          {/* Buka Kembali (hanya untuk ditutup) */}
          {status === "ditutup" && onBukaKembali && (
            <DropdownMenuItem onClick={onBukaKembali} className="text-blue-600">
              <RotateCcw className="size-4 mr-2" />
              Buka Kembali
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          {/* Hapus */}
          <DropdownMenuItem
            onClick={() => onHapus?.()}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="size-4 mr-2" />
            Hapus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialog Konfirmasi Hapus */}
      <AlertDialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Lowongan</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus lowongan &quot;{judul}&quot;? Tindakan ini
              tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleHapusConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
