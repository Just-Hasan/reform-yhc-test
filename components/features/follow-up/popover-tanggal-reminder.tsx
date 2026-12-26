"use client";

/**
 * Popover Tanggal, Rentang Akhir, Waktu, dan Pengingat (Remind) ala Notion.
 * Dipakai pada kolom `Date` di tabel To-Do List & Schedule.
 */

import { useState } from "react";
import { AlarmClock, Bell, Calendar as CalendarIcon, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  LABEL_REMINDER_TODO,
  OPSI_REMINDER_TODO,
  type OpsiReminderTodo,
} from "@/lib/follow-up/reminder";

const NAMA_BULAN_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatTanggalNotion(ymd: string | null | undefined): string {
  if (!ymd) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const bulan = NAMA_BULAN_ID[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${bulan} ${m[1]}`;
}

export interface NilaiJadwalTodo {
  tanggalMulai: string | null;
  tanggalAkhir: string | null;
  sertakanWaktu: boolean;
  waktuMulai: string | null;
  opsiReminder: OpsiReminderTodo;
}

interface PopoverTanggalReminderProps {
  nilai: NilaiJadwalTodo;
  hariIniWita: string;
  disabled?: boolean;
  onSimpan: (nilaiBaru: NilaiJadwalTodo) => void;
}

export function PopoverTanggalReminder({
  nilai,
  hariIniWita,
  disabled = false,
  onSimpan,
}: PopoverTanggalReminderProps) {
  const [open, setOpen] = useState(false);
  const [tanggalMulai, setTanggalMulai] = useState(nilai.tanggalMulai ?? "");
  const [pakaiAkhir, setPakaiAkhir] = useState(Boolean(nilai.tanggalAkhir));
  const [tanggalAkhir, setTanggalAkhir] = useState(nilai.tanggalAkhir ?? "");
  const [sertakanWaktu, setSertakanWaktu] = useState(nilai.sertakanWaktu);
  const [waktuMulai, setWaktuMulai] = useState(nilai.waktuMulai ?? "09:00");
  const [opsiReminder, setOpsiReminder] = useState<OpsiReminderTodo>(
    nilai.opsiReminder ?? "none"
  );

  const sinkronStateDariProps = () => {
    setTanggalMulai(nilai.tanggalMulai ?? "");
    setPakaiAkhir(Boolean(nilai.tanggalAkhir));
    setTanggalAkhir(nilai.tanggalAkhir ?? "");
    setSertakanWaktu(nilai.sertakanWaktu);
    setWaktuMulai(nilai.waktuMulai ?? "09:00");
    setOpsiReminder(nilai.opsiReminder ?? "none");
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      sinkronStateDariProps();
    }
    setOpen(nextOpen);
  };

  const handleTerapkan = () => {
    const mulaiBersih = tanggalMulai || null;
    const akhirBersih =
      pakaiAkhir && mulaiBersih && tanggalAkhir && tanggalAkhir >= mulaiBersih
        ? tanggalAkhir
        : null;

    onSimpan({
      tanggalMulai: mulaiBersih,
      tanggalAkhir: akhirBersih,
      sertakanWaktu: Boolean(mulaiBersih && sertakanWaktu),
      waktuMulai: mulaiBersih && sertakanWaktu ? waktuMulai || "09:00" : null,
      opsiReminder: mulaiBersih ? opsiReminder : "none",
    });
    setOpen(false);
  };

  const handleKosongkan = () => {
    onSimpan({
      tanggalMulai: null,
      tanggalAkhir: null,
      sertakanWaktu: false,
      waktuMulai: null,
      opsiReminder: "none",
    });
    setOpen(false);
  };

  const adaReminderAktif =
    Boolean(nilai.tanggalMulai) && nilai.opsiReminder !== "none";

  const labelTampil = (() => {
    if (!nilai.tanggalMulai) return null;
    let teks = formatTanggalNotion(nilai.tanggalMulai);
    if (nilai.sertakanWaktu && nilai.waktuMulai) {
      teks += ` ${nilai.waktuMulai}`;
    }
    if (nilai.tanggalAkhir && nilai.tanggalAkhir > nilai.tanggalMulai) {
      teks += ` → ${formatTanggalNotion(nilai.tanggalAkhir)}`;
    }
    return teks;
  })();

  if (disabled) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs ${
          adaReminderAktif
            ? "font-medium text-sky-600 dark:text-sky-400"
            : "text-muted-foreground"
        }`}
      >
        {labelTampil ?? "—"}
        {adaReminderAktif && <AlarmClock className="size-3 shrink-0" />}
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={`group inline-flex min-h-7 items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs transition-colors hover:bg-muted/80 ${
              adaReminderAktif
                ? "font-medium text-sky-600 dark:text-sky-400"
                : labelTampil
                  ? "text-foreground"
                  : "text-muted-foreground/60 hover:text-muted-foreground"
            }`}
          />
        }
      >
        {labelTampil ? (
          <>
            <span className="whitespace-nowrap">{labelTampil}</span>
            {adaReminderAktif && (
              <AlarmClock
                className="size-3.5 shrink-0 text-sky-500"
                aria-label="Pengingat aktif"
              />
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-1 opacity-70 group-hover:opacity-100">
            <CalendarIcon className="size-3" />
            Atur tanggal
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="start" className="w-80 space-y-3.5 p-3.5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold">Tanggal & Pengingat</p>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-6 px-2 text-[11px]"
            onClick={() => setTanggalMulai(hariIniWita)}
          >
            Hari Ini
          </Button>
        </div>

        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">
              Tanggal Mulai
            </Label>
            <Input
              type="date"
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
              className="h-8 text-xs"
            />
          </div>

          {pakaiAkhir && (
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Tanggal Akhir
              </Label>
              <Input
                type="date"
                value={tanggalAkhir}
                min={tanggalMulai || undefined}
                onChange={(e) => setTanggalAkhir(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          )}

          {sertakanWaktu && (
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Waktu (WITA)
              </Label>
              <Input
                type="time"
                value={waktuMulai}
                onChange={(e) => setWaktuMulai(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          )}
        </div>

        <div className="space-y-2.5 border-t pt-2.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="switch-end-date"
              className="cursor-pointer text-xs font-normal"
            >
              End date
            </Label>
            <Switch
              id="switch-end-date"
              checked={pakaiAkhir}
              onCheckedChange={(checked) => {
                setPakaiAkhir(checked);
                if (checked && !tanggalAkhir && tanggalMulai) {
                  setTanggalAkhir(tanggalMulai);
                }
              }}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label
              htmlFor="switch-include-time"
              className="cursor-pointer text-xs font-normal"
            >
              Include time
            </Label>
            <Switch
              id="switch-include-time"
              checked={sertakanWaktu}
              onCheckedChange={(checked) => {
                setSertakanWaktu(checked);
                if (checked && !waktuMulai) setWaktuMulai("09:00");
              }}
            />
          </div>

          <div className="space-y-1">
            <Label className="flex items-center gap-1.5 text-xs font-normal">
              <Bell className="size-3.5 text-muted-foreground" />
              Remind (Web Push ke PIC)
            </Label>
            <Select
              value={opsiReminder}
              onValueChange={(v) => {
                if (v && (OPSI_REMINDER_TODO as readonly string[]).includes(v)) {
                  setOpsiReminder(v as OpsiReminderTodo);
                }
              }}
              disabled={!tanggalMulai}
            >
              <SelectTrigger className="h-8 w-full text-xs">
                <SelectValue>
                  {(v: string | null) =>
                    v
                      ? (LABEL_REMINDER_TODO[v as OpsiReminderTodo] ?? v)
                      : LABEL_REMINDER_TODO.none
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {OPSI_REMINDER_TODO.map((kode) => (
                  <SelectItem key={kode} value={kode}>
                    {LABEL_REMINDER_TODO[kode]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[10px] leading-snug text-muted-foreground">
              Otomatis masuk ke Kalender Kegiatan & mengirim pengingat ke PIC
              yang mengaktifkan Web Push.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t pt-2.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleKosongkan}
            className="text-muted-foreground"
          >
            <X className="mr-1 size-3" />
            Clear
          </Button>
          <Button type="button" size="xs" onClick={handleTerapkan}>
            Simpan
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
