/**
 * Kartu statistik untuk dashboard beranda.
 */

import Link from "next/link";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface KartuStatistikProps {
  label: string;
  nilai: string | number;
  keterangan?: string;
  ikon: LucideIcon;
  /** Warna ikon dalam format hex, mis. "#6366f1". */
  warna?: string;
  tautan?: string;
  className?: string;
}

export function KartuStatistik({
  label,
  nilai,
  keterangan,
  ikon: Ikon,
  warna = "#6366f1",
  tautan,
  className,
}: KartuStatistikProps) {
  const isiKartu = (
    <>
      <div
        className="flex size-10 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${warna}1f`, color: warna }}
      >
        <Ikon className="size-5" />
      </div>

      <div className="mt-4 space-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tabular-nums">{nilai}</p>
        {keterangan && (
          <p className="text-xs text-muted-foreground">{keterangan}</p>
        )}
      </div>
    </>
  );

  return (
    <Card
      className={cn(
        "transition-colors",
        tautan && "hover:bg-accent/30",
        className
      )}
    >
      <div className="p-5">
        {tautan ? (
          <Link href={tautan} className="block">
            {isiKartu}
          </Link>
        ) : (
          isiKartu
        )}
      </div>
    </Card>
  );
}
