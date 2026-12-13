"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FormulirPekerjaan } from "./formulir-pekerjaan";

interface SheetBuatPekerjaanProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kategori: Array<{ id: number; nama: string }>;
  pengguna: Array<{ id: string; nama: string }>;
  currentUserId?: string;
  onSuccess?: () => void;
}

export function SheetBuatPekerjaan({
  open,
  onOpenChange,
  kategori,
  pengguna,
  currentUserId,
  onSuccess,
}: SheetBuatPekerjaanProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:sm:max-w-2xl"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Pekerjaan Baru</SheetTitle>
          <SheetDescription>
            Catat pekerjaan harian, proyek bertahap, atau kolaborasi baru.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {open && (
            <FormulirPekerjaan
              kategori={kategori}
              pengguna={pengguna}
              currentUserId={currentUserId}
              onSuccess={() => {
                onOpenChange(false);
                onSuccess?.();
              }}
              onCancel={() => onOpenChange(false)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
