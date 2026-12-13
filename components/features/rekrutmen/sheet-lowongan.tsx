"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { FormLowongan } from "./form-lowongan";
import type { JobPostingDomain } from "@/lib/mappers/job-posting.mapper";

interface SheetLowonganProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lowongan?: JobPostingDomain | null;
  onSuccess?: () => void;
}

export function SheetLowongan({
  open,
  onOpenChange,
  lowongan,
  onSuccess,
}: SheetLowonganProps) {
  const isNew = !lowongan;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:sm:max-w-3xl"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>
            {isNew ? "Buat Lowongan Baru" : "Ubah Lowongan"}
          </SheetTitle>
          <SheetDescription>
            {isNew
              ? "Lengkapi informasi posisi lalu simpan sebagai draft atau terbitkan langsung ke halaman Karir."
              : `Memperbarui posisi: ${lowongan.judul}`}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {open && (
            <FormLowongan
              key={lowongan?.id ?? "baru"}
              lowongan={lowongan ?? undefined}
              isNew={isNew}
              embedded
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
