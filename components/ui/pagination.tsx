"use client";

/**
 * Komponen Pagination untuk daftar pekerjaan
 * Menggunakan shadcn-style design
 */

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PaginationProps {
  halaman: number;
  totalHalaman: number;
  total: number;
  ukuranHalaman: number;
  onHalamanChange: (halaman: number) => void;
  onUkuranHalamanChange: (ukuran: number) => void;
}

export function Pagination({
  halaman,
  totalHalaman,
  total,
  ukuranHalaman,
  onHalamanChange,
  onUkuranHalamanChange,
}: PaginationProps) {
  const dari = (halaman - 1) * ukuranHalaman + 1;
  const hingga = Math.min(halaman * ukuranHalaman, total);

  if (totalHalaman <= 1 && total <= ukuranHalaman) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      {/* Info */}
      <div className="text-sm text-muted-foreground">
        Menampilkan {dari}-{hingga} dari {total} pekerjaan
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {/* Ukuran Halaman */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Baris:</span>
          <Select
            value={String(ukuranHalaman)}
            onValueChange={(v) => onUkuranHalamanChange(Number(v))}
          >
            <SelectTrigger className="w-[80px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5">5</SelectItem>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Halaman Navigation */}
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onHalamanChange(1)}
            disabled={halaman <= 1}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onHalamanChange(halaman - 1)}
            disabled={halaman <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {/* Page Numbers */}
          <div className="flex items-center gap-1 px-2">
            {Array.from({ length: Math.min(5, totalHalaman) }, (_, i) => {
              let pageNum: number;
              if (totalHalaman <= 5) {
                pageNum = i + 1;
              } else if (halaman <= 3) {
                pageNum = i + 1;
              } else if (halaman >= totalHalaman - 2) {
                pageNum = totalHalaman - 4 + i;
              } else {
                pageNum = halaman - 2 + i;
              }

              return (
                <Button
                  key={pageNum}
                  variant={halaman === pageNum ? "default" : "outline"}
                  size="sm"
                  className="h-8 w-8 min-w-8"
                  onClick={() => onHalamanChange(pageNum)}
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onHalamanChange(halaman + 1)}
            disabled={halaman >= totalHalaman}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onHalamanChange(totalHalaman)}
            disabled={halaman >= totalHalaman}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
