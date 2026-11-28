"use client";

/**
 * Filter bar untuk daftar lowongan
 */

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { enumJenisKontrak, enumModelKerja, enumStatusLowongan } from "@/lib/schemas/rekrutmen";
import { labelJenisKontrak, labelModelKerja, labelStatusLowongan } from "@/lib/mappers/job-posting.mapper";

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
}: FilterLowonganProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {/* Status Filter */}
        <Select
          value={status || "semua"}
          onValueChange={(value) => {
            onStatusChange?.(value === "semua" || value === null ? undefined : value);
          }}
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua Status</SelectItem>
            <SelectItem value="draft">{labelStatusLowongan.draft}</SelectItem>
            <SelectItem value="terbit">{labelStatusLowongan.terbit}</SelectItem>
            <SelectItem value="ditutup">{labelStatusLowongan.ditutup}</SelectItem>
          </SelectContent>
        </Select>

        {/* Jenis Kontrak Filter */}
        <Select
          value={jenisKontrak || "semua"}
          onValueChange={(value) => {
            onJenisKontrakChange?.(value === "semua" || value === null ? undefined : value);
          }}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Jenis Kontrak" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua Kontrak</SelectItem>
            <SelectItem value="full_time">{labelJenisKontrak.full_time}</SelectItem>
            <SelectItem value="part_time">{labelJenisKontrak.part_time}</SelectItem>
            <SelectItem value="kontrak">{labelJenisKontrak.kontrak}</SelectItem>
            <SelectItem value="magang">{labelJenisKontrak.magang}</SelectItem>
          </SelectContent>
        </Select>

        {/* Model Kerja Filter */}
        <Select
          value={modelKerja || "semua"}
          onValueChange={(value) => {
            onModelKerjaChange?.(value === "semua" || value === null ? undefined : value);
          }}
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Model Kerja" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua Model</SelectItem>
            <SelectItem value="wfo">{labelModelKerja.wfo}</SelectItem>
            <SelectItem value="wfh">{labelModelKerja.wfh}</SelectItem>
            <SelectItem value="hybrid">{labelModelKerja.hybrid}</SelectItem>
          </SelectContent>
        </Select>

        {/* Sort */}
        <Select
          value={urut || "terbaru"}
          onValueChange={(value) => {
            onUrutChange?.(value ?? "terbaru");
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Urutkan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="terbaru">Terbaru</SelectItem>
            <SelectItem value="terlama">Terlama</SelectItem>
            <SelectItem value="judul_asc">Judul A-Z</SelectItem>
            <SelectItem value="judul_desc">Judul Z-A</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Search */}
      <div className="relative w-full max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          placeholder="Cari lowongan..."
          value={pencarian || ""}
          onChange={(e) => onSearchChange?.(e.target.value)}
          className="pl-9"
        />
      </div>
    </div>
  );
}
