"use client";

/**
 * Langkah 6 - Tinjau & simpan.
 *
 * Ringkasan isi sesi. Peringatan U1 dan penanda atasan ditampilkan di
 * sini supaya tidak hilang saat sesi ditutup.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { finalizeOneOnOneSession } from "@/lib/actions/sesi-satu-satu";
import {
  BUTIR_SKOR,
  KLASTER_ISU,
  labelSubIsu,
  type DataFase,
} from "@/lib/sesi-satu-satu";

interface StepTinjauProps {
  id: number;
  data: DataFase;
  onSelesai: () => void;
}

export function StepTinjau({ id, data, onSelesai }: StepTinjauProps) {
  const router = useRouter();
  const [menyimpan, setMenyimpan] = useState(false);

  const isu = data.pelaksana?.isu ?? [];
  const isuU1 = isu.filter((item) => item.urgensi === "U1");
  const menyangkutAtasan = data.pelaksana?.isu_menyangkut_atasan ?? false;

  async function selesaikan() {
    setMenyimpan(true);
    const hasil = await finalizeOneOnOneSession(id);
    setMenyimpan(false);

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return;
    }

    toast.success(`Sesi ${hasil.data?.kode ?? ""} berhasil disimpan`);
    router.refresh();
    onSelesai();
  }

  return (
    <div className="space-y-4">
      {isuU1.length > 0 && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>
            Sesi ini memiliki {isuU1.length} isu dengan urgensi Mendesak (U1)
          </AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-5">
              {isuU1.map((item) => (
                <li key={item.id}>
                  {item.sub_isu} · {labelSubIsu(item.sub_isu)}
                  {item.ringkasan ? ` — ${item.ringkasan}` : ""}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {menyangkutAtasan && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Isu menyangkut atasan langsung</AlertTitle>
          <AlertDescription>
            Sesi ini ditandai berkaitan dengan atasan langsung. Tindak
            lanjutkan perlu melibatkan atasan yang relevan.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Ringkasan sesi</CardTitle>
          <CardDescription>
            Periksa kembali sebelum menyimpan. Sesi yang sudah disimpan tidak
            dapat diubah.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Bagian judul="Persiapan">
            <ul className="space-y-1 text-sm">
              <li>Tanggal: {data.persiapan?.tanggal ?? "-"}</li>
              <li>Masa kerja: {data.persiapan?.masa_kerja ?? "-"}</li>
              <li>Status kerja: {data.persiapan?.status_kerja ?? "-"}</li>
              <li>Kanal: {data.persiapan?.kanal ?? "-"}</li>
              <li>
                Identitas:{" "}
                {data.persiapan?.identitas === "pakai_nama"
                  ? "memakai nama"
                  : "anonim"}
              </li>
              <li>
                Skrip kerahasiaan:{" "}
                {data.persiapan?.skrip_dibacakan ? "sudah dibacakan" : "belum"}
              </li>
            </ul>
          </Bagian>

          <Separator />

          <Bagian judul="Nilai YHC">
            <ul className="space-y-1 text-sm">
              <li>
                Paling sesuai dengan diri sendiri: {data.karyawan?.nilai_n1 ?? "-"}
              </li>
              <li>
                Masih perlu diperkuat: {data.karyawan?.nilai_n2 ?? "-"}
              </li>
              <li>
                Paling terlihat hidup: {data.karyawan?.nilai_n3 ?? "-"}
              </li>
              <li>Paling kurang: {data.karyawan?.nilai_n4 ?? "-"}</li>
            </ul>
          </Bagian>

          <Separator />

          <Bagian judul="Skor">
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {BUTIR_SKOR.map((butir) => {
                const tersimpan = data.karyawan?.skor.find(
                  (s) => s.butir === butir.code
                );
                return (
                  <li key={butir.code}>
                    <span className="text-muted-foreground">{butir.code}</span>{" "}
                    {tersimpan?.nilai ?? "tidak menjawab"}
                  </li>
                );
              })}
            </ul>
          </Bagian>

          <Separator />

          <Bagian judul="Isu">
            {isu.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada isu yang dicatat.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {isu.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border p-3"
                  >
                    <p className="font-medium">
                      {item.sub_isu} · {labelSubIsu(item.sub_isu)}
                    </p>
                    <p className="text-muted-foreground">
                      {KLASTER_ISU.find((k) => k.code === item.klaster)?.name ??
                        item.klaster}
                    </p>
                    {item.ringkasan && (
                      <p className="mt-1">{item.ringkasan}</p>
                    )}
                    <p className="mt-1 text-muted-foreground">
                      Urgensi {item.urgensi} · Jalur {item.jalur} · Izin
                      eskalasi {item.izin_eskalasi}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Bagian>
        </CardContent>
      </Card>

      <Button onClick={selesaikan} disabled={menyimpan}>
        {menyimpan ? "Menyimpan..." : "Simpan dan selesaikan sesi"}
      </Button>
    </div>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{judul}</p>
      {children}
    </div>
  );
}
