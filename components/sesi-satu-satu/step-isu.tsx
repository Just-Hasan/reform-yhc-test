"use client";

/**
 * Langkah 5 - Isu.
 *
 * Daftar isu yang perlu ditindaklanjuti. Sub-isu K8.2 (perlakuan tidak
 * pantas) wajib berurgensi U1, berjalur Mendesak, dan disertai konfirmasi
 * batas kerahasiaan Tingkat 3.
 */

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

import { useStepper } from "@/components/reui/stepper";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { PesanGalat } from "./pesan-galat";
import { saveSessionStep } from "@/lib/actions/sesi-satu-satu";
import {
  KLASTER_ISU,
  OPSI_IZIN_ESKALASI,
  OPSI_JALUR,
  OPSI_URGENSI,
  SUB_ISU_PERLU_URGENT,
  TEKS_KONFIRMASI_K8_2,
  type DataPelaksana,
} from "@/lib/sesi-satu-satu";

interface StepIsuProps {
  id: number;
  data?: DataPelaksana;
  onTersimpan: (step: number) => void;
  onLanjut: () => void;
}

interface IsuForm {
  klaster: string;
  sub_isu: string;
  urgensi: string;
  jalur: string;
  izin_eskalasi: string;
  ringkasan: string;
  konfirmasi_k8_2: boolean;
}

const ISU_KOSONG: IsuForm = {
  klaster: "",
  sub_isu: "",
  urgensi: "U3",
  jalur: "Sistemik",
  izin_eskalasi: "Tidak relevan",
  ringkasan: "",
  konfirmasi_k8_2: false,
};

