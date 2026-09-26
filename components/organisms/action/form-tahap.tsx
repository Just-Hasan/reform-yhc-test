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
}

export function FormTahap({ tahap: tahapAwal = [], onChange, maxTahap = 10 }: FormTahapProps) {
  const [tahap, setTahap] = useState<TahapItem[]>(tahapAwal);

  function tambahTahap() {
    if (tahap.length >= maxTahap) return;

    const baru: TahapItem = {
      id: `tahap-${Date.now()}`,
      nama: "",
      tanggalMulai: "",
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
                      <span className={`
                        text-xs px-2 py-0.5 rounded-full
                        ${t.status === "selesai" ? "bg-green-100 text-green-700" : ""}
                        ${t.status === "sedang_jalan" ? "bg-blue-100 text-blue-700" : ""}
                        ${t.status === "tertunda" ? "bg-yellow-100 text-yellow-700" : ""}
                        ${t.status === "belum_mulai" ? "bg-gray-100 text-gray-700" : ""}
                      `}>
                        {t.status.replace("_", " ")}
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
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`tanggal-selesai-${t.id}`} className="text-xs">Tanggal Selesai</FieldLabel>
                      <Input
                        id={`tanggal-selesai-${t.id}`}
                        type="date"
                        value={t.tanggalSelesai}
                        onChange={(e) => updateTahap(t.id, "tanggalSelesai", e.target.value)}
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
                        <SelectValue placeholder="Pilih status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="belum_mulai">Belum Mulai</SelectItem>
                        <SelectItem value="sedang_jalan">Sedang Jalan</SelectItem>
                        <SelectItem value="tertunda">Tertunda</SelectItem>
                        <SelectItem value="selesai">Selesai</SelectItem>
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
            <span className="text-xs text-muted-foreground">{t.status.replace("_", " ")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
