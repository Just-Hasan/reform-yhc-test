"use client";

/**
 * Card untuk menampilkan lowongan di mode grid
 */

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { BadgeStatus } from "./badge-status";
import type { JobPostingDomain } from "@/lib/mappers/job-posting.mapper";
import { labelJenisKontrak, labelModelKerja, isExpired } from "@/lib/mappers/job-posting.mapper";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";

interface KartuLowonganProps {
  lowongan: JobPostingDomain;
}

export function KartuLowongan({ lowongan }: KartuLowonganProps) {
  const expired = isExpired(lowongan);

  // Hitung sisa hari secara deterministik berbasis tanggal WITA
  let sisaHari: number | null = null;
  if (lowongan.status === "terbit" && lowongan.berakhirPada) {
    const [ty, tm, td] = tanggalHariIniWita().split("-").map(Number);
    const [ey, em, ed] = lowongan.berakhirPada.split("T")[0].split("-").map(Number);
    const todayUtc = Date.UTC(ty, tm - 1, td);
    const endUtc = Date.UTC(ey, em - 1, ed);
    const diffDays = Math.ceil((endUtc - todayUtc) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0) {
      sisaHari = diffDays;
    }
  }

  return (
    <Link href={`/rekrutmen/lowongan/${lowongan.id}`}>
      <Card className="h-full transition-colors hover:bg-muted/50 cursor-pointer">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-base font-medium line-clamp-2">
                {lowongan.judul}
              </CardTitle>
              {lowongan.unit && (
                <CardDescription className="mt-1 line-clamp-1">
                  {lowongan.unit}
                </CardDescription>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Lokasi */}
          {lowongan.lokasi && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" />
              <span>{lowongan.lokasi}</span>
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap gap-1">
            {lowongan.jenisKontrak && (
              <Badge variant="outline" className="text-xs">
                {labelJenisKontrak[lowongan.jenisKontrak]}
              </Badge>
            )}
            {lowongan.modelKerja && (
              <Badge variant="outline" className="text-xs">
                {labelModelKerja[lowongan.modelKerja]}
              </Badge>
            )}
            <BadgeStatus status={lowongan.status} isExpired={expired} />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            {/* Sisa hari */}
            {sisaHari !== null ? (
              <span>
                {sisaHari === 0
                  ? "Berakhir hari ini"
                  : sisaHari === 1
                    ? "1 hari lagi"
                    : `${sisaHari} hari lagi`}
              </span>
            ) : lowongan.berakhirPada && !expired ? (
              <span className="flex items-center gap-1">
                <Calendar className="size-3" />
                {format(new Date(lowongan.berakhirPada), "d MMM yyyy", { locale: id })}
              </span>
            ) : (
              <span></span>
            )}

            {/* Jumlah posisi */}
            <span>
              {lowongan.jumlahPosisi === 1
                ? "1 posisi"
                : `${lowongan.jumlahPosisi} posisi`}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
