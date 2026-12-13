"use client";

/**
 * Filter bar untuk daftar follow-up
 */

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface FilterBarProps {
  filter: "punya_saya" | "publik" | "semua";
  pencarian: string;
  onFilterChange: (filter: "punya_saya" | "publik" | "semua") => void;
  onSearchChange: (search: string) => void;
}

export function FilterBar({
  filter,
  pencarian,
  onFilterChange,
  onSearchChange,
}: FilterBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Filter tabs */}
      <div className="flex gap-1">
        <button
          onClick={() => onFilterChange("punya_saya")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            filter === "punya_saya"
              ? "bg-primary text-primary-foreground"
              : "bg-muted hover:bg-muted/80"
          }`}
        >
          Punya saya
        </button>
        <button
          onClick={() => onFilterChange("publik")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            filter === "publik" ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80"
          }`}
        >
          Publik
        </button>
        <button
          onClick={() => onFilterChange("semua")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            filter === "semua" ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80"
          }`}
        >
          Semua
        </button>
      </div>

      {/* Search */}
      <div className="relative w-full max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          placeholder="Cari catatan..."
          value={pencarian}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>
    </div>
  );
}