export function StepIsu({ id, data, onTersimpan, onLanjut }: StepIsuProps) {
  const [adaIsu, setAdaIsu] = useState(true);
  const [isu, setIsu] = useState<IsuForm[]>([]);
  const [menyangkutAtasan, setMenyangkutAtasan] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const [terkotor, setTerkotor] = useState(false);

  const { activeStep } = useStepper();

  useEffect(() => {
    if (!data) return;
    setMenyangkutAtasan(data.isu_menyangkut_atasan);
    setIsu(
      data.isu.map((row) => ({
        klaster: row.klaster,
        sub_isu: row.sub_isu,
        urgensi: row.urgensi,
        jalur: row.jalur,
        izin_eskalasi: row.izin_eskalasi,
        ringkasan: row.ringkasan ?? "",
        konfirmasi_k8_2: false,
      }))
    );
  }, [data]);

  function tambahIsu() {
    setTerkotor(true);
    setIsu((isu) => [...isu, { ...ISU_KOSONG }]);
    setAdaIsu(true);
  }

  function ubahIsu(index: number, perubahan: Partial<IsuForm>) {
    setTerkotor(true);
    setIsu((isu) =>
      isu.map((item, i) => (i === index ? { ...item, ...perubahan } : item))
    );
  }

  function hapusIsu(index: number) {
    setTerkotor(true);
    setIsu((isu) => isu.filter((_, i) => i !== index));
  }

  async function simpan(diam = false): Promise<boolean> {
    setMenyimpan(true);
    setGalat({});

    const hasil = await saveSessionStep(id, 5, {
      ada_isu: adaIsu,
      isu: adaIsu
        ? isu.map((item) => ({
          ...item,
          konfirmasi_k8_2:
            item.sub_isu === SUB_ISU_PERLU_URGENT
              ? item.konfirmasi_k8_2
              : false,
        }))
        : [],
      isu_menyangkut_atasan: menyangkutAtasan,
    });

    setMenyimpan(false);

    if (!hasil.berhasil) {
      setGalat(hasil.detail ?? {});
      toast.error(hasil.galat);
      return false;
    }

    setTerkotor(false);
    if (!diam) {
      toast.success("Isu tersimpan");
    }
    onTersimpan(5);
    return true;
  }

  // Simpan otomatis ketika langkah ditinggalkan (pindah tab lewat navigasi).
  const refSimpan = useRef(simpan);
  useEffect(() => {
    refSimpan.current = simpan;
  });

  const aktif = activeStep === 5;
  const sebelumnyaAktif = useRef(aktif);
  useEffect(() => {
    if (sebelumnyaAktif.current && !aktif && terkotor) {
      void refSimpan.current(true);
    }
    sebelumnyaAktif.current = aktif;
  }, [aktif, terkotor]);

  /** Simpan dulu, baru pindah ke langkah tinjau. */
  async function lanjut() {
    const berhasil = await simpan();
    if (!berhasil) return;
    onLanjut();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Isu yang perlu ditindaklanjuti</CardTitle>
          <CardDescription>
            Isu yang tidak dapat ditangani di sesi ini tetap dicatat agar
            tidak hilang.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field orientation="horizontal">
            <Checkbox
              id="tidak-ada-isu"
              checked={!adaIsu}
              onCheckedChange={(tercentang) => {
                setTerkotor(true);
                setAdaIsu(!tercentang);
                if (tercentang) setIsu([]);
              }}
            />
            <FieldContent>
              <FieldLabel htmlFor="tidak-ada-isu">
                Tidak ada isu yang perlu ditindaklanjuti
              </FieldLabel>
              <FieldDescription>
                Centang bila sesi berjalan tanpa isu.
              </FieldDescription>
            </FieldContent>
          </Field>

          {adaIsu && (
            <>
              {isu.map((item, index) => {
                const subIsuKlaster = KLASTER_ISU.find(
                  (k) => k.code === item.klaster
                );
                const perluKonfirmasi = item.sub_isu === SUB_ISU_PERLU_URGENT;

                return (
                  <Card key={index} className="bg-muted/30">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Isu {index + 1}
                      </CardTitle>
                      <CardDescription>
                        Lengkapi klasifikasi, urgensi, dan inti keluhan bila perlu.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <Field>
                          <FieldLabel>Klaster</FieldLabel>
                          <Select
                            value={item.klaster || null}
                            onValueChange={(v) =>
                              ubahIsu(index, {
                                klaster: v ?? "",
                                sub_isu: "",
                                konfirmasi_k8_2: false,
                              })
                            }
                            items={Object.fromEntries(
                              KLASTER_ISU.map((k) => [k.code, k.name])
                            )}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Pilih klaster" />
                            </SelectTrigger>
                            <SelectContent>
                              {KLASTER_ISU.map((k) => (
                                <SelectItem key={k.code} value={k.code}>
                                  {k.code} · {k.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <PesanGalat pesan={galat[`isu.${index}.klaster`]} />
                        </Field>

                        <Field>
                          <FieldLabel>Sub-isu</FieldLabel>
                          <Select
                            value={item.sub_isu || null}
                            onValueChange={(v) =>
                              ubahIsu(index, {
                                sub_isu: v ?? "",
                                konfirmasi_k8_2: false,
                              })
                            }
                            items={Object.fromEntries(
                              (subIsuKlaster?.subIssues ?? []).map((s) => [
                                s.code,
                                s.label,
                              ])
                            )}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Pilih sub-isu" />
                            </SelectTrigger>
                            <SelectContent>
                              {(subIsuKlaster?.subIssues ?? []).map((s) => (
                                <SelectItem key={s.code} value={s.code}>
                                  {s.code} · {s.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <PesanGalat pesan={galat[`isu.${index}.sub_isu`]} />
                        </Field>

                        <Field>
                          <FieldLabel>Urgensi</FieldLabel>
                          <Select
                            value={item.urgensi}
                            onValueChange={(v) =>
                              ubahIsu(index, { urgensi: v ?? "U3" })
                            }
                            items={Object.fromEntries(
                              OPSI_URGENSI.map((o) => [o.code, o.label])
                            )}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {OPSI_URGENSI.map((o) => (
                                <SelectItem key={o.code} value={o.code}>
                                  {o.code} · {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <PesanGalat pesan={galat[`isu.${index}.urgensi`]} />
                        </Field>

                        <Field>
                          <FieldLabel>Jalur</FieldLabel>
                          <Select
                            value={item.jalur}
                            onValueChange={(v) =>
                              ubahIsu(index, { jalur: v ?? "Sistemik" })
                            }
                            items={Object.fromEntries(
                              OPSI_JALUR.map((o) => [o.code, o.label])
                            )}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {OPSI_JALUR.map((o) => (
                                <SelectItem key={o.code} value={o.code}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <PesanGalat pesan={galat[`isu.${index}.jalur`]} />
                        </Field>

                        <Field>
                          <FieldLabel>Izin eskalasi</FieldLabel>
                          <Select
                            value={item.izin_eskalasi}
                            onValueChange={(v) =>
                              ubahIsu(index, { izin_eskalasi: v ?? "Tidak relevan" })
                            }
                            items={Object.fromEntries(
                              OPSI_IZIN_ESKALASI.map((o) => [o.code, o.label])
                            )}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {OPSI_IZIN_ESKALASI.map((o) => (
                                <SelectItem key={o.code} value={o.code}>
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <PesanGalat
                            pesan={galat[`isu.${index}.izin_eskalasi`]}
                          />
                        </Field>
                      </div>

                      <Field>
                        <FieldLabel htmlFor={`ringkasan-isu-${index}`}>
                          Inti keluhan (opsional)
                        </FieldLabel>
                        <Textarea
                          id={`ringkasan-isu-${index}`}
                          rows={3}
                          maxLength={300}
                          placeholder="Ringkasan singkat keluhan bila ada (tanpa menyebut nama orang lain)"
                          value={item.ringkasan}
                          onChange={(e) =>
                            ubahIsu(index, { ringkasan: e.target.value })
                          }
                        />
                        <PesanGalat
                          pesan={galat[`isu.${index}.ringkasan`]}
                        />
                      </Field>

                      {perluKonfirmasi && (
                        <Alert>
                          <AlertTitle>Perlakuan tidak pantas</AlertTitle>
                          <AlertDescription className="space-y-2">
                            <p>
                              Sub-isu ini berada pada kerahasiaan Tingkat 3.
                              Isu hanya boleh dieskalasi melalui jalur
                              yang disepakati.
                            </p>
                            <Field orientation="horizontal">
                              <Checkbox
                                id={`konfirmasi-k82-${index}`}
                                checked={item.konfirmasi_k8_2}
                                onCheckedChange={(tercentang) =>
                                  ubahIsu(index, { konfirmasi_k8_2: tercentang })
                                }
                              />
                              <FieldContent>
                                <FieldLabel
                                  htmlFor={`konfirmasi-k82-${index}`}
                                >
                                  {TEKS_KONFIRMASI_K8_2}
                                </FieldLabel>
                              </FieldContent>
                            </Field>
                            <PesanGalat
                              pesan={galat[`isu.${index}.konfirmasi_k8_2`]}
                            />
                          </AlertDescription>
                        </Alert>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => hapusIsu(index)}
                      >
                        <Trash2 className="size-4" />
                        Hapus isu ini
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}

              <Button variant="outline" onClick={tambahIsu}>
                <Plus className="size-4" />
                Tambah isu
              </Button>
              <PesanGalat pesan={galat["isu"]} />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Penanda atasan</CardTitle>
          <CardDescription>
            Tandai bila isu yang muncul berkaitan dengan atasan langsung.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Field orientation="horizontal">
            <Checkbox
              id="menyangkut-atasan"
              checked={menyangkutAtasan}
              onCheckedChange={(tercentang) => {
                setTerkotor(true);
                setMenyangkutAtasan(tercentang);
              }}
            />
            <FieldContent>
              <FieldLabel htmlFor="menyangkut-atasan">
                Isu menyangkut atasan langsung
              </FieldLabel>
            </FieldContent>
          </Field>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={lanjut} disabled={menyimpan}>
          {menyimpan ? "Menyimpan..." : "Lanjut ke tinjau"}
        </Button>
      </div>
    </div>
  );
}
