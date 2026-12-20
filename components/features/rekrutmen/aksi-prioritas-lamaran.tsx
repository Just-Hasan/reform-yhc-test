"use client";

/**
 * Tombol bintang 1-klik untuk menandai/menghapus prioritas kandidat di halaman detail pelamar.
 */

import { useState, useTransition } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ubahPrioritasLamaran } from "@/lib/actions/lamaran-hcm";
import type { PrioritasKandidat } from "@/lib/status";

export function AksiPrioritasLamaran({
  id,
  prioritasAwal,
}: {
  id: number;
  prioritasAwal: PrioritasKandidat;
}) {
  const [adalahPrioritas, setAdalahPrioritas] = useState(
    prioritasAwal === "tinggi"
  );
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    const nilaiSebelumnya = adalahPrioritas;
    const targetBerikutnya = !adalahPrioritas;
    setAdalahPrioritas(targetBerikutnya);

    startTransition(async () => {
      const hasil = await ubahPrioritasLamaran(
        id,
        targetBerikutnya ? "tinggi" : "normal"
      );
      if (!hasil.berhasil) {
        setAdalahPrioritas(nilaiSebelumnya);
        toast.error(hasil.galat);
        return;
      }
      toast.success(
        targetBerikutnya
          ? "Kandidat ditandai sebagai Prioritas."
          : "Tanda prioritas kandidat dihapus."
      );
    });
  };

  return (
    <Button
      type="button"
      variant={adalahPrioritas ? "secondary" : "outline"}
      size="sm"
      disabled={isPending}
      onClick={handleToggle}
      aria-pressed={adalahPrioritas}
      className={
        adalahPrioritas
          ? "border border-amber-400/60 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
          : ""
      }
    >
      {isPending ? (
        <Loader2 className="mr-1.5 size-4 animate-spin" />
      ) : (
        <Star
          className={`mr-1.5 size-4 ${adalahPrioritas ? "fill-amber-400 text-amber-500" : ""}`}
        />
      )}
      {adalahPrioritas ? "Prioritas" : "Tandai Prioritas"}
    </Button>
  );
}
