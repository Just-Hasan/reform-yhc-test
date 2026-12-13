"use client";

/**
 * Dialog Pratinjau Kuesioner 360° berdasarkan kelompok penilai tertentu.
 */

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  KELOMPOK_PENILAI,
  LABEL_KELOMPOK,
  type InstrumenLengkap,
  type KelompokPenilai,
} from "@/lib/360/types";

interface DialogPratinjauKuesionerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  instrumen: InstrumenLengkap;
}

export function DialogPratinjauKuesioner({
  open,
  onOpenChange,
  instrumen,
}: DialogPratinjauKuesionerProps) {
  const [kelompok, setKelompok] = useState<KelompokPenilai>("bawahan");

  const dimensiTampil = useMemo(() => {
    return instrumen.dimensi
      .filter((d) => d.aktif)
      .map((d) => ({
        ...d,
        butir: d.butir.filter(
          (b) => b.aktif && b.kelompok_sasaran.includes(kelompok)
        ),
      }))
      .filter((d) => d.butir.length > 0);
  }, [instrumen, kelompok]);

  const totalButir = dimensiTampil.reduce((acc, d) => acc + d.butir.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pratinjau Kuesioner — {instrumen.nama}</DialogTitle>
          <DialogDescription>
            Lihat susunan butir yang diterima responden sesuai kedudukannya.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Tampilkan sebagai:
            </span>
            <Select
              value={kelompok}
              onValueChange={(v) => v && setKelompok(v as KelompokPenilai)}
            >
              <SelectTrigger className="w-[190px]">
                <SelectValue>
                  {(val: string | null) =>
                    val
                      ? (LABEL_KELOMPOK[val as KelompokPenilai] ?? val)
                      : "Pilih Kelompok"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {KELOMPOK_PENILAI.map((k) => (
                  <SelectItem key={k} value={k}>
                    {LABEL_KELOMPOK[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Badge variant="secondary">
            {totalButir} butir • {dimensiTampil.length} dimensi •{" "}
            {instrumen.terbuka.filter((t) => t.aktif).length} esai
          </Badge>
        </div>

        <div className="space-y-4">
          {dimensiTampil.map((d) => (
            <div key={d.id} className="space-y-2 rounded-lg border p-3.5">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono">
                  {d.kode}
                </Badge>
                <h4 className="text-sm font-semibold">{d.nama}</h4>
              </div>
              {d.prolog && (
                <p className="text-xs italic text-muted-foreground">
                  {d.prolog}
                </p>
              )}
              <ol className="space-y-1.5 pl-4 text-sm list-decimal">
                {d.butir.map((b) => (
                  <li key={b.id}>
                    <span className="font-medium text-primary">
                      {kelompok === "diri" ? "Saya " : "[Nama Peserta] "}
                    </span>
                    {b.teks}
                  </li>
                ))}
              </ol>
            </div>
          ))}

          {instrumen.terbuka.filter((t) => t.aktif).length > 0 && (
            <div className="space-y-2 rounded-lg border border-dashed p-3.5">
              <h4 className="text-sm font-semibold">Pertanyaan Uraian</h4>
              {instrumen.terbuka
                .filter((t) => t.aktif)
                .map((t) => (
                  <div key={t.id} className="text-xs">
                    <span className="font-medium">
                      {t.judul}
                      {t.wajib ? " *" : ""}
                    </span>
                    {t.placeholder && (
                      <p className="text-muted-foreground">{t.placeholder}</p>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
