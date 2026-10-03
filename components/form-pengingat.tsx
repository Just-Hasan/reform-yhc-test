"use client";

/**
 * Komponen form pengaturan pengingat ulang tahun
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { updatePengaturan } from "@/lib/actions/pengingat";

const HARI_OPTIONS = [
  { value: 0, label: "H-0 (Hari H)" },
  { value: 1, label: "H-1 (1 hari sebelumnya)" },
  { value: 2, label: "H-2 (2 hari sebelumnya)" },
  { value: 3, label: "H-3 (3 hari sebelumnya)" },
  { value: 7, label: "H-7 (1 minggu sebelumnya)" },
];

const ZONA_WAKTU_LABELS: Record<string, string> = {
  "Asia/Jakarta": "WIB (Jakarta)",
  "Asia/Makassar": "WITA (Makassar)",
  "Asia/Jayapura": "WIT (Jayapura)",
};

interface FormPengaturanProps {
  pengaturan: {
    aktif: boolean;
    hari_sebelum: number[];
    jam_kirim: string;
    zona_waktu: string;
  };
}

export function FormPengaturan({ pengaturan }: FormPengaturanProps) {
  const router = useRouter();

  const [aktif, setAktif] = useState(pengaturan.aktif);
  const [hari, setHari] = useState<number[]>(pengaturan.hari_sebelum);
  const [jamKirim, setJamKirim] = useState(pengaturan.jam_kirim);
  const [zonaWaktu, setZonaWaktu] = useState<string>(pengaturan.zona_waktu || "Asia/Makassar");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleHari = (nilai: number) => {
    setHari((prev) =>
      prev.includes(nilai)
        ? prev.filter((h) => h !== nilai)
        : [...prev, nilai].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hari.length === 0) {
      setError("Pilih minimal 1 hari sebelum");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const hasil = await updatePengaturan({
        aktif,
        hari_sebelum: hari,
        jam_kirim: jamKirim,
        zona_waktu: zonaWaktu,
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
          <Label htmlFor="aktif">Pengingat Aktif</Label>
          <p className="text-sm text-muted-foreground">
            Kirim notifikasi pengingat ulang tahun karyawan
          </p>
        </div>
        <Switch
          id="aktif"
          checked={aktif}
          onCheckedChange={setAktif}
        />
      </div>

      {/* Hari Sebelum */}
      <div className="space-y-3">
        <div>
          <Label>Hari Sebelum</Label>
          <p className="text-sm text-muted-foreground">
            Pilih kapan notifikasi dikirim
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {HARI_OPTIONS.map((opt) => (
            <div
              key={opt.value}
              className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                hari.includes(opt.value)
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted"
              }`}
              onClick={() => toggleHari(opt.value)}
            >
              <input
                type="checkbox"
                checked={hari.includes(opt.value)}
                onChange={() => toggleHari(opt.value)}
                className="sr-only"
              />
              <div
                className={`size-4 rounded border flex items-center justify-center ${
                  hari.includes(opt.value)
                    ? "bg-primary border-primary"
                    : "border-muted-foreground"
                }`}
              >
                {hari.includes(opt.value) && (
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
              <Label className="cursor-pointer">{opt.label}</Label>
            </div>
          ))}
        </div>
      </div>

      {/* Jam Kirim */}
      <div className="space-y-2">
        <Label htmlFor="jam">Jam Kirim</Label>
        <p className="text-sm text-muted-foreground">
          Notifikasi akan dikirim pada jam ini (waktu lokal zona waktu yang dipilih)
        </p>
        <Input
          id="jam"
          type="time"
          value={jamKirim}
          onChange={(e) => setJamKirim(e.target.value)}
          className="w-32"
        />
      </div>

      {/* Zona Waktu */}
      <div className="space-y-2">
        <Label htmlFor="zona">Zona Waktu</Label>
        <Select value={zonaWaktu} onValueChange={(v) => { if (v) setZonaWaktu(v); }}>
          <SelectTrigger id="zona" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Asia/Makassar">
              WITA (Asia/Makassar)
            </SelectItem>
            <SelectItem value="Asia/Jakarta">
              WIB (Asia/Jakarta)
            </SelectItem>
            <SelectItem value="Asia/Jayapura">
              WIT (Asia/Jayapura)
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Button type="submit" disabled={loading || hari.length === 0}>
        {loading ? "Menyimpan..." : "Simpan Pengaturan"}
      </Button>
    </form>
  );
}
