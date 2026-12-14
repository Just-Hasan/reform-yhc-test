"use client";

/**
 * Tombol cepat "Hubungi WhatsApp" untuk halaman Detail Pelamar (/rekrutmen/pelamar/[id]).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DialogWhatsappPelamar,
  type PenerimaWhatsappPelamar,
} from "./dialog-whatsapp-pelamar";

export function TombolWhatsappPelamar({
  pelamar,
}: {
  pelamar: PenerimaWhatsappPelamar;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
        onClick={() => setBuka(true)}
      >
        <MessageCircle className="mr-1.5 size-4" />
        Hubungi WhatsApp
      </Button>

      <DialogWhatsappPelamar
        open={buka}
        onOpenChange={setBuka}
        pelamar={[pelamar]}
        onSelesaiKirim={() => router.refresh()}
      />
    </>
  );
}
