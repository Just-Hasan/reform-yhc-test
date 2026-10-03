"use client";

/**
 * Dialog untuk memilih scope edit/hapus kegiatan berulang
 */

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";

interface DialogScopeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nama: string;
  isBerulang: boolean;
  onScopeChange: (scope: "hanya_ini" | "ini_dan_seterusnya" | "semua") => void;
}

export function DialogScope({
  open,
  onOpenChange,
  nama,
  isBerulang,
  onScopeChange,
}: DialogScopeProps) {
  if (!isBerulang) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-500" />
            Kegiatan Berulang
          </DialogTitle>
          <DialogDescription>
            &quot;{nama}&quot; adalah kegiatan berulang. Pilih cakupan perubahan:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          <Button
            variant="outline"
            className="w-full justify-start text-left h-auto py-3"
            onClick={() => {
              onScopeChange("hanya_ini");
              onOpenChange(false);
            }}
          >
            <div>
              <p className="font-medium">Hanya kegiatan ini</p>
              <p className="text-xs text-muted-foreground">
                Mengubah/menghapus hanya kejadian pada tanggal tertentu. Kejdian lain tetap
                ada.
              </p>
            </div>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start text-left h-auto py-3"
            onClick={() => {
              onScopeChange("ini_dan_seterusnya");
              onOpenChange(false);
            }}
          >
            <div>
              <p className="font-medium">Kegiatan ini dan seterusnya</p>
              <p className="text-xs text-muted-foreground">
                Mengubah/menghapus kejadian ini dan semua kejadian di masa depan. Kejadian
                lampau tetap utuh.
              </p>
            </div>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start text-left h-auto py-3 border-destructive text-destructive hover:bg-destructive/10"
            onClick={() => {
              onScopeChange("semua");
              onOpenChange(false);
            }}
          >
            <div>
              <p className="font-medium">Semua kegiatan</p>
              <p className="text-xs text-muted-foreground">
                Mengubah/menghapus semua kejadian termasuk yang sudah lewat.
              </p>
            </div>
          </Button>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
