"use client";

/**
 * Form input aturan pengulangan untuk pekerjaan
 */

import { useState } from "react";
import { format, parse } from "date-fns";
import { id } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import {
  aturanSeriSchema,
  formatAturan,
  hitungKejadianBerikutnya,
  HARI_MINGGU,
  type AturanSeri,
  type HariMinggu,
} from "@/lib/pengulangan";
import { cn } from "@/lib/utils";

export interface AturanBerulangFormValue {
  berulang: boolean;
  frekuensi?: "harian" | "mingguan" | "bulanan" | "tahunan";
  interval?: number;
  hariMinggu?: HariMinggu[];
  berakhirPada?: string;
  jumlahKejadian?: number;
}

export interface FormPengulanganProps {
  tanggal: string;
  value: AturanBerulangFormValue;
  onChange: (value: AturanBerulangFormValue) => void;
  errors?: Partial<Record<keyof AturanBerulangFormValue, string>>;
}

/** Ambil nama hari dari tanggal */
function getHariDariTanggal(tanggal: string): HariMinggu {
  const date = parse(tanggal, "yyyy-MM-dd", new Date());
  const dayIndex = date.getDay();
  const mapping: Record<number, HariMinggu> = {
    0: "su",
    1: "mo",
    2: "tu",
    3: "we",
    4: "th",
    5: "fr",
    6: "sa",
  };
  return mapping[dayIndex] ?? "mo";
}

/** Convert form value ke AturanSeri */
function toAturanSeri(
  value: AturanBerulangFormValue
): AturanSeri | null {
  if (!value.berulang || !value.frekuensi) return null;
  return {
    frekuensi: value.frekuensi,
    interval_ulang: value.interval ?? 1,
    hari_minggu: value.hariMinggu,
    berakhir_pada: value.berakhirPada,
    jumlah_kejadian: value.jumlahKejadian,
  };
}

