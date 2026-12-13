"use client";

/**
 * Langkah 2 - Skor.
 *
 * 13 butir penilaian. Butir S1-S4 wajib disertai alasan.
 *
 * Isian tidak hilang saat berpindah tab: komponen tetap ter-mount
 * selama fase karyawan berjalan, jadi skor yang sudah dipilih tetap
 * ada di layar Nilai YHC dan sebaliknya.
 *
 * Tombol "Lanjut ke nilai YHC" menyimpan otomatis sebelum berpindah,
 * jadi tidak ada tombol simpan terpisah.
 */

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useStepper } from "@/components/reui/stepper";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

import { PesanGalat } from "@/components/shared/forms/pesan-galat";
import { saveSessionStep } from "@/lib/actions/sesi-satu-satu";
import {
  BUTIR_SKOR,
  LABEL_KELOMPOK_SKOR,
  TEKS_JANGKAR_SKALA,
  type DataKaryawan,
  type KelompokSkor,
} from "@/lib/sesi-satu-satu";

import { ScoreScale } from "./score-scale";

interface StepSkorProps {
  id: number;
  data?: DataKaryawan;
  onTersimpan: (step: number) => void;
  onLanjut: () => void;
}

type SkorState = Record<string, { nilai: number | null; alasan: string }>;

const KELOMPOK: KelompokSkor[] = ["kepuasan", "keterlibatan", "aspekKerja"];

export function StepSkor({ id, data, onTersimpan, onLanjut }: StepSkorProps) {
  const { activeStep } = useStepper();

  const [skor, setSkor] = useState<SkorState>({});
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const [terkotor, setTerkotor] = useState(false);

  useEffect(() => {
    if (!data) return;
    const hasil: SkorState = {};
    for (const butir of BUTIR_SKOR) {
      const tersimpan = data.skor.find((s) => s.butir === butir.code);
      hasil[butir.code] = {
        nilai: tersimpan?.nilai ?? null,
        alasan: tersimpan?.alasan ?? "",
      };
    }
    setSkor(hasil);
  }, [data]);

  function ubahNilai(kode: string, nilaiBaru: number | null) {
    setTerkotor(true);
    setSkor((sebelumnya) => ({
      ...sebelumnya,
      [kode]: { ...sebelumnya[kode], nilai: nilaiBaru },
    }));
  }

  function ubahAlasan(kode: string, alasanBaru: string) {
    setTerkotor(true);
    setSkor((sebelumnya) => ({
      ...sebelumnya,
      [kode]: { ...sebelumnya[kode], alasan: alasanBaru },
    }));
  }

  /**
   * Simpan skor.
   *
   * `diam` dipakai untuk simpan otomatis saat langkah ditinggalkan,
   * supaya tidak muncul toast di layar yang sedang dibuka.
   */
  async function simpan(diam = false): Promise<boolean> {
    setMenyimpan(true);
    setGalat({});

    const hasil = await saveSessionStep(id, 2, skor);

    setMenyimpan(false);

    if (!hasil.berhasil) {
      setGalat(hasil.detail ?? {});
      toast.error(hasil.galat);
      return false;
    }

    setTerkotor(false);
    if (!diam) {
      toast.success("Skor tersimpan");
    }
    onTersimpan(2);
    return true;
  }

  // Simpan otomatis ketika langkah ditinggalkan (pindah tab lewat navigasi).
  const refSimpan = useRef(simpan);
  useEffect(() => {
    refSimpan.current = simpan;
  });

  const aktif = activeStep === 2;
  const sebelumnyaAktif = useRef(aktif);
  useEffect(() => {
    if (sebelumnyaAktif.current && !aktif && terkotor) {
      void refSimpan.current(true);
    }
    sebelumnyaAktif.current = aktif;
  }, [aktif, terkotor]);

  /** Simpan dulu, baru pindah ke Nilai YHC. */
  async function lanjut() {
    const berhasil = await simpan();
    if (!berhasil) return;
    onLanjut();
  }

  return (
    <div className="space-y-4">
      {KELOMPOK.map((kelompok) => (
        <Card key={kelompok}>
          <CardHeader>
            <CardTitle>{LABEL_KELOMPOK_SKOR[kelompok]}</CardTitle>
            <CardDescription>
              {TEKS_JANGKAR_SKALA[
                kelompok === "kepuasan"
                  ? "kepuasan"
                  : kelompok === "keterlibatan"
                    ? "keterlibatan"
                    : "aspekKerja"
              ]}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {BUTIR_SKOR.filter((b) => b.group === kelompok).map((butir) => (
              <Field key={butir.code}>
                <FieldLabel>
                  {butir.code}. {butir.label}
                  {butir.code === "E5" && (
                    <span className="ml-2 rounded-md bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      eNPS · {TEKS_JANGKAR_SKALA.rekomendasi}
                    </span>
                  )}
                </FieldLabel>
                <ScoreScale
                  idPrefix={`skor-${butir.code}`}
                  value={skor[butir.code]?.nilai ?? null}
                  min={butir.min}
                  max={butir.max}
                  onChange={(nilai) => ubahNilai(butir.code, nilai)}
                />
                <PesanGalat pesan={galat[butir.code]} />

                {butir.needsReason && (
                  <>
                    <Textarea
                      placeholder="Alasan atas skor yang dipilih (wajib)"
                      value={skor[butir.code]?.alasan ?? ""}
                      maxLength={1000}
                      rows={3}
                      onChange={(e) => ubahAlasan(butir.code, e.target.value)}
                    />
                    <PesanGalat pesan={galat[`${butir.code}.alasan`]} />
                  </>
                )}
              </Field>
            ))}
          </CardContent>
        </Card>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button onClick={lanjut} disabled={menyimpan}>
          {menyimpan ? "Menyimpan..." : "Lanjut ke nilai YHC"}
        </Button>
      </div>
    </div>
  );
}
