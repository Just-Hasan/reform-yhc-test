"use client";

/**
 * Langkah 3 - Nilai YHC.
 *
 * Empat pertanyaan nilai YHC. N1 dan N2 wajib; N3 dan N4 boleh
 * dilengkapi alasan singkat.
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

import { PesanGalat } from "@/components/shared/forms/pesan-galat";
import { saveSessionStep } from "@/lib/actions/sesi-satu-satu";
import { NILAI_YHC, type DataKaryawan } from "@/lib/sesi-satu-satu";

interface StepNilaiProps {
  id: number;
  data?: DataKaryawan;
  onTersimpan: (step: number) => void;
  onSerah: () => void;
  sedangMenyimpan: boolean;
}

const SLOT_NILAI = [
  {
    kode: "nilai_n1" as const,
    label: "Nilai YHC yang paling sesuai dengan diri sendiri",
    fieldAlasan: "",
  },
  {
    kode: "nilai_n2" as const,
    label: "Nilai YHC yang masih perlu diperkuat",
    fieldAlasan: "",
  },
  {
    kode: "nilai_n3" as const,
    label: "Nilai YHC yang paling terlihat hidup di lingkungan kerja",
    fieldAlasan: "alasan_n3",
  },
  {
    kode: "nilai_n4" as const,
    label: "Nilai YHC yang paling kurang di lingkungan kerja",
    fieldAlasan: "alasan_n4",
  },
];

export function StepNilai({
  id,
  data,
  onTersimpan,
  onSerah,
  sedangMenyimpan,
}: StepNilaiProps) {
  const [nilai, setNilai] = useState<Record<string, string | null>>({});
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const [terkotor, setTerkotor] = useState(false);

  const { activeStep } = useStepper();

  useEffect(() => {
    if (!data) return;
    setNilai({
      nilai_n1: data.nilai_n1,
      nilai_n2: data.nilai_n2,
      nilai_n3: data.nilai_n3,
      nilai_n4: data.nilai_n4,
    });
    setAlasan({
      alasan_n3: data.alasan_n3 ?? "",
      alasan_n4: data.alasan_n4 ?? "",
    });
  }, [data]);

  async function simpan(diam = false): Promise<boolean> {
    setMenyimpan(true);
    setGalat({});

    const isian = {
      nilai_n1: nilai.nilai_n1 ?? null,
      nilai_n2: nilai.nilai_n2 ?? null,
      nilai_n3: nilai.nilai_n3 ?? null,
      nilai_n4: nilai.nilai_n4 ?? null,
      alasan_n3: alasan.alasan_n3 ?? null,
      alasan_n4: alasan.alasan_n4 ?? null,
    };

    console.log("[sesi-satu-satu] langkah 3: menyimpan isian", isian);

    const hasil = await saveSessionStep(id, 3, isian);

    setMenyimpan(false);

    if (!hasil.berhasil) {
      console.log("[sesi-satu-satu] langkah 3: simpan gagal", {
        galat: hasil.galat,
        detail: hasil.detail,
      });
      setGalat(hasil.detail ?? {});
      toast.error(hasil.galat);
      return false;
    }

    console.log("[sesi-satu-satu] langkah 3: simpan berhasil");
    setTerkotor(false);
    if (!diam) {
      toast.success("Nilai YHC tersimpan");
    }
    onTersimpan(3);
    return true;
  }

  // Simpan otomatis ketika langkah ditinggalkan (pindah tab lewat navigasi).
  const refSimpan = useRef(simpan);
  useEffect(() => {
    refSimpan.current = simpan;
  });

  const aktif = activeStep === 3;
  const sebelumnyaAktif = useRef(aktif);
  useEffect(() => {
    if (sebelumnyaAktif.current && !aktif && terkotor) {
      void refSimpan.current(true);
    }
    sebelumnyaAktif.current = aktif;
  }, [aktif, terkotor]);

  /** Simpan dulu, baru serahkan. Tanpa ini nilai YHC tidak tersimpan. */
  async function simpanLaluSerah() {
    const berhasil = await simpan();
    if (!berhasil) return;

    console.log("[sesi-satu-satu] langkah 3: serah kembali ke pemandu");
    onSerah();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Nilai YHC</CardTitle>
          <CardDescription>
            Pilih satu nilai untuk setiap pertanyaan. Tidak ada jawaban yang
            benar atau salah.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {SLOT_NILAI.map((slot) => (
            <Field key={slot.kode}>
              <FieldLabel>{slot.label}</FieldLabel>
              <RadioGroup
                value={nilai[slot.kode] ?? null}
                onValueChange={(v: string | null) => {
                  setTerkotor(true);
                  setNilai((nilai) => ({ ...nilai, [slot.kode]: v }));
                }}
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
              >
                {NILAI_YHC.map((item) => {
                  const optionId = `${slot.kode}-${item.replace(/\s+/g, "-")}`;
                  return (
                    <div
                      key={item}
                      className="flex items-center gap-2 rounded-lg border p-2"
                    >
                      <RadioGroupItem id={optionId} value={item} />
                      <FieldLabel
                        htmlFor={optionId}
                        className="cursor-pointer font-normal"
                      >
                        {item}
                      </FieldLabel>
                    </div>
                  );
                })}
              </RadioGroup>
              <PesanGalat pesan={galat[slot.kode]} />

              {slot.fieldAlasan && (
                <>
                  <Textarea
                    placeholder="Alasan singkat (opsional)"
                    rows={2}
                    maxLength={300}
                    value={alasan[slot.fieldAlasan] ?? ""}
                    onChange={(e) => {
                      setTerkotor(true);
                      setAlasan((alasan) => ({
                        ...alasan,
                        [slot.fieldAlasan]: e.target.value,
                      }));
                    }}
                  />
                  <PesanGalat pesan={galat[slot.fieldAlasan]} />
                </>
              )}
            </Field>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={simpanLaluSerah} disabled={menyimpan || sedangMenyimpan}>
          {menyimpan ? "Menyimpan..." : "Simpan & serah kembali ke pemandu"}
        </Button>
        <Button
          onClick={() => simpan()}
          disabled={menyimpan || sedangMenyimpan}
          variant="outline"
        >
          Simpan saja
        </Button>
      </div>
    </div>
  );
}
