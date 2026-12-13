"use client";

/**
 * Kontrol status proses rekrutmen untuk seorang pelamar.
 */

import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ubahStatusLamaran } from "@/lib/actions/lamaran-hcm";
import { LABEL_STATUS_LAMARAN } from "@/lib/status";

export function AksiStatusLamaran({
  id,
  statusAwal,
}: {
  id: number;
  statusAwal: string;
}) {
  const [status, setStatus] = useState(statusAwal);
  const [isPending, startTransition] = useTransition();

  const handleUbah = (nilai: string | null) => {
    if (!nilai || nilai === status) return;

    const sebelumnya = status;
    setStatus(nilai);

    startTransition(async () => {
      const hasil = await ubahStatusLamaran(id, nilai);

      if (!hasil.berhasil) {
        setStatus(sebelumnya);
        toast.error(hasil.galat);
        return;
      }

      toast.success(hasil.pesan ?? "Status pelamar diperbarui.");
    });
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`status-lamaran-${id}`}>Status Proses</Label>
      <Select value={status} onValueChange={handleUbah} disabled={isPending}>
        <SelectTrigger id={`status-lamaran-${id}`} className="w-full">
          <SelectValue placeholder="Pilih status" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(LABEL_STATUS_LAMARAN).map(([nilai, label]) => (
            <SelectItem key={nilai} value={nilai}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isPending && (
        <p className="text-xs text-muted-foreground">Menyimpan perubahan...</p>
      )}
    </div>
  );
}