export function FormPengulangan({
  tanggal,
  value,
  onChange,
  errors = {},
}: FormPengulanganProps) {
  const [kustomOpen, setKustomOpen] = useState(false);
  const [kustomValue, setKustomValue] = useState<AturanBerulangFormValue>({
    berulang: true,
    frekuensi: value.frekuensi ?? "mingguan",
    interval: value.interval ?? 1,
    hariMinggu: value.hariMinggu ?? [getHariDariTanggal(tanggal)],
    berakhirPada: value.berakhirPada,
    jumlahKejadian: value.jumlahKejadian,
  });

  const [calendarDate, setCalendarDate] = useState<Date | undefined>(
    value.berakhirPada
      ? parse(value.berakhirPada, "yyyy-MM-dd", new Date())
      : undefined
  );

  // Hitung ringkasan
  const aturanSeri = toAturanSeri(value);
  const ringkasan = aturanSeri ? formatAturan(aturanSeri) : "";

  // Hitung tanggal berikutnya
  const tanggalBerikutnya =
    aturanSeri ? hitungKejadianBerikutnya(aturanSeri, tanggal, tanggal) : null;

  const hariIni = getHariDariTanggal(tanggal);

  type PresetFrekuensi =
    | "harian"
    | "mingguan"
    | "bulanan"
    | "tahunan"
    | "kustom";

  function getPresetFrekuensi(v: AturanBerulangFormValue): PresetFrekuensi {
    if (!v.berulang) return "harian";
    if (
      v.frekuensi === "harian" &&
      v.interval === 1 &&
      !v.hariMinggu
    )
      return "harian";
    if (
      v.frekuensi === "mingguan" &&
      v.interval === 1 &&
      v.hariMinggu?.length === 1 &&
      v.hariMinggu[0] === hariIni
    )
      return "mingguan";
    if (
      v.frekuensi === "bulanan" &&
      v.interval === 1 &&
      !v.hariMinggu
    )
      return "bulanan";
    if (
      v.frekuensi === "tahunan" &&
      v.interval === 1 &&
      !v.hariMinggu
    )
      return "tahunan";
    return "kustom";
  }

  const currentPreset = getPresetFrekuensi(value);

  function handlePresetChange(preset: PresetFrekuensi) {
    if (preset === "kustom") {
      setKustomValue({
        berulang: true,
        frekuensi: value.frekuensi ?? "mingguan",
        interval: value.interval ?? 1,
        hariMinggu: value.hariMinggu ?? [hariIni],
        berakhirPada: value.berakhirPada,
        jumlahKejadian: value.jumlahKejadian,
      });
      setKustomOpen(true);
      return;
    }

    const mapping: Record<
      Exclude<PresetFrekuensi, "kustom">,
      Partial<AturanBerulangFormValue>
    > = {
      harian: {
        frekuensi: "harian",
        interval: 1,
        hariMinggu: undefined,
        berakhirPada: undefined,
        jumlahKejadian: undefined,
      },
      mingguan: {
        frekuensi: "mingguan",
        interval: 1,
        hariMinggu: [hariIni],
        berakhirPada: undefined,
        jumlahKejadian: undefined,
      },
      bulanan: {
        frekuensi: "bulanan",
        interval: 1,
        hariMinggu: undefined,
        berakhirPada: undefined,
        jumlahKejadian: undefined,
      },
      tahunan: {
        frekuensi: "tahunan",
        interval: 1,
        hariMinggu: undefined,
        berakhirPada: undefined,
        jumlahKejadian: undefined,
      },
    };

    onChange({
      berulang: true,
      ...mapping[preset],
    });
  }

  const HARI_LABELS: { value: HariMinggu; label: string }[] = [
    { value: "mo", label: "S" },
    { value: "tu", label: "S" },
    { value: "we", label: "R" },
    { value: "th", label: "K" },
    { value: "fr", label: "J" },
    { value: "sa", label: "S" },
    { value: "su", label: "M" },
  ];

  function validateKustom(): boolean {
    if (!kustomValue.frekuensi) return false;
    const validasi = aturanSeriSchema.safeParse({
      frekuensi: kustomValue.frekuensi,
      interval_ulang: kustomValue.interval ?? 1,
      hari_minggu: kustomValue.hariMinggu,
      berakhir_pada: kustomValue.berakhirPada,
      jumlah_kejadian: kustomValue.jumlahKejadian,
    });
    return validasi.success;
  }

  function handleApplyKustom() {
    if (!validateKustom()) return;
    onChange({
      berulang: true,
      frekuensi: kustomValue.frekuensi,
      interval: kustomValue.interval ?? 1,
      hariMinggu: kustomValue.hariMinggu,
      berakhirPada: kustomValue.berakhirPada,
      jumlahKejadian: kustomValue.jumlahKejadian,
    });
    setKustomOpen(false);
  }

  const endType = kustomValue.jumlahKejadian
    ? "jumlah"
    : kustomValue.berakhirPada
      ? "tanggal"
      : "tidak";

  return (
    <>
      <div className="space-y-4">
        <select
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={currentPreset}
          onChange={(e) => handlePresetChange(e.target.value as PresetFrekuensi)}
        >
          <option value="harian">Setiap hari</option>
          <option value="mingguan">Setiap minggu</option>
          <option value="bulanan">Setiap bulan</option>
          <option value="tahunan">Setiap tahun</option>
          <option value="kustom">Kustom...</option>
        </select>

        {value.berulang && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{ringkasan}</p>

            {tanggalBerikutnya && (
              <p className="text-sm text-muted-foreground">
                Kejadian berikutnya:{" "}
                <span className="font-medium">
                  {format(
                    parse(tanggalBerikutnya, "yyyy-MM-dd", new Date()),
                    "d MMMM yyyy",
                    { locale: id }
                  )}
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Dialog Kustom */}
      <Dialog open={kustomOpen} onOpenChange={setKustomOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Aturan Kustom</DialogTitle>
            <DialogDescription>
              Atur pengulangan dengan detail yang lebih spesifik.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Interval */}
            <div className="flex items-center gap-2">
              <span className="text-sm">Setiap</span>
              <input
                type="number"
                min={1}
                value={kustomValue.interval ?? 1}
                onChange={(e) =>
                  setKustomValue((v) => ({
                    ...v,
                    interval: parseInt(e.target.value) || 1,
                  }))
                }
                className="w-20 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
              <select
                value={kustomValue.frekuensi ?? "harian"}
                onChange={(e) =>
                  setKustomValue((prev) => ({
                    ...prev,
                    frekuensi: e.target.value as AturanBerulangFormValue["frekuensi"],
                  }))
                }
                className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm"
              >
                <option value="harian">hari</option>
                <option value="mingguan">minggu</option>
                <option value="bulanan">bulan</option>
                <option value="tahunan">tahun</option>
              </select>
            </div>

            {/* Hari (hanya untuk mingguan) */}
            {kustomValue.frekuensi === "mingguan" && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Pada hari</p>
                <ToggleGroup
                  value={kustomValue.hariMinggu ?? []}
                  onValueChange={(v) =>
                    setKustomValue((prev) => ({
                      ...prev,
                      hariMinggu: v.length > 0 ? (v as HariMinggu[]) : prev.hariMinggu,
                    }))
                  }
                  className="justify-start"
                >
                  {HARI_LABELS.map(({ value: hariValue, label }) => (
                    <ToggleGroupItem
                      key={hariValue}
                      value={hariValue}
                      aria-label={HARI_MINGGU.includes(hariValue) ? hariValue : undefined}
                    >
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {errors.hariMinggu && (
                  <FieldError>{errors.hariMinggu}</FieldError>
                )}
              </div>
            )}

            <Separator />

            {/* Berakhir */}
            <div className="space-y-3">
              <p className="text-sm font-medium">Berakhir</p>

              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="endType"
                    value="tidak"
                    checked={endType === "tidak"}
                    onChange={() =>
                      setKustomValue((prev) => ({
                        ...prev,
                        berakhirPada: undefined,
                        jumlahKejadian: undefined,
                      }))
                    }
                  />
                  Tidak pernah
                </label>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="endType"
                    value="tanggal"
                    checked={endType === "tanggal"}
                    onChange={() =>
                      setKustomValue((prev) => ({
                        ...prev,
                        berakhirPada: prev.berakhirPada ?? format(new Date(), "yyyy-MM-dd"),
                        jumlahKejadian: undefined,
                      }))
                    }
                  />
                  Pada tanggal
                  {endType === "tanggal" && (
                    <Popover>
                      <PopoverTrigger>
                        <Button variant="outline" size="sm">
                          <CalendarIcon className="size-4 mr-1" />
                          {kustomValue.berakhirPada
                            ? format(
                                parse(kustomValue.berakhirPada, "yyyy-MM-dd", new Date()),
                                "d MMM yyyy",
                                { locale: id }
                              )
                            : "Pilih"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={
                            kustomValue.berakhirPada
                              ? parse(kustomValue.berakhirPada, "yyyy-MM-dd", new Date())
                              : undefined
                          }
                          onSelect={(date) => {
                            if (date) {
                              setKustomValue((prev) => ({
                                ...prev,
                                berakhirPada: format(date, "yyyy-MM-dd"),
                              }));
                            }
                          }}
                          disabled={(date) => date < new Date()}
                        />
                      </PopoverContent>
                    </Popover>
                  )}
                </label>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="endType"
                    value="jumlah"
                    checked={endType === "jumlah"}
                    onChange={() =>
                      setKustomValue((prev) => ({
                        ...prev,
                        berakhirPada: undefined,
                        jumlahKejadian: prev.jumlahKejadian ?? 5,
                      }))
                    }
                  />
                  Setelah{" "}
                  <input
                    type="number"
                    min={1}
                    value={kustomValue.jumlahKejadian ?? 5}
                    onChange={(e) =>
                      setKustomValue((v) => ({
                        ...v,
                        jumlahKejadian: parseInt(e.target.value) || 1,
                      }))
                    }
                    disabled={endType !== "jumlah"}
                    className="w-16 rounded-md border border-input bg-background px-2 py-1 text-sm disabled:opacity-50"
                  />{" "}
                  kejadian
                </label>
              </div>

              {errors.berakhirPada && (
                <FieldError>{errors.berakhirPada}</FieldError>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setKustomOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleApplyKustom}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
