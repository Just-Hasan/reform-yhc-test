"use client";

/**
 * Komponen daftar kegiatan/event HC (Table UI)
 */

import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KegiatanActions } from "@/components/dialog-kegiatan";
import type { Kegiatan, JenisKegiatan } from "@/lib/schemas/kegiatan";
import { Calendar, Search, MapPin, Video, ExternalLink } from "lucide-react";

interface DaftarKegiatanProps {
  kegiatan: Kegiatan[];
  onSuccess?: () => void;
}

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatTanggal(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  return `${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}`;
}

function formatJam(jam: string): string {
  const [hours, minutes] = jam.split(":");
  return `${hours}:${minutes}`;
}

function isUpcoming(tanggal: string): boolean {
  const hariIni = new Date().toISOString().split("T")[0];
  return tanggal >= hariIni;
}

export function DaftarKegiatan({ kegiatan, onSuccess }: DaftarKegiatanProps) {
  const [pencarian, setPencarian] = useState("");
  const [jenisFilter, setJenisFilter] = useState<JenisKegiatan | "all">("all");
  const [urutkan, setUrutkan] = useState<"terbaru" | "terlama">("terbaru");

  const dataTerfilter = useMemo(() => {
    let hasil = [...kegiatan];

    // Filter berdasarkan pencarian
    if (pencarian.trim()) {
      const cari = pencarian.toLowerCase();
      hasil = hasil.filter(
        (item) =>
          item.nama.toLowerCase().includes(cari) ||
          item.deskripsi?.toLowerCase().includes(cari) ||
          item.lokasi?.toLowerCase().includes(cari)
      );
    }

    // Filter berdasarkan jenis
    if (jenisFilter !== "all") {
      hasil = hasil.filter((item) => item.jenis === jenisFilter);
    }

    // Sort
    hasil.sort((a, b) => {
      const compareTanggal = a.tanggal.localeCompare(b.tanggal);
      if (urutkan === "terbaru") {
        return -compareTanggal;
      }
      return compareTanggal;
    });

    return hasil;
  }, [kegiatan, pencarian, jenisFilter, urutkan]);

  return (
    <div className="space-y-4">
      {/* Filter & Sort */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama atau deskripsi..."
            value={pencarian}
            onChange={(e) => setPencarian(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={jenisFilter}
          onValueChange={(value) => setJenisFilter(value as JenisKegiatan | "all")}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Jenis" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Jenis</SelectItem>
            <SelectItem value="offline">
              <div className="flex items-center gap-2">
                <MapPin className="size-3" />
                <span>Offline</span>
              </div>
            </SelectItem>
            <SelectItem value="online">
              <div className="flex items-center gap-2">
                <Video className="size-3" />
                <span>Online</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        <Select value={urutkan} onValueChange={(value) => setUrutkan(value as typeof urutkan)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Urutkan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="terbaru">Terbaru</SelectItem>
            <SelectItem value="terlama">Terlama</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {dataTerfilter.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-4">
            <Calendar className="size-6 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground">
            {pencarian || jenisFilter !== "all"
              ? "Tidak ada hasil pencarian"
              : "Belum ada data kegiatan"}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tanggal & Waktu</TableHead>
              <TableHead>Nama Kegiatan</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Lokasi / Link</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dataTerfilter.map((item) => {
              const upcoming = isUpcoming(item.tanggal);

              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="font-medium">{formatTanggal(item.tanggal)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatJam(item.jam_mulai)} - {formatJam(item.jam_selesai)}
                      </p>
                      {upcoming && (
                        <Badge variant="secondary" className="text-xs">
                          Mendatang
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="font-medium">{item.nama}</p>
                      {item.deskripsi && (
                        <p className="text-xs text-muted-foreground line-clamp-2 max-w-[300px]">
                          {item.deskripsi}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        item.jenis === "offline"
                          ? "border-blue-500 text-blue-600"
                          : "border-green-500 text-green-600"
                      }
                    >
                      <div className="flex items-center gap-1">
                        {item.jenis === "offline" ? (
                          <MapPin className="size-3" />
                        ) : (
                          <Video className="size-3" />
                        )}
                        <span>{item.jenis === "offline" ? "Offline" : "Online"}</span>
                      </div>
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {item.jenis === "offline" ? (
                      <span className="text-sm">{item.lokasi || "-"}</span>
                    ) : item.link_online ? (
                      <a
                        href={item.link_online}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
                      >
                        {item.link_online.length > 30
                          ? `${item.link_online.substring(0, 30)}...`
                          : item.link_online}
                        <ExternalLink className="size-3" />
                      </a>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <KegiatanActions kegiatan={item} onSuccess={onSuccess} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
