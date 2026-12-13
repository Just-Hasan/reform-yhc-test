"use client";

/**
 * Langkah 1 - Persiapan.
 *
 * Data dasar sesi, pilihan identitas, dan pembacaan skrip kerahasiaan.
 */

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { PesanGalat } from "@/components/shared/forms/pesan-galat";
import { ambilUnitKerja, saveSessionStep } from "@/lib/actions/sesi-satu-satu";import {
  OPSI_KANAL,
  OPSI_MASA_KERJA,
  OPSI_STATUS_KERJA,
  SKRIP_KERAHASIAAN,
  type DataPersiapan,
  type UnitKerjaRow,
} from "@/lib/sesi-satu-satu";

interface StepPersiapanProps {
  id: number;
  data?: DataPersiapan;
  onTersimpan: (step: number) => void;
  onSerah: () => void;
  sedangMenyimpan: boolean;
}

export function StepPersiapan({
  id,
  data,
  onTersimpan,
  onSerah,
  sedangMenyimpan,
}: StepPersiapanProps) {
  const [unitKerja, setUnitKerja] = useState<UnitKerjaRow[]>([]);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);

  const [tanggal, setTanggal] = useState(data?.tanggal ?? "");
  const [unitId, setUnitId] = useState<number | null>(data?.unit_id ?? null);
  const [masaKerja, setMasaKerja] = useState<string | null>(
    data?.masa_kerja ?? null
  );
  const [statusKerja, setStatusKerja] = useState<string | null>(
    data?.status_kerja ?? null
  );
  const [kanal, setKanal] = useState<string | null>(data?.kanal ?? null);
  const [identitas, setIdentitas] = useState<"anonim" | "pakai_nama">(
    data?.identitas ?? "anonim"
  );
  const [nama, setNama] = useState(data?.nama ?? "");
  const [skrip, setSkrip] = useState(data?.skrip_dibacakan ?? false);

  useEffect(() => {
    ambilUnitKerja().then(setUnitKerja);
  }, []);

  useEffect(() => {
    if (!data) return;
    setTanggal(data.tanggal);
    setUnitId(data.unit_id);
    setMasaKerja(data.masa_kerja);
    setStatusKerja(data.status_kerja);
    setKanal(data.kanal);
    setIdentitas(data.identitas);
    setNama(data.nama ?? "");
    setSkrip(data.skrip_dibacakan);
  }, [data]);

  async function simpan(): Promise<boolean> {
    setMenyimpan(true);
    setGalat({});

    const isian = {
      tanggal,
      unit_id: unitId,
      masa_kerja: masaKerja,
      status_kerja: statusKerja,
      kanal,
      identitas,
      skrip_dibacakan: skrip,
    };

    console.log("[sesi-satu-satu] langkah 1: menyimpan isian", isian);

    const hasil = await saveSessionStep(id, 1, {
      ...isian,
      nama: identitas === "pakai_nama" ? nama : null,
    });

    setMenyimpan(false);

    if (!hasil.berhasil) {
      console.log("[sesi-satu-satu] langkah 1: simpan gagal", {
        galat: hasil.galat,
        detail: hasil.detail,
      });
      setGalat(hasil.detail ?? {});
      toast.error(hasil.galat);
      return false;
    }

    console.log("[sesi-satu-satu] langkah 1: simpan berhasil");
    toast.success("Data persiapan tersimpan");
    onTersimpan(1);
    return true;
  }

  /** Simpan dulu, baru serahkan. Tanpa ini data form tidak masuk database. */
  async function simpanLaluSerah() {
    const berhasil = await simpan();
    if (!berhasil) return;

    console.log("[sesi-satu-satu] langkah 1: serah ke karyawan");
    onSerah();
  }

  const opsiUnit = unitKerja.map((u) => ({
    label: u.nama,
    value: String(u.id),
  }));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Data sesi</CardTitle>
          <CardDescription>
            Data ini hanya dipakai untuk rekap anonim dan tidak pernah muncul
            pada rekap lintas pelaku.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="tanggal">Tanggal sesi</FieldLabel>
              <Input
                id="tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
              />
              <PesanGalat pesan={galat.tanggal} />
            </Field>

            <Field>
              <FieldLabel>Unit kerja</FieldLabel>
              <Select
                value={unitId === null ? null : String(unitId)}
                onValueChange={(v) => setUnitId(v === null ? null : Number(v))}
                items={opsiUnit}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih unit kerja" />
                </SelectTrigger>
                <SelectContent>
                  {unitKerja.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <PesanGalat pesan={galat.unit_id} />
            </Field>

            <div className="grid gap-5 sm:grid-cols-3">
              <Field>
                <FieldLabel>Masa kerja</FieldLabel>
                <Select
                  value={masaKerja}
                  onValueChange={(v) => setMasaKerja(v)}
                  items={Object.fromEntries(
                    OPSI_MASA_KERJA.map((o) => [o, o])
                  )}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {OPSI_MASA_KERJA.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <PesanGalat pesan={galat.masa_kerja} />
              </Field>

              <Field>
                <FieldLabel>Status kerja</FieldLabel>
                <Select
                  value={statusKerja}
                  onValueChange={(v) => setStatusKerja(v)}
                  items={Object.fromEntries(
                    OPSI_STATUS_KERJA.map((o) => [o, o])
                  )}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {OPSI_STATUS_KERJA.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <PesanGalat pesan={galat.status_kerja} />
              </Field>

              <Field>
                <FieldLabel>Kanal</FieldLabel>
                <Select
                  value={kanal}
                  onValueChange={(v) => setKanal(v)}
                  items={Object.fromEntries(
                    OPSI_KANAL.map((o) => [o, o])
                  )}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih" />
                  </SelectTrigger>
                  <SelectContent>
                    {OPSI_KANAL.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <PesanGalat pesan={galat.kanal} />
              </Field>
            </div>

            <Field orientation="horizontal">
              <Checkbox
                id="identitas-pakai-nama"
                checked={identitas === "pakai_nama"}
                onCheckedChange={(tercentang) =>
                  setIdentitas(tercentang ? "pakai_nama" : "anonim")
                }
              />
              <FieldContent>
                <FieldLabel htmlFor="identitas-pakai-nama">
                  Sesi memakai nama penutur
                </FieldLabel>
                <FieldDescription>
                  Bila tidak dicentang, nama disimpan pada tabel terpisah dan
                  tidak ikut pada rekap.
                </FieldDescription>
              </FieldContent>
            </Field>

            {identitas === "pakai_nama" && (
              <Field>
                <FieldLabel htmlFor="nama">Nama penutur</FieldLabel>
                <Input
                  id="nama"
                  value={nama}
                  maxLength={150}
                  onChange={(e) => setNama(e.target.value)}
                />
                <PesanGalat pesan={galat.nama} />
              </Field>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Skrip pembuka kerahasiaan</CardTitle>
          <CardDescription>
            Bacakan naskah ini sebelum menjawab pertanyaan apa pun.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            readOnly
            value={SKRIP_KERAHASIAAN}
            rows={10}
            className="font-mono text-xs"
          />

          <Field orientation="horizontal">
            <Checkbox
              id="skrip-dibacakan"
              checked={skrip}
              onCheckedChange={(tercentang) => setSkrip(tercentang)}
            />
            <FieldContent>
              <FieldLabel htmlFor="skrip-dibacakan">
                Skrip kerahasiaan sudah dibacakan
              </FieldLabel>
              <FieldDescription>
                Wajib dicentang sebelum sesi dapat diserahkan ke karyawan.
              </FieldDescription>
            </FieldContent>
          </Field>
          <PesanGalat pesan={galat.skrip_dibacakan} />
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={simpanLaluSerah}
          disabled={menyimpan || sedangMenyimpan}
        >
          {menyimpan ? "Menyimpan..." : "Simpan & serah ke karyawan"}
        </Button>
        <Button
          onClick={simpan}
          disabled={menyimpan || sedangMenyimpan}
          variant="outline"
        >
          Simpan saja
        </Button>
      </div>
    </div>
  );
}
