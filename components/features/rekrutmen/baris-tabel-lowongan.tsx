"use client";

/**
 * Baris tabel untuk mode tabel
 */

import Link from "next/link";
import {
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { MapPin, Calendar } from "lucide-react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { BadgeStatus } from "./badge-status";
import { KolomTindakan } from "./kolom-tindakan";
import type { JobPostingDomain } from "@/lib/mappers/job-posting.mapper";
import {
  labelJenisKontrak,
  labelModelKerja,
  isExpired,
} from "@/lib/mappers/job-posting.mapper";

interface BarisTabelLowonganProps {
  lowongan: JobPostingDomain;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onUbah?: () => void;
  onDuplikat: () => void;
  onTerbitkan?: () => void;
  onTutup?: () => void;
  onBukaKembali?: () => void;
  onHapus: () => void;
  isLoading?: boolean;
}

export function BarisTabelLowongan({
  lowongan,
  checked = false,
  onCheckedChange,
  onUbah,
  onDuplikat,
  onTerbitkan,
  onTutup,
  onBukaKembali,
  onHapus,
  isLoading,
}: BarisTabelLowonganProps) {
  const expired = isExpired(lowongan);

  return (
    <TableRow className={checked ? "bg-primary/[0.03]" : undefined}>
      {/* Checkbox */}
      <TableCell className="w-10 pr-0">
        <Checkbox
          checked={checked}
          onCheckedChange={(v) => onCheckedChange?.(Boolean(v))}
          aria-label={`Pilih ${lowongan.judul}`}
        />
      </TableCell>

      {/* Judul & Unit */}
      <TableCell className="py-3">
        <Link
          href={`/rekrutmen/lowongan/${lowongan.id}`}
          className="font-medium hover:underline"
        >
          {lowongan.judul}
        </Link>
        {lowongan.unit && (
          <div className="text-xs text-muted-foreground">{lowongan.unit}</div>
        )}
      </TableCell>

      {/* Jenis Kontrak */}
      <TableCell>
        {lowongan.jenisKontrak ? (
          <Badge variant="outline" className="text-xs">
            {labelJenisKontrak[lowongan.jenisKontrak]}
          </Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>

      {/* Model Kerja */}
      <TableCell>
        {lowongan.modelKerja ? (
          <Badge variant="outline" className="text-xs">
            {labelModelKerja[lowongan.modelKerja]}
          </Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>

      {/* Lokasi */}
      <TableCell>
        {lowongan.lokasi ? (
          <div className="flex items-center gap-1">
            <MapPin className="size-3 text-muted-foreground" />
            <span className="text-sm">{lowongan.lokasi}</span>
          </div>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>

      {/* Status */}
      <TableCell>
        <BadgeStatus status={lowongan.status} isExpired={expired} />
      </TableCell>

      {/* Berakhir Pada */}
      <TableCell>
        {lowongan.berakhirPada ? (
          <div className="flex items-center gap-1 text-sm">
            <Calendar className="size-3 text-muted-foreground" />
            <span>
              {format(new Date(lowongan.berakhirPada), "d MMM yyyy", {
                locale: id,
              })}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>

      {/* Diedit */}
      <TableCell className="text-sm text-muted-foreground">
        {format(new Date(lowongan.diperbaruiDi), "d MMM yyyy", {
          locale: id,
        })}
      </TableCell>

      {/* Aksi */}
      <TableCell>
        <KolomTindakan
          id={lowongan.id}
          judul={lowongan.judul}
          status={lowongan.status}
          onUbah={onUbah}
          onDuplikat={onDuplikat}
          onTerbitkan={onTerbitkan}
          onTutup={onTutup}
          onBukaKembali={onBukaKembali}
          onHapus={onHapus}
          isLoading={isLoading}
        />
      </TableCell>
    </TableRow>
  );
}
