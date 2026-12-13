"use client";

/**
 * Panel sidebar untuk menampilkan daftar kegiatan hari tertentu
 */

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { KejadianKegiatan } from "@/lib/schemas/kegiatan";
import { MapPin, Video, ExternalLink, Plus, Calendar } from "lucide-react";

interface PanelHariProps {
  tanggal: string;
  kejadian: KejadianKegiatan[];
  onTambah: () => void;
  onEdit: (kejadian: KejadianKegiatan) => void;
  canWrite: boolean;
}

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function formatTanggal(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  return `${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}`;
}

function formatJam(jam: string): string {
  const [hours, minutes] = jam.split(":");
  return `${hours}:${minutes}`;
}

function getHariIndonesia(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  const date = new Date(tahun, bulan - 1, hari);
  return HARI[date.getDay()];
}

export function PanelHari({ tanggal, kejadian, onTambah, onEdit, canWrite }: PanelHariProps) {
  const sortedKejadian = [...kejadian].sort((a, b) =>
    a.jamMulai.localeCompare(b.jamMulai)
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{getHariIndonesia(tanggal)}</p>
            <h3 className="font-semibold">{formatTanggal(tanggal)}</h3>
          </div>
          {canWrite && (
            <Button size="sm" onClick={onTambah}>
              <Plus className="size-4 mr-1" />
              Tambah
            </Button>
          )}
        </div>
      </div>

      {/* List */}
      <ScrollArea className="flex-1">
        {sortedKejadian.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <Calendar className="size-6 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground mb-2">Tidak ada kegiatan</p>
            {canWrite && (
              <Button variant="outline" size="sm" onClick={onTambah}>
                <Plus className="size-4 mr-1" />
                Tambah Kegiatan
              </Button>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-3">
            {sortedKejadian.map((item) => (
              <Card
                key={item.id}
                className="cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => onEdit(item)}
              >
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div
                      className={`size-8 rounded-full flex items-center justify-center shrink-0 ${
                        item.jenis === "offline"
                          ? "bg-blue-100 text-blue-600"
                          : "bg-green-100 text-green-600"
                      }`}
                    >
                      {item.jenis === "offline" ? (
                        <MapPin className="size-4" />
                      ) : (
                        <Video className="size-4" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{item.judul}</p>
                        {item.isOverride && (
                          <Badge variant="outline" className="text-xs shrink-0">
                            Diedit
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatJam(item.jamMulai)} - {formatJam(item.jamSelesai)}
                      </p>
                      {item.jenis === "offline" && item.lokasi && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <MapPin className="size-3" />
                          {item.lokasi}
                        </p>
                      )}
                      {item.jenis === "online" && item.linkOnline && (
                        <a
                          href={item.linkOnline}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 flex items-center gap-1 mt-1 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink className="size-3" />
                          Buka link
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
