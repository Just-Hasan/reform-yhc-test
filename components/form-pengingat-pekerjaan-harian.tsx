"use client";

/**
 * Komponen form pengaturan pengingat pekerjaan harian
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  updatePengaturanPekerjaanHarian,
} from "@/lib/actions/pengingat";
import {
  MENIT_SEBELUM_PULANG_OPTIONS,
  type PengaturanPekerjaanHarian,
} from "@/lib/schemas/pengingat";
import { Clock, Calendar } from "lucide-react";

const MENIT_LABELS: Record<number, string> = {
  15: "15 menit",
  30: "30 menit",
  60: "1 jam",
  120: "2 jam",
};

interface FormPengaturanPekerjaanHarianProps {
  pengaturan: {
    aktif: boolean;
    menit_sebelum_pulang: number[];
  };
}

export function FormPengaturanPekerjaanHarian({
  pengaturan,
}: FormPengaturanPekerjaanHarianProps) {
  const router = useRouter();

  const [aktif, setAktif] = useState(pengaturan.aktif);
  const [menit, setMenit] = useState<number[]>(
    pengaturan.menit_sebelum_pulang
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleMenit = (nilai: number) => {
    setMenit((prev) =>
      prev.includes(nilai)
        ? prev.filter((m) => m !== nilai)
        : [...prev, nilai].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (menit.length === 0) {
      setError("Pilih minimal 1 opsi waktu sebelum pulang");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const hasil = await updatePengaturanPekerjaanHarian({
        aktif,
        menit_sebelum_pulang: menit,
      });

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? "Pengaturan berhasil disimpan");
        router.refresh();
      } else {
        setError(hasil.galat);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
          {error}
        </div>
      )}

      {/* Toggle Aktif */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label htmlFor="aktif-pekerjaan">Pengingat Aktif</Label>
          <p className="text-sm text-muted-foreground">
            Kirim notifikasi pengingat pekerjaan harian yang belum selesai
          </p>
        </div>
        <Switch
          id="aktif-pekerjaan"
          checked={aktif}
          onCheckedChange={setAktif}
        />
      </div>

      {/* Info Jadwal Kerja */}
      <div className="p-4 bg-muted/50 rounded-lg">
        <div className="flex items-start gap-3">
          <Calendar className="size-5 text-muted-foreground mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Jadwal Kerja</p>
            <div className="text-sm text-muted-foreground space-y-0.5">
              <p>Senin - Jumat: 08.30 - 16.30 WITA</p>
              <p>Sabtu: 08.30 - 01.30 WITA (keesokan harinya)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Menit Sebelum Pulang */}
      <div className="space-y-3">
        <div>
          <Label>Waktu Pengingat</Label>
          <p className="text-sm text-muted-foreground">
            Kirim notifikasi sebelum waktu pulang kantor
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {MENIT_SEBELUM_PULANG_OPTIONS.map((opt) => (
            <div
              key={opt}
              className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                menit.includes(opt)
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted"
              }`}
              onClick={() => toggleMenit(opt)}
            >
              <input
                type="checkbox"
                checked={menit.includes(opt)}
                onChange={() => toggleMenit(opt)}
                className="sr-only"
              />
              <div
                className={`size-4 rounded border flex items-center justify-center ${
                  menit.includes(opt)
                    ? "bg-primary border-primary"
                    : "border-muted-foreground"
                }`}
              >
                {menit.includes(opt) && (
                  <svg
                    className="size-3 text-primary-foreground"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-muted-foreground" />
                <Label className="cursor-pointer">
                  {MENIT_LABELS[opt]} sebelum pulang
                </Label>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={loading || menit.length === 0}>
        {loading ? "Menyimpan..." : "Simpan Pengaturan"}
      </Button>
    </form>
  );
}