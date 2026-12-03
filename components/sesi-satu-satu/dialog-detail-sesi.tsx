"use client";

/**
 * Dialog detail satu sesi satu-satu.
 *
 * Menampilkan ringkasan lengkap (identitas sesi, skor + kategori eNPS,
 * nilai YHC, percakapan, masukan, dan isu) ketika pengguna mengklik sesi
 * pada daftar sesi.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

import { ambilDetailSesi } from "@/lib/actions/sesi-satu-satu";
import {
  BUTIR_ASPEK_KERJA,
  BUTIR_KEPUASAN,
  BUTIR_KETERLIBATAN,
  BUTIR_SKOR,
  LABEL_KATEGORI_ENPS,
  LABEL_STATUS_SESI,
  LABEL_STATUS_TINDAK_LANJUT,
  LEVEL_MASUKAN,
  PERTANYAAN_PERCAKAPAN,
  faseDariLangkah,
  formatRata,
  kategoriEnps,
  kodeSesiDeskriptif,
  labelKlaster,
  labelSubIsu,
  type DetailSesi,
  type KategoriEnps,
} from "@/lib/sesi-satu-satu";

interface DialogDetailSesiProps {
  sesiId: number | null;
  onTutup: () => void;
}

const GAYA_BADGE_ENPS: Record<KategoriEnps, string> = {
  promotor: "bg-emerald-100 text-emerald-800 border-emerald-200",
  pasif: "bg-amber-100 text-amber-800 border-amber-200",
  detraktor: "bg-rose-100 text-rose-800 border-rose-200",
};

function rataButir(
  skor: DetailSesi["skor"],
  kode: readonly string[]
): number | null {
  const nilai = skor
    .filter((s) => kode.includes(s.butir) && s.nilai !== null)
    .map((s) => s.nilai as number);
  if (nilai.length === 0) return null;
  return nilai.reduce((a, b) => a + b, 0) / nilai.length;
}

export function DialogDetailSesi({ sesiId, onTutup }: DialogDetailSesiProps) {
  const [hasilMuat, setHasilMuat] = useState<{
    id: number;
    detail: DetailSesi | null;
    galat: string | null;
  } | null>(null);

  useEffect(() => {
    if (sesiId === null) return;

    let batal = false;

    ambilDetailSesi(sesiId).then((hasil) => {
      if (batal) return;
      if (!hasil.berhasil || !hasil.data) {
        setHasilMuat({
          id: sesiId,
          detail: null,
          galat: hasil.berhasil ? "Detail tidak tersedia." : hasil.galat,
        });
        return;
      }
      setHasilMuat({ id: sesiId, detail: hasil.data, galat: null });
    });

    return () => {
      batal = true;
    };
  }, [sesiId]);

  const memuat = sesiId !== null && hasilMuat?.id !== sesiId;
  const detail = hasilMuat?.id === sesiId ? hasilMuat.detail : null;
  const galat = hasilMuat?.id === sesiId ? hasilMuat.galat : null;

  const e5 = detail?.skor.find((s) => s.butir === "E5")?.nilai ?? null;
  const kategori = kategoriEnps(e5);
  const judul = detail
    ? kodeSesiDeskriptif(detail.sesi.kode, e5)
    : "Detail sesi";

  return (
    <Dialog open={sesiId !== null} onOpenChange={(open) => !open && onTutup()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle>{judul}</DialogTitle>
            {kategori && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${GAYA_BADGE_ENPS[kategori]}`}
              >
                {LABEL_KATEGORI_ENPS[kategori]} · {e5}
              </span>
            )}
            {detail && (
              <Badge variant="outline">
                {LABEL_STATUS_SESI[detail.sesi.status] ?? detail.sesi.status}
              </Badge>
            )}
          </div>
          <DialogDescription>
            {detail
              ? `${detail.sesi.tanggal} · ${detail.unit_nama ?? "Unit belum dipilih"}${detail.unit_kelompok ? ` (${detail.unit_kelompok})` : ""}`
              : "Memuat informasi sesi satu-satu."}
          </DialogDescription>
        </DialogHeader>

        {memuat && (
          <div className="space-y-3 py-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!memuat && galat && (
          <p className="text-sm text-destructive">{galat}</p>
        )}

        {!memuat && detail && (
          <div className="space-y-5 text-sm">
            {/* Identitas & Persiapan */}
            <section className="grid gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
              <div>
                <span className="text-xs text-muted-foreground">Identitas</span>
                <p className="font-medium">{detail.nama_penutur ?? "Anonim"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Fase saat ini</span>
                <p className="font-medium capitalize">
                  {faseDariLangkah(detail.sesi.langkah_terakhir)}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Masa & status kerja</span>
                <p>
                  {detail.sesi.masa_kerja ?? "-"} ·{" "}
                  {detail.sesi.status_kerja ?? "-"}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Kanal</span>
                <p>{detail.sesi.kanal ?? "-"}</p>
              </div>
            </section>

            {/* Ringkasan Skor & eNPS */}
            <section className="space-y-3">
              <h3 className="font-semibold">Skor & Employee Net Promoter Score</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <KartuMini
                  label="eNPS (E5)"
                  nilai={
                    e5 !== null
                      ? `${e5} (${kategori ? LABEL_KATEGORI_ENPS[kategori] : "-"})`
                      : "-"
                  }
                />
                <KartuMini
                  label="Kepuasan (S1–S4)"
                  nilai={formatRata(rataButir(detail.skor, BUTIR_KEPUASAN))}
                />
                <KartuMini
                  label="Keterlibatan (E1–E4)"
                  nilai={formatRata(rataButir(detail.skor, BUTIR_KETERLIBATAN))}
                />
                <KartuMini
                  label="Aspek kerja (A1–A6)"
                  nilai={formatRata(rataButir(detail.skor, BUTIR_ASPEK_KERJA))}
                />
              </div>

              {detail.skor.length > 0 ? (
                <div className="space-y-1.5 rounded-lg border p-3">
                  {BUTIR_SKOR.map((butir) => {
                    const tersimpan = detail.skor.find(
                      (s) => s.butir === butir.code
                    );
                    return (
                      <div
                        key={butir.code}
                        className="flex flex-col gap-0.5 border-b pb-1.5 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {butir.code}
                            </span>{" "}
                            · {butir.label}
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {tersimpan?.nilai ?? "Tidak menjawab"}
                          </span>
                        </div>
                        {tersimpan?.alasan && (
                          <p className="text-xs text-muted-foreground">
                            Alasan: {tersimpan.alasan}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted-foreground">Skor belum diisi.</p>
              )}
            </section>

            <Separator />

            {/* Nilai YHC */}
            <section className="space-y-2">
              <h3 className="font-semibold">Nilai YHC</h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                <li>
                  <span className="text-muted-foreground">Paling sesuai diri (N1): </span>
                  <span className="font-medium">{detail.sesi.nilai_n1 ?? "-"}</span>
                </li>
                <li>
                  <span className="text-muted-foreground">Perlu diperkuat (N2): </span>
                  <span className="font-medium">{detail.sesi.nilai_n2 ?? "-"}</span>
                </li>
                <li>
                  <span className="text-muted-foreground">Paling hidup (N3): </span>
                  <span className="font-medium">{detail.sesi.nilai_n3 ?? "-"}</span>
                  {detail.sesi.alasan_n3 && (
                    <span className="block text-xs text-muted-foreground">
                      {detail.sesi.alasan_n3}
                    </span>
                  )}
                </li>
                <li>
                  <span className="text-muted-foreground">Paling kurang (N4): </span>
                  <span className="font-medium">{detail.sesi.nilai_n4 ?? "-"}</span>
                  {detail.sesi.alasan_n4 && (
                    <span className="block text-xs text-muted-foreground">
                      {detail.sesi.alasan_n4}
                    </span>
                  )}
                </li>
              </ul>
            </section>

            <Separator />

            {/* Percakapan & Masukan */}
            <section className="space-y-2">
              <h3 className="font-semibold">Percakapan & Masukan</h3>
              <div className="space-y-2">
                {PERTANYAAN_PERCAKAPAN.map((tanya, i) => {
                  const kunci = `percakapan_${i + 1}` as keyof DetailSesi["sesi"];
                  const isi = detail.sesi[kunci] as string | null;
                  if (!isi) return null;
                  return (
                    <div key={kunci} className="rounded-md bg-muted/30 p-2.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        {i + 1}. {tanya}
                      </p>
                      <p className="mt-1 whitespace-pre-line">{isi}</p>
                    </div>
                  );
                })}
                {LEVEL_MASUKAN.map((level) => {
                  const baik = detail.sesi[
                    `masukan_${level.code}_baik` as keyof DetailSesi["sesi"]
                  ] as string | null;
                  const perbaiki = detail.sesi[
                    `masukan_${level.code}_perbaiki` as keyof DetailSesi["sesi"]
                  ] as string | null;
                  if (!baik && !perbaiki) return null;
                  return (
                    <div key={level.code} className="rounded-md border p-2.5">
                      <p className="text-xs font-semibold">{level.label}</p>
                      {baik && (
                        <p className="mt-1 text-xs">
                          <span className="text-muted-foreground">Sudah baik: </span>
                          {baik}
                        </p>
                      )}
                      {perbaiki && (
                        <p className="mt-1 text-xs">
                          <span className="text-muted-foreground">Perlu diperbaiki: </span>
                          {perbaiki}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <Separator />

            {/* Isu */}
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Isu yang Dicatat</h3>
                {detail.sesi.isu_menyangkut_atasan && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    <AlertTriangle className="size-3" />
                    Menyangkut atasan langsung
                  </span>
                )}
              </div>
              {detail.isu.length === 0 ? (
                <p className="text-muted-foreground">Tidak ada isu dicatat.</p>
              ) : (
                <ul className="space-y-2">
                  {detail.isu.map((item) => (
                    <li key={item.id} className="rounded-lg border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">
                          {item.sub_isu} · {labelSubIsu(item.sub_isu)}
                        </p>
                        <Badge variant="outline">
                          {LABEL_STATUS_TINDAK_LANJUT[item.status_tindak_lanjut] ??
                            item.status_tindak_lanjut}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {labelKlaster(item.klaster)} · Urgensi {item.urgensi} ·
                        Jalur {item.jalur} · Izin eskalasi {item.izin_eskalasi}
                      </p>
                      {item.ringkasan && (
                        <p className="mt-1.5">{item.ringkasan}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={onTutup}>
            Tutup
          </Button>
          {detail && (
            <Button
              nativeButton={false}
              render={<Link href={`/sesi-satu-satu/${detail.sesi.id}/isi`} />}
            >
              <ExternalLink className="size-4" />
              {detail.sesi.status === "draf"
                ? "Lanjutkan pengisian"
                : "Buka halaman sesi"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function KartuMini({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="rounded-lg border p-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{nilai}</p>
    </div>
  );
}
