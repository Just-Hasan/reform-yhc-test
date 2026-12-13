"use client";

/**

* Dialog generik untuk memilih scope edit/hapus item berulang
 * Dipakai oleh komponen kegiatan dan bisa dipakai untuk pekerjaan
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

export type ScopeOpsi = "hanya_ini" | "ini_dan_seterusnya" | "semua";

export interface DialogScopeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nama: string;
  /** Deprecated: tidak dipakai lagi, dialog tetap tampil jika opsi tidak kosong */
  isBerulang?: boolean;
  /** Judul dialog, default "Item Berulang" */
  judul?: string;
  /** Opsi yang tampil. Default: semua tiga opsi */
  opsi?: ScopeOpsi[];
  /** Teks peringatan tambahan */
  peringatan?: React.ReactNode;
  onScopeChange: (scope: ScopeOpsi) => void;
}

const DEFAULT_OPSI: ScopeOpsi[] = ["hanya_ini", "ini_dan_seterusnya", "semua"];

const DESKRIPSI_OPSI: Record<ScopeOpsi, { judul: string; deskripsi: string }> = {
  hanya_ini: {
    judul: "Hanya ini",
    deskripsi: "Mengubah/menghapus hanya kejadian pada tanggal tertentu. Kejadian lain tetap ada.",
  },
  ini_dan_seterusnya: {
    judul: "Ini dan seterusnya",
    deskripsi: "Mengubah/menghapus kejadian ini dan semua kejadian di masa depan. Kejadian lampau tetap utuh.",
  },
  semua: {
    judul: "Semua",
    deskripsi: "Mengubah/menghapus semua kejadian termasuk yang sudah lewat.",
  },
};

export function DialogScope({
  open,
  onOpenChange,
  nama,
  isBerulang: _isBerulang,
  judul = "Item Berulang",
  opsi = DEFAULT_OPSI,
  peringatan,
  onScopeChange,
}: DialogScopeProps) {
  if (opsi.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-500" />
            {judul}
          </DialogTitle>
          <DialogDescription>
            &quot;{nama}&quot; adalah item berulang. Pilih cakupan perubahan:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          {peringatan && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              {peringatan}
            </div>
          )}

          {opsi.map((scope) => {
            const { judul: judulOpsi, deskripsi } = DESKRIPSI_OPSI[scope];
            const isSemua = scope === "semua";

            return (
              <Button
                key={scope}
                variant="outline"
                className="w-full justify-start text-left h-auto py-3"
                onClick={() => {
                  onScopeChange(scope);
                  onOpenChange(false);
                }}
              >
                <div>
                  <p className="font-medium">
                    {judulOpsi}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {deskripsi}
                  </p>
                </div>
              </Button>
            );
          })}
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
