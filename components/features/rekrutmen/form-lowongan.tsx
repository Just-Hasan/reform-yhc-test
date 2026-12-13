"use client";

/**
 * Form untuk membuat/mengubah lowongan
 * Menggunakan textarea biasa (tanpa Tiptap)
 */

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Send } from "lucide-react";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SaranUnit } from "./saran-unit";
import {
  createJobPosting,
  updateJobPosting,
  publishJobPosting,
} from "@/lib/actions/rekrutmen";
import { toast } from "sonner";
import type { JobPostingDomain } from "@/lib/mappers/job-posting.mapper";
import type { JobPostingInput } from "@/lib/schemas/rekrutmen";

interface FormLowonganProps {
  lowongan?: JobPostingDomain;
  isNew?: boolean;
}

export function FormLowongan({ lowongan, isNew }: FormLowonganProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form state
  const [judul, setJudul] = useState(lowongan?.judul ?? "");
  const [unit, setUnit] = useState<string | null>(lowongan?.unit ?? null);
  const [jenisKontrak, setJenisKontrak] = useState<string | null>(
    lowongan?.jenisKontrak ?? null
  );
  const [modelKerja, setModelKerja] = useState<string | null>(
    lowongan?.modelKerja ?? null
  );
  const [tingkatPengalaman, setTingkatPengalaman] = useState<string | null>(
    lowongan?.tingkatPengalaman ?? null
  );
  const [lokasi, setLokasi] = useState(lowongan?.lokasi ?? "");
  const [gajiMin, setGajiMin] = useState(lowongan?.gajiMin?.toString() ?? "");
  const [gajiMaks, setGajiMaks] = useState(lowongan?.gajiMaks?.toString() ?? "");
  const [tampilkanGaji, setTampilkanGaji] = useState(
    lowongan?.tampilkanGaji ?? false
  );
  const [deskripsi, setDeskripsi] = useState<string>(
    typeof lowongan?.deskripsiJson === "string" ? (lowongan.deskripsiJson as string) : ""
  );
  const [persyaratan, setPersyaratan] = useState<string>(
    typeof lowongan?.persyaratanJson === "string" ? (lowongan.persyaratanJson as string) : ""
  );
  const [tanggalRequisisi, setTanggalRequisisi] = useState(lowongan?.tanggalRequisisiDisetujui ?? "");
  const [jumlahPosisi, setJumlahPosisi] = useState(lowongan?.jumlahPosisi?.toString() ?? "1");
  const [berakhirPada, setBerakhirPada] = useState(lowongan?.berakhirPada ?? "");

  // Dirty state untuk warning
  const [isDirty, setIsDirty] = useState(false);

  // Track dirty state
  useEffect(() => {
    setIsDirty(true);
  }, [judul, unit, jenisKontrak, modelKerja, tingkatPengalaman, lokasi, gajiMin, gajiMaks, tampilkanGaji, deskripsi, persyaratan, tanggalRequisisi, jumlahPosisi, berakhirPada]);

  // Warning saat meninggalkan halaman
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Format currency
  const formatRupiah = (value: string) => {
    const num = parseInt(value.replace(/\D/g, ""), 10);
    if (isNaN(num)) return "";
    return new Intl.NumberFormat("id-ID").format(num);
  };

  // Parse rupiah
  const parseRupiah = (value: string) => {
    return value.replace(/\D/g, "");
  };

  // Build input object
  const buildInput = (): JobPostingInput => ({
    judul: judul.trim(),
    unit: unit?.trim() || null,
    jenisKontrak: jenisKontrak as JobPostingInput["jenisKontrak"],
    modelKerja: modelKerja as JobPostingInput["modelKerja"],
    tingkatPengalaman: tingkatPengalaman as JobPostingInput["tingkatPengalaman"],
    lokasi: lokasi.trim() || null,
    gajiMin: gajiMin ? parseInt(parseRupiah(gajiMin), 10) : null,
    gajiMaks: gajiMaks ? parseInt(parseRupiah(gajiMaks), 10) : null,
    tampilkanGaji,
    deskripsiJson: deskripsi || null,
    persyaratanJson: persyaratan || null,
    tanggalRequisisiDisetujui: tanggalRequisisi || null,
    jumlahPosisi: parseInt(jumlahPosisi, 10) || 1,
    berakhirPada: berakhirPada || null,
  });

  // Validasi client-side
  const validate = (input: JobPostingInput): Record<string, string> => {
    const errs: Record<string, string> = {};

    if (!input.judul?.trim()) {
      errs.judul = "Judul wajib diisi";
    }

    if (input.gajiMaks && !input.gajiMin) {
      errs.gajiMin = "Gaji minimum wajib diisi jika gaji maksimum terisi";
    }

    if (input.gajiMin && input.gajiMaks && input.gajiMaks < input.gajiMin) {
      errs.gajiMaks = "Gaji maksimum harus >= gaji minimum";
    }

    return errs;
  };

  // Handle simpan draft
  const handleSimpanDraft = useCallback(async () => {
    setIsLoading(true);
    setErrors({});

    const input = buildInput();
    const validationErrors = validate(input);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setIsLoading(false);
      return;
    }

    let hasil;
    if (isNew) {
      hasil = await createJobPosting(input);
    } else if (lowongan) {
      hasil = await updateJobPosting(lowongan.id, input);
    } else {
      toast.error("Terjadi kesalahan");
      setIsLoading(false);
      return;
    }

    if (hasil.berhasil) {
      toast.success("Lowongan berhasil disimpan");
      setIsDirty(false);
      if (isNew && hasil.data) {
        const data = hasil.data as { id: number };
        router.push(`/rekrutmen/lowongan/${data.id}`);
      } else if (lowongan) {
        router.push(`/rekrutmen/lowongan/${lowongan.id}`);
      } else {
        router.push("/rekrutmen/lowongan");
      }
    } else {
      if (hasil.detail) {
        setErrors(hasil.detail);
        toast.error(hasil.galat);
      } else {
        toast.error(hasil.galat);
      }
    }
    setIsLoading(false);
  }, [buildInput, isNew, lowongan, router]);

  // Handle terbit
  const handleTerbit = useCallback(async () => {
    setIsLoading(true);
    setErrors({});

    const input = buildInput();
    const validationErrors = validate(input);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Lengkapi semua data yang diperlukan");
      setIsLoading(false);
      return;
    }

    if (!lowongan) {
      toast.error("Terjadi kesalahan");
      setIsLoading(false);
      return;
    }

    const hasil = await publishJobPosting(lowongan.id, input);

    if (hasil.berhasil) {
      toast.success("Lowongan berhasil diterbitkan");
      setIsDirty(false);
      router.push(`/rekrutmen/lowongan/${lowongan.id}`);
    } else {
      if (hasil.detail) {
        setErrors(hasil.detail);
        Object.entries(hasil.detail).forEach(([field, errMsg]) => {
          toast.error(`${field}: ${errMsg}`);
        });
      } else {
        toast.error(hasil.galat);
      }
    }
    setIsLoading(false);
  }, [buildInput, lowongan, router]);

  // Status terbit untuk tombol
  const isTerbit = lowongan?.status === "terbit" || lowongan?.status === "ditutup";

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          nativeButton={false}
          render={<Link href="/rekrutmen/lowongan" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">
            {isNew ? "Lowongan Baru" : "Ubah Lowongan"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isNew
              ? "Buat lowongan kerja baru"
              : `Edit lowongan: ${lowongan?.judul}`}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="space-y-8 max-w-4xl">
        {/* Section: Informasi Dasar */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Informasi Dasar</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="judul">Judul Posisi *</FieldLabel>
              <Input
                id="judul"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Frontend Developer"
                aria-invalid={!!errors.judul}
              />
              {errors.judul && (
                <p className="text-sm text-destructive">{errors.judul}</p>
              )}
            </div>

            <SaranUnit
              value={unit}
              onChange={setUnit}
              label="Unit Kerja"
              placeholder="Pilih atau ketik unit..."
            />
          </div>
        </section>

        {/* Section: Kontrak */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Kontrak</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <FieldLabel htmlFor="jenisKontrak">Jenis Kontrak</FieldLabel>
              <Select
                value={jenisKontrak ?? ""}
                onValueChange={setJenisKontrak}
              >
                <SelectTrigger id="jenisKontrak">
                  <SelectValue placeholder="Pilih..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Penuh Waktu</SelectItem>
                  <SelectItem value="part_time">Paruh Waktu</SelectItem>
                  <SelectItem value="kontrak">Kontrak</SelectItem>
                  <SelectItem value="magang">Magang</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="modelKerja">Model Kerja</FieldLabel>
              <Select
                value={modelKerja ?? ""}
                onValueChange={setModelKerja}
              >
                <SelectTrigger id="modelKerja">
                  <SelectValue placeholder="Pilih..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wfo">WFO</SelectItem>
                  <SelectItem value="wfh">WFH</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="tingkat">Tingkat</FieldLabel>
              <Select
                value={tingkatPengalaman ?? ""}
                onValueChange={setTingkatPengalaman}
              >
                <SelectTrigger id="tingkat">
                  <SelectValue placeholder="Pilih..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entry">Entry Level</SelectItem>
                  <SelectItem value="associate">Associate</SelectItem>
                  <SelectItem value="mid_senior">Mid-Senior</SelectItem>
                  <SelectItem value="direktur">Directeur</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="jumlahPosisi">Jumlah Posisi</FieldLabel>
              <Input
                id="jumlahPosisi"
                type="number"
                min={1}
                value={jumlahPosisi}
                onChange={(e) => setJumlahPosisi(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Section: Lokasi dan Gaji */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Lokasi dan Gaji</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2 lg:col-span-2">
              <FieldLabel htmlFor="lokasi">Lokasi</FieldLabel>
              <Input
                id="lokasi"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Banjarmasin"
              />
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="gajiMin">Gaji Minimum</FieldLabel>
              <Input
                id="gajiMin"
                value={formatRupiah(gajiMin)}
                onChange={(e) => setGajiMin(parseRupiah(e.target.value))}
                placeholder="Contoh: 5.000.000"
                aria-invalid={!!errors.gajiMin}
              />
              {errors.gajiMin && (
                <p className="text-sm text-destructive">{errors.gajiMin}</p>
              )}
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="gajiMaks">Gaji Maksimum</FieldLabel>
              <Input
                id="gajiMaks"
                value={formatRupiah(gajiMaks)}
                onChange={(e) => setGajiMaks(parseRupiah(e.target.value))}
                placeholder="Contoh: 10.000.000"
                aria-invalid={!!errors.gajiMaks}
              />
              {errors.gajiMaks && (
                <p className="text-sm text-destructive">{errors.gajiMaks}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="tampilkanGaji"
              checked={tampilkanGaji}
              onCheckedChange={setTampilkanGaji}
            />
            <FieldLabel htmlFor="tampilkanGaji" className="mb-0">
              Tampilkan gaji ke publik
            </FieldLabel>
          </div>
        </section>

        {/* Section: Isi Lowongan */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Isi Lowongan</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="deskripsi">Deskripsi Lowongan</FieldLabel>
              <Textarea
                id="deskripsi"
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Ketik deskripsi lowongan..."
                rows={6}
              />
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="persyaratan">Persyaratan</FieldLabel>
              <Textarea
                id="persyaratan"
                value={persyaratan}
                onChange={(e) => setPersyaratan(e.target.value)}
                placeholder="Ketik persyaratan lowongan..."
                rows={6}
              />
            </div>
          </div>
        </section>

        {/* Section: Pengaturan */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Pengaturan</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="tanggalRequisisi">
                Tanggal Requisisi Disetujui
              </FieldLabel>
              <Input
                id="tanggalRequisisi"
                type="date"
                value={tanggalRequisisi}
                onChange={(e) => setTanggalRequisisi(e.target.value)}
                max={tanggalHariIniWita()}
              />
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="berakhirPada">Berakhir Pada</FieldLabel>
              <Input
                id="berakhirPada"
                type="date"
                value={berakhirPada}
                onChange={(e) => setBerakhirPada(e.target.value)}
                min={tanggalRequisisi || undefined}
              />
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => router.push("/rekrutmen/lowongan")}
          >
            Batal
          </Button>
          <Button
            variant="outline"
            onClick={handleSimpanDraft}
            disabled={isLoading}
          >
            <Save className="size-4 mr-2" />
            Simpan Draft
          </Button>
          {!isTerbit && (
            <Button onClick={handleTerbit} disabled={isLoading}>
              <Send className="size-4 mr-2" />
              Terbitkan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
