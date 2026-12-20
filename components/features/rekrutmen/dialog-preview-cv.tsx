"use client";

/**
 * Dialog Quick View CV langsung dari kartu pelamar.
 * Memuat PDF melalui Route Handler terautentikasi `/api/rekrutmen/pelamar/[id]/cv`
 * (tanpa mengekspos URL bucket privat & tanpa cache publik).
 */

import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, FileText, Loader2, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  KELAS_STATUS_LAMARAN,
  LABEL_STATUS_LAMARAN,
} from "@/lib/status";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

interface DialogPreviewCvProps {
  pelamar: BarisLamaran | null;
  onOpenChange: (open: boolean) => void;
}

export function DialogPreviewCv({
  pelamar,
  onOpenChange,
}: DialogPreviewCvProps) {
  const [loadedId, setLoadedId] = useState<number | null>(null);

  const open = pelamar !== null;
  const urlPreview = pelamar ? `/api/rekrutmen/pelamar/${pelamar.id}/cv` : null;
  const urlUnduh = pelamar
    ? `/api/rekrutmen/pelamar/${pelamar.id}/cv?unduh=1`
    : null;
  const sedangMuat = Boolean(pelamar && loadedId !== pelamar.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] max-w-4xl flex-col gap-3 p-4 sm:max-w-4xl sm:p-5">
        {pelamar && (
          <>
            <DialogHeader className="shrink-0 space-y-1.5 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="flex items-center gap-2 text-base">
                  <FileText className="size-4 text-primary" />
                  CV — {pelamar.nama}
                </DialogTitle>
                <span
                  className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium ${KELAS_STATUS_LAMARAN[pelamar.status] ?? "bg-muted text-muted-foreground"}`}
                >
                  {LABEL_STATUS_LAMARAN[pelamar.status] ?? pelamar.status}
                </span>
                {pelamar.prioritas === "tinggi" && (
                  <span className="inline-flex h-5 items-center gap-1 rounded-full bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Star className="size-2.5 fill-amber-400 text-amber-500" />
                    Prioritas
                  </span>
                )}
              </div>
              <DialogDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {pelamar.judulLowongan} • {pelamar.email}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {urlPreview && (
                    <Button
                      variant="outline"
                      size="xs"
                      nativeButton={false}
                      render={
                        <a
                          href={urlPreview}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                    >
                      <ExternalLink className="mr-1 size-3" />
                      Tab Baru
                    </Button>
                  )}
                  {urlUnduh && (
                    <Button
                      variant="outline"
                      size="xs"
                      nativeButton={false}
                      render={<a href={urlUnduh} download />}
                    >
                      <Download className="mr-1 size-3" />
                      Unduh PDF
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="xs"
                    nativeButton={false}
                    render={
                      <Link
                        href={`/rekrutmen/pelamar/${pelamar.id}`}
                        onClick={() => onOpenChange(false)}
                      />
                    }
                  >
                    Detail Pelamar
                  </Button>
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="relative flex-1 overflow-hidden rounded-lg border bg-muted/30">
              {sedangMuat && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 bg-background/70 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Memuat berkas CV...
                </div>
              )}
              {urlPreview && (
                <iframe
                  key={pelamar.id}
                  src={urlPreview}
                  title={`CV ${pelamar.nama}`}
                  className="size-full border-0"
                  onLoad={() => setLoadedId(pelamar.id)}
                />
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
