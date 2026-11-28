/**
 * Kartu lowongan untuk halaman daftar.
 */

import { type LowonganPublik } from "@/lib/supabase/queries/karir";
import { Badge } from "@/components/ui/badge";
import { MapPin, Briefcase, Clock, DollarSign } from "lucide-react";

interface KartuLowonganProps {
  lowongan: LowonganPublik;
}

const LABEL_JENIS_KONTRAK: Record<string, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  kontrak: "Kontrak",
  magang: "Magang",
};

const LABEL_MODEL_KERJA: Record<string, string> = {
  wfo: "WFO",
  wfh: "WFH",
  hybrid: "Hybrid",
};

function formatGaji(amount: number): string {
  if (amount >= 1000000) {
    return `${(amount / 1000000).toFixed(1)}jt`;
  }
  return amount.toLocaleString("id-ID");
}

function formatTanggal(dateStr: string | null): string {
  if (!dateStr) return "Tidak ada batas";
  const date = new Date(dateStr);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function KartuLowongan({ lowongan }: KartuLowonganProps) {
  return (
    <a
      href={`/karir/${lowongan.slug}`}
      className="block p-6 border rounded-lg hover:border-primary hover:shadow-md transition-all"
    >
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1">
          <h3 className="font-semibold text-lg mb-1">{lowongan.judul}</h3>
          {lowongan.unit && (
            <p className="text-muted-foreground mb-3">{lowongan.unit}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {lowongan.lokasi && (
              <Badge variant="secondary">
                <MapPin className="w-3 h-3 mr-1" />
                {lowongan.lokasi}
              </Badge>
            )}
            {lowongan.jenis_kontrak && (
              <Badge variant="outline">
                <Briefcase className="w-3 h-3 mr-1" />
                {LABEL_JENIS_KONTRAK[lowongan.jenis_kontrak] ??
                  lowongan.jenis_kontrak}
              </Badge>
            )}
            {lowongan.model_kerja && (
              <Badge variant="outline">
                <Clock className="w-3 h-3 mr-1" />
                {LABEL_MODEL_KERJA[lowongan.model_kerja] ??
                  lowongan.model_kerja}
              </Badge>
            )}
          </div>
        </div>

        <div className="text-right">
          {lowongan.tampilkan_gaji && lowongan.gaji_min && (
            <div className="flex items-center gap-1 text-green-700 font-medium mb-2">
              <DollarSign className="w-4 h-4" />
              {formatGaji(lowongan.gaji_min)}
              {lowongan.gaji_maks && ` - ${formatGaji(lowongan.gaji_maks)}`}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Berakhir: {formatTanggal(lowongan.berakhir_pada)}
          </p>
        </div>
      </div>
    </a>
  );
}
