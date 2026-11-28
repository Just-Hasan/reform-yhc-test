/**
 * Daftar kegiatan mendatang di beranda.
 */

import { CalendarDays, MapPin, Video } from "lucide-react";
import { format, isValid, parseISO } from "date-fns";
import { id } from "date-fns/locale";

import type { Kegiatan } from "@/lib/schemas/kegiatan";

export function DaftarKegiatanMendatang({
  kegiatan,
}: {
  kegiatan: Kegiatan[];
}) {
  if (kegiatan.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <CalendarDays className="size-8 text-muted-foreground/60" />
        <p className="text-sm font-medium">Tidak ada kegiatan mendatang</p>
        <p className="text-xs text-muted-foreground">
          Agenda kegiatan akan tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {kegiatan.map((item) => {
        const tanggal = parseISO(item.tanggal);
        const valid = isValid(tanggal);

        return (
          <div
            key={item.id}
            className="flex items-start gap-3 rounded-lg border border-transparent p-2.5 transition-colors hover:border-border hover:bg-accent/40"
          >
            <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary/20 text-secondary-foreground">
              <span className="text-[10px] font-medium uppercase">
                {valid ? format(tanggal, "MMM", { locale: id }) : "-"}
              </span>
              <span className="text-sm font-bold leading-none">
                {valid ? format(tanggal, "d", { locale: id }) : "-"}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-sm font-medium">{item.nama}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {item.jam_mulai?.slice(0, 5)} – {item.jam_selesai?.slice(0, 5)}
                </span>
                {item.lokasi && (
                  <span className="flex items-center gap-1 truncate">
                    <MapPin className="size-3" />
                    {item.lokasi}
                  </span>
                )}
                {item.link_online && (
                  <span className="flex items-center gap-1">
                    <Video className="size-3" />
                    Online
                  </span>
                )}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
