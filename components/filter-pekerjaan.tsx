"use client";

/**
 * Komponen Filter untuk Daftar Pekerjaan
 * Fitur: Search, Sort dropdown
 */

"use client";

import { useState, useCallback } from "react";
import { Search, ArrowUpDown, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import type { UrutPekerjaan } from "@/lib/schemas/pekerjaan";

interface FilterPekerjaanProps {
  pencarian?: string;
 urut?: UrutPekerjaan;
  onFilterChange: (filters: { pencarian?: string; urut?: UrutPekerjaan }) => void;
}

export function FilterPekerjaan({
  pencarian: pencarianAwal = "",
  urut: urutAwal = "terbaru",
  onFilterChange,
}: FilterPekerjaanProps) {
  const [pencarian, setPencarian] = useState(pencarianAwal);
  const [urut, setUrut] = useState<UrutPekerjaan>(urutAwal);

  const handleSearch = useCallback(
    (value: string) => {
      setPencarian(value);
      onFilterChange({ pencarian: value || undefined, urut });
    },
    [urut, onFilterChange]
  );

  const handleSort = useCallback(
    (value: string) => {
      const newUrut = value as UrutPekerjaan;
      setUrut(newUrut);
      onFilterChange({ pencarian: pencarian || undefined, urut: newUrut });
    },
    [pencarian, onFilterChange]
  );

  const handleClearSearch = useCallback(() => {
    setPencarian("");
    onFilterChange({ urut });
  }, [urut, onFilterChange]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {/* Search Input */}
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Cari pekerjaan..."
          value={pencarian}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-9 pr-9"
        />
        {pencarian && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2"
            onClick={handleClearSearch}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {/* Sort Dropdown */}
      <div className="flex items-center gap-2">
        <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
        <Select value={urut} onValueChange={(v) => { if (v) handleSort(v); }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Urutkan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="terbaru">Terbaru</SelectItem>
            <SelectItem value="terlama">Terlama</SelectItem>
            <SelectItem value="nama_asc">Nama A-Z</SelectItem>
            <SelectItem value="nama_desc">Nama Z-A</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
