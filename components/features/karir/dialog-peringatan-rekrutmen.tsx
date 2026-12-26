"use client";

/**
 * Popup Informasi Resmi Rekrutmen (Anti-Pungli & Portal Tersentralisasi).
 * Tampil otomatis sekali per sesi browser saat pengunjung mengakses halaman `/karir*`.
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NAMA_ORGANISASI } from "@/lib/label-karir";

const SESSION_KEY = "yhc_karir_notice_ack_v1";

export function DialogPeringatanRekrutmen() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const diHalamanKarir = pathname === "/karir" || pathname.startsWith("/karir/");

  useEffect(() => {
    if (!diHalamanKarir || typeof window === "undefined") return;
    try {
      const sudahLihat = window.sessionStorage.getItem(SESSION_KEY);
      if (!sudahLihat) {
        const timer = setTimeout(() => setOpen(true), 250);
        return () => clearTimeout(timer);
      }
    } catch {
      // Abaikan bila sessionStorage dibatasi
    }
  }, [diHalamanKarir]);

  const handleTutup = () => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Abaikan
    }
    setOpen(false);
  };

  if (!diHalamanKarir) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) handleTutup();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="space-y-2">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <ShieldAlert className="size-3.5" />
            Informasi Resmi Rekrutmen
          </div>
          <DialogTitle className="text-lg leading-snug">
            Rekrutmen {NAMA_ORGANISASI} Tidak Dipungut Biaya
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Mohon perhatikan ketentuan resmi berikut sebelum mengirimkan lamaran
            Anda:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1 text-sm">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-semibold text-foreground">
                100% Gratis — Tanpa Pungutan Biaya Apa Pun
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Seluruh proses pendaftaran, seleksi berkas, tes tertulis,
                psikotest, wawancara, hingga penerimaan kerja{" "}
                <strong>tidak dipungut biaya apa pun</strong> (tidak ada biaya
                administrasi, transportasi, akomodasi, maupun penggantian tiket).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border bg-muted/40 p-3">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-foreground">
                Tersentralisasi Resmi di Portal Karier Ini
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Pengiriman lamaran, pengunggahan hasil tes online, dan pelacakan
                status rekrutmen hanya dilakukan secara terpusat melalui portal
                resmi ini. Harap waspada terhadap segala bentuk penipuan yang
                mengatasnamakan {NAMA_ORGANISASI}.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={handleTutup} className="w-full sm:w-auto">
            Saya Mengerti &amp; Lanjutkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
