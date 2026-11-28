"use client";

/**
 * Komponen form untuk menambah tahap pekerjaan
 * Bisa dipakai di modal atau inline dalam form utama
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { FieldGroup, FieldLabel } from "@/components/ui/field";
import { Plus, GripVertical, X } from "lucide-react";
import { toast } from "sonner";

// ============================================
// Label mapping untuk Select
// ============================================

const LABEL_STATUS_TAHAP: Record<string, string> = {
  belum_mulai: "Belum Dimulai",
  sedang_jalan: "Sedang Jalan",
  tertunda: "Tertunda",
  selesai: "Selesai",
};

const COLOR_STATUS_TAHAP: Record<string, { bg: string; text: string }> = {
  belum_mulai: { bg: "bg-gray-100", text: "text-gray-700" },
  sedang_jalan: { bg: "bg-blue-100", text: "text-blue-700" },
  tertunda: { bg: "bg-yellow-100", text: "text-yellow-700" },
  selesai: { bg: "bg-green-100", text: "text-green-700" },
};

/**
 * Format tanggal ke format Indonesia (DD Month YYYY)
 */
function formatTanggalIndonesia(tanggal: string): string {
  const date = new Date(tanggal);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

interface TahapItem {
  id: string;
  nama: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: "belum_mulai" | "sedang_jalan" | "tertunda" | "selesai";
}

interface FormTahapProps {
  tahap?: TahapItem[];
  onChange?: (tahap: TahapItem[]) => void;
  maxTahap?: number;
  /** Batas minimum tanggal mulai tahap (tanggal mulai pekerjaan) */
  tanggalMin?: string;
  /** Batas maksimum tanggal selesai tahap (tanggal selesai pekerjaan) */
  tanggalMax?: string;
}

export function FormTahap({
  tahap: tahapAwal = [],
  onChange,
  maxTahap = 10,
  tanggalMin,
  tanggalMax,
}: FormTahapProps) {
  const [tahap, setTahap] = useState<TahapItem[]>(tahapAwal);

  function tambahTahap() {
    if (tahap.length >= maxTahap) return;

    const baru: TahapItem = {
      id: `tahap-${Date.now()}`,
      nama: "",
      tanggalMulai: tanggalMin ?? "",
      tanggalSelesai: "",
      status: "belum_mulai",
    };
    const baruList = [...tahap, baru];
    setTahap(baruList);
    onChange?.(baruList);
  }

  function hapusTahap(id: string) {
    const baruList = tahap.filter((t) => t.id !== id);
    setTahap(baruList);
    onChange?.(baruList);
  }

  function updateTahap(id: string, field: keyof TahapItem, value: string) {
    // Validasi tanggal
    if (field === "tanggalMulai") {
      if (tanggalMin && value && value < tanggalMin) {
        toast.error(`Tanggal mulai tidak boleh sebelum ${formatTanggalIndonesia(tanggalMin)}`);
        return;
      }
      if (tanggalMax && value && value > tanggalMax) {
        toast.error(`Tanggal mulai tidak boleh setelah ${formatTanggalIndonesia(tanggalMax)}`);
        return;
      }

      // Jika tanggal mulai diubah, reset tanggal selesai jika tidak valid
      const tahapItem = tahap.find((t) => t.id === id);
      if (tahapItem?.tanggalSelesai && value && tahapItem.tanggalSelesai < value) {
        const baruList = tahap.map((t) =>
          t.id === id ? { ...t, tanggalMulai: value, tanggalSelesai: "" } : t
        );
        setTahap(baruList);
        onChange?.(baruList);
        toast.error("Tanggal selesai direset karena sebelum tanggal mulai");
        return;
      }
    }

    if (field === "tanggalSelesai") {
      const tahapItem = tahap.find((t) => t.id === id);
      const minDate = tahapItem?.tanggalMulai || tanggalMin;

      if (minDate && value && value < minDate) {
        toast.error(`Tanggal selesai tidak boleh sebelum ${formatTanggalIndonesia(minDate)}`);
        return;
      }
      if (tanggalMax && value && value > tanggalMax) {
        toast.error(`Tanggal selesai tidak boleh setelah ${formatTanggalIndonesia(tanggalMax)}`);
        return;
      }
    }

    const baruList = tahap.map((t) =>
      t.id === id ? { ...t, [field]: value } : t
    );
    setTahap(baruList);
    onChange?.(baruList);
  }

  return (
    <div className="space-y-4">
      {tahap.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground mb-4">
            Belum ada tahap. Tambahkan tahap untuk memecah pekerjaan menjadi bagian-bagian yang lebih kecil.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={tambahTahap}
          >
            <Plus className="size-4" />
            Tambah Tahap
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {tahap.length} tahap{tahap.length > 1 ? "s" : ""}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={tambahTahap}
              disabled={tahap.length >= maxTahap}
            >
              <Plus className="size-4" />
              Tambah Tahap
            </Button>
          </div>

          <div className="space-y-3">
            {tahap.map((t, index) => (
              <Card key={t.id} className="relative">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GripVertical className="size-4 text-muted-foreground cursor-grab" />
                      <span className="text-sm font-medium">Tahap {index + 1}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${COLOR_STATUS_TAHAP[t.status]?.bg ?? ""} ${COLOR_STATUS_TAHAP[t.status]?.text ?? ""}`}>
                        {LABEL_STATUS_TAHAP[t.status] ?? t.status}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => hapusTahap(t.id)}
                      className="size-6 text-muted-foreground hover:text-destructive"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pb-4">
                  <FieldGroup className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                      <FieldLabel htmlFor={`nama-${t.id}`} className="text-xs">Nama Tahap</FieldLabel>
                      <Input
                        id={`nama-${t.id}`}
                        value={t.nama}
                        onChange={(e) => updateTahap(t.id, "nama", e.target.value)}
                        placeholder="Contoh: Persiapan dokumen"
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`tanggal-mulai-${t.id}`} className="text-xs">Tanggal Mulai</FieldLabel>
                      <Input
                        id={`tanggal-mulai-${t.id}`}
                        type="date"
                        value={t.tanggalMulai}
                        onChange={(e) => updateTahap(t.id, "tanggalMulai", e.target.value)}
                        min={tanggalMin}
                        max={tanggalMax}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`tanggal-selesai-${t.id}`} className="text-xs">Tanggal Selesai</FieldLabel>
                      <Input
                        id={`tanggal-selesai-${t.id}`}
                        type="date"
                        value={t.tanggalSelesai}
                        onChange={(e) => updateTahap(t.id, "tanggalSelesai", e.target.value)}
                        min={tanggalMin}
                        max={tanggalMax}
                      />
                    </div>
                  </FieldGroup>
                  <div className="mt-3">
                    <FieldLabel htmlFor={`status-${t.id}`} className="text-xs">Status</FieldLabel>
                    <Select
                      value={t.status}
                      onValueChange={(value) =>
                        updateTahap(t.id, "status", value as string)
                      }
                    >
                      <SelectTrigger id={`status-${t.id}`} className="w-full">
                        <SelectValue>{LABEL_STATUS_TAHAP[t.status] ?? t.status}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="belum_mulai"><span>Belum Dimulai</span></SelectItem>
                        <SelectItem value="sedang_jalan"><span>Sedang Jalan</span></SelectItem>
                        <SelectItem value="tertunda"><span>Tertunda</span></SelectItem>
                        <SelectItem value="selesai"><span>Selesai</span></SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Component untuk preview tahap (read-only)
interface PreviewTahapProps {
  tahap: Array<{
    id?: number;
    nama: string;
    status: string;
    tanggal?: string;
    tanggal_mulai?: string;
    urutan?: number;
  }>;
}

export function PreviewTahap({ tahap }: PreviewTahapProps) {
  if (tahap.length === 0) return null;

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">Tahap:</h4>
      <div className="space-y-1">
        {tahap.map((t, i) => (
          <div key={t.id ?? i} className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{i + 1}.</span>
            <span>{t.nama}</span>
            <span className="text-muted-foreground">-</span>
            <span className="text-xs text-muted-foreground">{LABEL_STATUS_TAHAP[t.status] ?? t.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
