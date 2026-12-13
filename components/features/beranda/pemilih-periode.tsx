"use client";

/**
 * Pemilih periode grafik tren (controlled).
 *
 * Pilihan: hari ini, minggu ini, bulan ini, bulan tertentu, 6 bulan terakhir.
 * Semua perubahan hanya mengubah state di browser - tidak ada navigasi
 * atau permintaan ke server.
 */

import { CalendarRange } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LABEL_PERIODE_TREN,
  PERIODE_TREN,
  type PeriodeTren,
} from "@/lib/periode-tren";

/**
 * Bulan default (YYYY-MM) untuk pilihan "bulan tertentu".
 */
export function bulanDefault(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date())
    .slice(0, 7);
}

interface PemilihPeriodeProps {
  periode: PeriodeTren;
  bulan: string;
  onPeriodeChange: (periode: PeriodeTren) => void;
  onBulanChange: (bulan: string) => void;
}

export function PemilihPeriode({
  periode,
  bulan,
  onPeriodeChange,
  onBulanChange,
}: PemilihPeriodeProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2">
        <CalendarRange className="size-4 text-muted-foreground" />
        <Select
          value={periode}
          onValueChange={(nilai) => {
            if (!nilai) return;

            const baru = nilai as PeriodeTren;
            onPeriodeChange(baru);

            if (baru === "bulan_tertentu" && !bulan) {
              onBulanChange(bulanDefault());
            }
          }}
        >
          <SelectTrigger className="w-[175px]" aria-label="Pilih periode">
            <SelectValue>
              {(val: string | null) =>
                val
                  ? (LABEL_PERIODE_TREN[val as PeriodeTren] ?? val)
                  : "Pilih periode"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PERIODE_TREN.map((item) => (
              <SelectItem key={item} value={item}>
                {LABEL_PERIODE_TREN[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {periode === "bulan_tertentu" && (
        <div className="flex items-center gap-2">
          <Label htmlFor="bulan-tren" className="text-xs text-muted-foreground">
            Bulan
          </Label>
          <Input
            id="bulan-tren"
            type="month"
            value={bulan || bulanDefault()}
            max={bulanDefault()}
            onChange={(event) => onBulanChange(event.target.value)}
            className="w-[150px]"
          />
        </div>
      )}
    </div>
  );
}
