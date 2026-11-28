"use client";

/**
 * Langkah 4 - Percakapan & masukan.
 *
 * Enam pertanyaan percakapan dan masukan pada tiga level (YHC, unit kerja,
 * atasan langsung) untuk hal yang sudah baik dan yang perlu diperbaiki.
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

import { PesanGalat } from "./pesan-galat";
import { saveSessionStep } from "@/lib/actions/sesi-satu-satu";
import {
  LEVEL_MASUKAN,
  PERTANYAAN_PERCAKAPAN,
  type DataPelaksana,
} from "@/lib/sesi-satu-satu";

interface StepPercakapanProps {
  id: number;
  data?: DataPelaksana;
  onTersimpan: (step: number) => void;
  onLanjut: () => void;
}

const KETERANGAN_MASUKAN: Record<string, string> = {
  baik: "Yang sudah baik",
  perbaiki: "Yang perlu diperbaiki",
};

export function StepPercakapan({
  id,
  data,
  onTersimpan,
  onLanjut,
}: StepPercakapanProps) {
  const [jawaban, setJawaban] = useState<Record<string, string>>({});
  const [masukan, setMasukan] = useState<Record<string, string>>({});
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const [terkotor, setTerkotor] = useState(false);

  const { activeStep } = useStepper();

  useEffect(() => {
    if (!data) return;
    const sumber = data as unknown as Record<string, string | null>;
    const baru: Record<string, string> = {};
    for (let i = 1; i <= PERTANYAAN_PERCAKAPAN.length; i += 1) {
      baru[`percakapan_${i}`] = sumber[`percakapan_${i}`] ?? "";
    }
    setJawaban(baru);

    const baruMasukan: Record<string, string> = {};
    for (const level of LEVEL_MASUKAN) {
      baruMasukan[`masukan_${level.code}_baik`] =
        sumber[`masukan_${level.code}_baik`] ?? "";
      baruMasukan[`masukan_${level.code}_perbaiki`] =
        sumber[`masukan_${level.code}_perbaiki`] ?? "";
    }
    setMasukan(baruMasukan);
  }, [data]);

  async function simpan(diam = false): Promise<boolean> {
    setMenyimpan(true);
    setGalat({});

    const hasil = await saveSessionStep(id, 4, {
      ...jawaban,
      ...masukan,
    });

    setMenyimpan(false);

    if (!hasil.berhasil) {
      setGalat(hasil.detail ?? {});
      toast.error(hasil.galat);
      return false;
    }

    setTerkotor(false);
    if (!diam) {
      toast.success("Percakapan tersimpan");
    }
    onTersimpan(4);
    return true;
  }

  // Simpan otomatis ketika langkah ditinggalkan (pindah tab lewat navigasi).
  const refSimpan = useRef(simpan);
  useEffect(() => {
    refSimpan.current = simpan;
  });

  const aktif = activeStep === 4;
  const sebelumnyaAktif = useRef(aktif);
  useEffect(() => {
    if (sebelumnyaAktif.current && !aktif && terkotor) {
      void refSimpan.current(true);
    }
    sebelumnyaAktif.current = aktif;
  }, [aktif, terkotor]);

  /** Simpan dulu, baru pindah ke langkah isu. */
  async function lanjut() {
    const berhasil = await simpan();
    if (!berhasil) return;
    onLanjut();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Percakapan</CardTitle>
          <CardDescription>
            Rangkum jawaban dengan kalimat sendiri, bukan transkrip.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {PERTANYAAN_PERCAKAPAN.map((pertanyaan, index) => {
            const kunci = `percakapan_${index + 1}`;
            return (
              <Field key={kunci}>
                <FieldLabel>
                  {index + 1}. {pertanyaan}
                </FieldLabel>
                <Textarea
                  rows={4}
                  maxLength={2000}
                  value={jawaban[kunci] ?? ""}
                  onChange={(e) => {
                    setTerkotor(true);
                    setJawaban((jawaban) => ({
                      ...jawaban,
                      [kunci]: e.target.value,
                    }));
                  }}
                />
                <PesanGalat pesan={galat[kunci]} />
              </Field>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Masukan</CardTitle>
          <CardDescription>
            Masukan yang sudah baik perlu dicatat agar bisa dipertahankan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {LEVEL_MASUKAN.map((level) => (
            <div key={level.code} className="space-y-4">
              <p className="text-sm font-medium">{level.label}</p>
              <div className="grid gap-4 md:grid-cols-2">
                {(["baik", "perbaiki"] as const).map((jenis) => {
                  const kunci = `masukan_${level.code}_${jenis}`;
                  return (
                    <Field key={kunci}>
                      <FieldLabel>{KETERANGAN_MASUKAN[jenis]}</FieldLabel>
                      <Textarea
                        rows={3}
                        maxLength={1000}
                        value={masukan[kunci] ?? ""}
                        onChange={(e) => {
                          setTerkotor(true);
                          setMasukan((masukan) => ({
                            ...masukan,
                            [kunci]: e.target.value,
                          }));
                        }}
                      />
                      <PesanGalat pesan={galat[kunci]} />
                    </Field>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={lanjut} disabled={menyimpan}>
          {menyimpan ? "Menyimpan..." : "Lanjut ke isu"}
        </Button>
      </div>
    </div>
  );
}
