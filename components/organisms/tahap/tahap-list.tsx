"use client";

/**
 * Komponen untuk menampilkan dan mengelola tahap pekerjaan
 * Client component untuk mendukung edit dialog
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EditTahapDialog } from "../action/edit-tahap-dialog";

interface TahapItem {
  id: number;
  nama: string;
  status: string;
  tanggal?: string | null;
  tanggal_mulai?: string | null;
  catatan?: string | null;
  alasan?: string | null;
}

interface TahapListProps {
  tahap: TahapItem[];
  pekerjaanId: number;
  canEdit?: boolean;
  seriId?: number | null;
}

export function TahapList({ tahap, pekerjaanId, canEdit = true, seriId }: TahapListProps) {
  // Hitung persentase
  const totalNonBatal = tahap.filter(t => t.status !== "dibatalkan").length;
  const tahapSelesai = tahap.filter(t => t.status === "selesai").length;
  const persentase = totalNonBatal > 0 ? Math.round((tahapSelesai / totalNonBatal) * 100) : 0;

  const statusBadge: Record<string, { variant: "secondary" | "default" | "outline" | "destructive"; label: string; className?: string }> = {
    belum_mulai: { variant: "secondary", label: "Belum Mulai" },
    sedang_jalan: { variant: "outline", label: "Sedang Jalan" },
    tertunda: { variant: "destructive", label: "Tertunda" },
    selesai: { variant: "default", label: "Selesai" },
    dibatalkan: { variant: "destructive", label: "Dibatalkan" },
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Tahap Pekerjaan</CardTitle>
          <div className="text-right">
            <p className="text-2xl font-bold">{persentase}%</p>
            <p className="text-xs text-muted-foreground">
              {tahapSelesai} dari {totalNonBatal} tahap selesai
            </p>
          </div>
        </div>
        {/* Simple Progress Bar */}
        <div className="mt-2 h-2 w-full bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${persentase}%` }}
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {tahap.map((t, index) => {
            const badge = statusBadge[t.status] ?? { variant: "secondary", label: t.status };

            return (
              <div key={t.id} className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    t.status === "selesai"
                      ? "bg-green-500 text-white"
                      : t.status === "dibatalkan"
                      ? "bg-red-200 text-red-700"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {index + 1}
                  </div>
                  {index < tahap.length - 1 && (
                    <div className="w-0.5 h-8 bg-border mt-1" />
                  )}
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm">{t.nama}</p>
                    <div className="flex items-center gap-2">
                      <Badge variant={badge.variant} className="text-xs">
                        {badge.label}
                      </Badge>
                      {canEdit && (
                        <EditTahapDialog tahap={t} pekerjaanId={pekerjaanId} seriId={seriId} />
                      )}
                    </div>
                  </div>
                  {(t.tanggal_mulai || t.tanggal) && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {t.tanggal_mulai && new Date(t.tanggal_mulai).toLocaleDateString("id-ID", { timeZone: "Asia/Makassar" })}
                      {(t.tanggal_mulai && t.tanggal) && " - "}
                      {t.tanggal && new Date(t.tanggal).toLocaleDateString("id-ID", { timeZone: "Asia/Makassar" })}
                    </p>
                  )}
                  {t.catatan && (
                    <p className="text-xs text-muted-foreground mt-1 italic">
                      📝 {t.catatan}
                    </p>
                  )}
                  {t.alasan && (
                    <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs">
                      <p className="font-medium text-yellow-700">Alasan:</p>
                      <p className="text-yellow-800">{t.alasan}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
