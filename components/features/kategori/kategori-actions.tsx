"use client";

/**
 * Menu aksi (Edit / Hapus) untuk satu kartu kategori.
 *
 * State dialog dipegang di sini, dan dialog dirender sebagai sibling
 * DropdownMenu (BUKAN anak DropdownMenuContent). Dengan begitu dialog
 * tidak ikut ter-unmount saat menu menutup, dan fokus/keyboard menu
 * tidak bentrok dengan input di dalam dialog.
 */

import { useState } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FormDialog, DeleteDialog } from "@/components/features/kategori/dialog-kategori";
import type { Kategori } from "@/lib/schemas/kategori";

interface KategoriActionsProps {
  kategori: Kategori;
  onSuccess?: () => void;
}

export function KategoriActions({ kategori, onSuccess }: KategoriActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [hapusOpen, setHapusOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Aksi untuk kategori ${kategori.nama}`}
            >
              <MoreVertical className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          {/* Base UI: menu otomatis menutup saat item diklik */}
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 size-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setHapusOpen(true)}
          >
            <Trash2 className="mr-2 size-4" />
            Hapus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Di luar DropdownMenuContent */}
      <FormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        kategori={kategori}
        mode="edit"
        onSuccess={onSuccess}
      />
      <DeleteDialog
        open={hapusOpen}
        onOpenChange={setHapusOpen}
        kategori={kategori}
        onSuccess={onSuccess}
      />
    </>
  );
}