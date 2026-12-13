"use client";

/**
 * Filter bar untuk daftar lowongan.
 * Menggunakan render label eksplisit pada Base UI SelectValue agar tidak pernah
 * menampilkan nilai mentah (mis. "hybrid" atau "full_time").
 */

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  labelJenisKontrak,
  labelModelKerja,
  labelStatusLowongan,
} from "@/lib/mappers/job-posting.mapper";

const LABEL_STATUS: Record<string, string> = {
  semua: "Semua Status",
  draft: labelStatusLowongan.draft,
  terbit: labelStatusLowongan.terbit,
  ditutup: labelStatusLowongan.ditutup,
};

const LABEL_KONTRAK: Record<string, string> = {
  semua: "Semua Kontrak",
  full_time: labelJenisKontrak.full_time,
  part_time: labelJenisKontrak.part_time,
  kontrak: labelJenisKontrak.kontrak,
  magang: labelJenisKontrak.magang,
};

const LABEL_MODEL: Record<string, string> = {
  semua: "Semua Model",
  wfo: labelModelKerja.wfo,
  wfh: labelModelKerja.wfh,
  hybrid: labelModelKerja.hybrid,
};

const LABEL_URUT: Record<string, string> = {
  terbaru: "Terbaru",
  terlama: "Terlama",
  judul_asc: "Judul A–Z",
  judul_desc: "Judul Z–A",
};

interface FilterLowonganProps {
  status?: string;
  jenisKontrak?: string;
  modelKerja?: string;
  pencarian?: string;
  urut?: string;
  onStatusChange?: (status: string | undefined) => void;
  onJenisKontrakChange?: (jenisKontrak: string | undefined) => void;
  onModelKerjaChange?: (modelKerja: string | undefined) => void;
  onSearchChange?: (search: string) => void;
  onUrutChange?: (urut: string) => void;
  onReset?: () => void;
}

export function FilterLowongan({
  status,
  jenisKontrak,
  modelKerja,
  pencarian,
  urut,
  onStatusChange,
  onJenisKontrakChange,
  onModelKerjaChange,
  onSearchChange,
  onUrutChange,
  onReset,
}: FilterLowonganProps) {
  const adaFilterAktif =
    Boolean(status) ||
    Boolean(jenisKontrak) ||
    Boolean(modelKerja) ||
    Boolean(pencarian?.trim()) ||
    Boolean(urut && urut !== "terbaru");

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Status Filter */}
        <Select
          value={status || "semua"}
          onValueChange={(value) => {
            onStatusChange?.(
              value === "semua" || value === null ? undefined : value
            );
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue>
              {(val: string | null) =>
                val ? (LABEL_STATUS[val] ?? val) : "Semua Status"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LABEL_STATUS).map(([val, label]) => (
              <SelectItem key={val} value={val}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Jenis Kontrak Filter */}
        <Select
          value={jenisKontrak || "semua"}
          onValueChange={(value) => {
            onJenisKontrakChange?.(
              value === "semua" || value === null ? undefined : value
            );
          }}
        >
          <SelectTrigger className="w-[155px]">
            <SelectValue>
              {(val: string | null) =>
                val ? (LABEL_KONTRAK[val] ?? val) : "Semua Kontrak"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LABEL_KONTRAK).map(([val, label]) => (
              <SelectItem key={val} value={val}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Model Kerja Filter */}
        <Select
          value={modelKerja || "semua"}
          onValueChange={(value) => {
            onModelKerjaChange?.(
              value === "semua" || value === null ? undefined : value
            );
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue>
              {(val: string | null) =>
                val ? (LABEL_MODEL[val] ?? val) : "Semua Model"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LABEL_MODEL).map(([val, label]) => (
              <SelectItem key={val} value={val}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sort */}
        <Select
          value={urut || "terbaru"}
          onValueChange={(value) => {
            onUrutChange?.(value ?? "terbaru");
          }}
        >
          <SelectTrigger className="w-[135px]">
            <SelectValue>
              {(val: string | null) =>
                val ? (LABEL_URUT[val] ?? val) : "Terbaru"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LABEL_URUT).map(([val, label]) => (
              <SelectItem key={val} value={val}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {adaFilterAktif && onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-muted-foreground"
            onClick={onReset}
          >
            <X className="mr-1 size-3.5" />
            Reset
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative w-full max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Cari judul lowongan..."
          value={pencarian || ""}
          onChange={(e) => onSearchChange?.(e.target.value)}
          className="pl-9 pr-8"
        />
        {pencarian && (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => onSearchChange?.("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
