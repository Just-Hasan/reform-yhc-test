"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ToolbarCetak({
  judul,
  subjudul,
}: {
  judul: string;
  subjudul?: string;
}) {
  return (
    <div className="print:hidden sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b bg-slate-900 px-6 py-3 text-white shadow-sm">
      <div>
        <p className="text-sm font-semibold">{judul}</p>
        {subjudul && <p className="text-xs text-slate-300">{subjudul}</p>}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-amber-400 text-slate-950 hover:bg-amber-300"
          onClick={() => window.print()}
        >
          <Printer className="mr-1.5 size-4" />
          Cetak / Simpan PDF
        </Button>
      </div>
    </div>
  );
}
