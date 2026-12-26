"use client";

/**
 * Form untuk membuat/mengubah lowongan kerja.
 *
 * - Mendukung mode halaman penuh maupun embedded di dalam Slide-Over Sheet.
 * - Menggunakan render label eksplisit pada Base UI SelectValue.
 * - Mendukung Simpan Draft dan Terbitkan Langsung (bahkan untuk lowongan baru,
 *   tanpa pernah membuat draft hantu "Lowongan Baru").
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Save, Send } from "lucide-react";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFINISI_TAHAP_REKRUTMEN,
  STATUS_REKRUTMEN,
  TAHAPAN_OPSIONAL_LOWONGAN,
  TAHAPAN_WAJIB_LOWONGAN,
  type StatusRekrutmen,
} from "@/lib/rekrutmen/tahapan";
import { SaranUnit } from "./saran-unit";
import {
  createJobPosting,
  publishJobPosting,
  updateJobPosting,
} from "@/lib/actions/rekrutmen";
import { toast } from "sonner";
import {
  labelJenisKontrak,
  labelModelKerja,
  labelTingkatPengalaman,
  type JobPostingDomain,
} from "@/lib/mappers/job-posting.mapper";
import type { JobPostingInput } from "@/lib/schemas/rekrutmen";

const OPSI_KONTRAK = [
  { value: "full_time", label: labelJenisKontrak.full_time },
  { value: "part_time", label: labelJenisKontrak.part_time },
  { value: "kontrak", label: labelJenisKontrak.kontrak },
  { value: "magang", label: labelJenisKontrak.magang },
] as const;

const OPSI_MODEL = [
  { value: "wfo", label: labelModelKerja.wfo },
  { value: "wfh", label: labelModelKerja.wfh },
  { value: "hybrid", label: labelModelKerja.hybrid },
] as const;

const OPSI_TINGKAT = [
  { value: "entry", label: labelTingkatPengalaman.entry },
  { value: "associate", label: labelTingkatPengalaman.associate },
  { value: "mid_senior", label: labelTingkatPengalaman.mid_senior },
  { value: "direktur", label: labelTingkatPengalaman.direktur },
] as const;

interface FormLowonganProps {
  lowongan?: JobPostingDomain;
  isNew?: boolean;
  embedded?: boolean;
  onSuccess?: (id?: number) => void;
  onCancel?: () => void;
}

export function FormLowongan({
  lowongan,
  isNew = !lowongan,
  embedded = false,
  onSuccess,
  onCancel,
}: FormLowonganProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isFirstRender = useRef(true);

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
  const [gajiMaks, setGajiMaks] = useState(
    lowongan?.gajiMaks?.toString() ?? ""
  );
  const [tampilkanGaji, setTampilkanGaji] = useState(
    lowongan?.tampilkanGaji ?? false
  );
  const [deskripsi, setDeskripsi] = useState<string>(
    typeof lowongan?.deskripsiJson === "string" ? lowongan.deskripsiJson : ""
  );
  const [persyaratan, setPersyaratan] = useState<string>(
    typeof lowongan?.persyaratanJson === "string"
      ? lowongan.persyaratanJson
      : ""
  );
  const [tanggalRequisisi, setTanggalRequisisi] = useState(
    lowongan?.tanggalRequisisiDisetujui ?? ""
  );
  const [jumlahPosisi, setJumlahPosisi] = useState(
    lowongan?.jumlahPosisi?.toString() ?? "1"
  );
  const [berakhirPada, setBerakhirPada] = useState(
    lowongan?.berakhirPada ?? ""
  );
  const [tahapanAktif, setTahapanAktif] = useState<StatusRekrutmen[]>(() => {
    const awal = lowongan?.tahapanAktif;
    if (Array.isArray(awal) && awal.length > 0) {
      const set = new Set<string>([...TAHAPAN_WAJIB_LOWONGAN, ...awal]);
      return STATUS_REKRUTMEN.filter((t) => set.has(t));
    }
    return [...STATUS_REKRUTMEN];
  });

  const toggleTahapOpsional = (kode: StatusRekrutmen) => {
    setTahapanAktif((prev) => {
      const sudahAda = prev.includes(kode);
      const setBaru = new Set(prev);
      if (sudahAda) setBaru.delete(kode);
      else setBaru.add(kode);
      for (const wajib of TAHAPAN_WAJIB_LOWONGAN) setBaru.add(wajib);
      return STATUS_REKRUTMEN.filter((t) => setBaru.has(t));
    });
  };

  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setIsDirty(true);
  }, [
    judul,
    unit,
    jenisKontrak,
    modelKerja,
    tingkatPengalaman,
    lokasi,
    gajiMin,
    gajiMaks,
    tampilkanGaji,
    deskripsi,
    persyaratan,
    tanggalRequisisi,
    jumlahPosisi,
    berakhirPada,
    tahapanAktif,
  ]);

  useEffect(() => {
    if (embedded) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [embedded, isDirty]);

  const formatRupiah = (value: string) => {
    const num = parseInt(value.replace(/\D/g, ""), 10);
    if (isNaN(num)) return "";
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseRupiah = (value: string) => value.replace(/\D/g, "");

  const buildInput = useCallback(
    (): JobPostingInput => ({
      judul: judul.trim(),
      unit: unit?.trim() || null,
      jenisKontrak: (jenisKontrak || null) as JobPostingInput["jenisKontrak"],
      modelKerja: (modelKerja || null) as JobPostingInput["modelKerja"],
      tingkatPengalaman: (tingkatPengalaman ||
        null) as JobPostingInput["tingkatPengalaman"],
      lokasi: lokasi.trim() || null,
      gajiMin: gajiMin ? parseInt(parseRupiah(gajiMin), 10) : null,
      gajiMaks: gajiMaks ? parseInt(parseRupiah(gajiMaks), 10) : null,
      tampilkanGaji,
      deskripsiJson: deskripsi.trim() || null,
      persyaratanJson: persyaratan.trim() || null,
      tanggalRequisisiDisetujui: tanggalRequisisi || null,
      jumlahPosisi: parseInt(jumlahPosisi, 10) || 1,
      berakhirPada: berakhirPada || null,
      tahapanAktif,
    }),
    [
      berakhirPada,
      deskripsi,
      gajiMaks,
      gajiMin,
      jenisKontrak,
      judul,
      jumlahPosisi,
      lokasi,
      modelKerja,
      persyaratan,
      tahapanAktif,
      tampilkanGaji,
      tanggalRequisisi,
      tingkatPengalaman,
      unit,
    ]
  );

  const validate = (
    input: JobPostingInput,
    untukTerbit = false
  ): Record<string, string> => {
    const errs: Record<string, string> = {};

    if (!input.judul?.trim()) {
      errs.judul = "Judul posisi wajib diisi";
    }
    if (input.gajiMaks && !input.gajiMin) {
      errs.gajiMin = "Gaji minimum wajib diisi jika gaji maksimum terisi";
    }
    if (input.gajiMin && input.gajiMaks && input.gajiMaks < input.gajiMin) {
      errs.gajiMaks = "Gaji maksimum harus ≥ gaji minimum";
    }

    if (untukTerbit) {
      if (!input.jenisKontrak) errs.jenisKontrak = "Wajib dipilih untuk terbit";
      if (!input.modelKerja) errs.modelKerja = "Wajib dipilih untuk terbit";
      if (!input.tingkatPengalaman)
        errs.tingkatPengalaman = "Wajib dipilih untuk terbit";
      if (!input.lokasi) errs.lokasi = "Lokasi wajib diisi untuk terbit";
      if (!input.deskripsiJson)
        errs.deskripsiJson = "Deskripsi wajib diisi untuk terbit";
      if (!input.persyaratanJson)
        errs.persyaratanJson = "Persyaratan wajib diisi untuk terbit";
    }

    return errs;
  };

  const selesaiSukses = useCallback(
    (id?: number) => {
      setIsDirty(false);
      if (onSuccess) {
        onSuccess(id);
        router.refresh();
      } else if (id) {
        router.push(`/rekrutmen/lowongan/${id}`);
        router.refresh();
      } else {
        router.push("/rekrutmen/lowongan");
        router.refresh();
      }
    },
    [onSuccess, router]
  );

  const handleSimpanDraft = useCallback(async () => {
    setIsLoading(true);
    setErrors({});

    const input = buildInput();
    const validationErrors = validate(input, false);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Periksa kembali isian yang masih kurang");
      setIsLoading(false);
      return;
    }

    const hasil = isNew
      ? await createJobPosting(input)
      : lowongan
        ? await updateJobPosting(lowongan.id, input)
        : null;

    if (!hasil) {
      toast.error("Terjadi kesalahan");
      setIsLoading(false);
      return;
    }

    if (hasil.berhasil) {
      toast.success(
        isNew ? "Lowongan disimpan sebagai draft" : "Perubahan lowongan disimpan"
      );
      const idHasil =
        (hasil.data as { id?: number } | undefined)?.id ?? lowongan?.id;
      selesaiSukses(idHasil);
    } else {
      if (hasil.detail) setErrors(hasil.detail);
      toast.error(hasil.galat);
    }
    setIsLoading(false);
  }, [buildInput, isNew, lowongan, selesaiSukses]);

  const handleTerbit = useCallback(async () => {
    setIsLoading(true);
    setErrors({});

    const input = buildInput();
    const validationErrors = validate(input, true);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error("Lengkapi semua kolom wajib sebelum menerbitkan lowongan");
      setIsLoading(false);
      return;
    }

    let targetId = lowongan?.id;

    // Jika lowongan baru, buat dulu lalu langsung terbitkan
    if (isNew || !targetId) {
      const buatHasil = await createJobPosting(input);
      if (!buatHasil.berhasil || !buatHasil.data?.id) {
        if (!buatHasil.berhasil && buatHasil.detail) setErrors(buatHasil.detail);
        toast.error(
          buatHasil.berhasil ? "Gagal membuat lowongan" : buatHasil.galat
        );
        setIsLoading(false);
        return;
      }
      targetId = buatHasil.data.id;
    }

    const hasil = await publishJobPosting(targetId, input);

    if (hasil.berhasil) {
      toast.success("Lowongan berhasil diterbitkan ke halaman Karir");
      selesaiSukses(targetId);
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
  }, [buildInput, isNew, lowongan?.id, selesaiSukses]);

  const isTerbit =
    lowongan?.status === "terbit" || lowongan?.status === "ditutup";

  return (
    <div className="space-y-6">
      {/* Header halaman penuh (disembunyikan saat embedded di dalam Sheet) */}
      {!embedded && (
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
                ? "Isi detail posisi lalu simpan sebagai draft atau terbitkan langsung."
                : `Memperbarui posisi: ${lowongan?.judul}`}
            </p>
          </div>
        </div>
      )}

      {/* Form Sections */}
      <div className={embedded ? "space-y-6" : "max-w-4xl space-y-6"}>
        {/* 1. Informasi Posisi */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Informasi Posisi</h2>
            <p className="text-xs text-muted-foreground">
              Judul dan unit kerja yang membuka posisi ini.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="judul">
                Judul Posisi <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                id="judul"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Staf Human Capital"
                aria-invalid={!!errors.judul}
              />
              {errors.judul && (
                <p className="text-xs text-destructive">{errors.judul}</p>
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

        {/* 2. Detail Kontrak & Penempatan */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Kontrak & Penempatan</h2>
            <p className="text-xs text-muted-foreground">
              Pengaturan jenis kontrak, model kerja, level pengalaman, dan jumlah posisi.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="jenisKontrak">Jenis Kontrak</FieldLabel>
              <Select
                value={jenisKontrak ?? ""}
                onValueChange={(v) => setJenisKontrak(v || null)}
              >
                <SelectTrigger id="jenisKontrak" className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      val
                        ? (labelJenisKontrak[
                            val as keyof typeof labelJenisKontrak
                          ] ?? val)
                        : "Pilih jenis kontrak"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {OPSI_KONTRAK.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.jenisKontrak && (
                <p className="text-xs text-destructive">{errors.jenisKontrak}</p>
              )}
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="modelKerja">Model Kerja</FieldLabel>
              <Select
                value={modelKerja ?? ""}
                onValueChange={(v) => setModelKerja(v || null)}
              >
                <SelectTrigger id="modelKerja" className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      val
                        ? (labelModelKerja[
                            val as keyof typeof labelModelKerja
                          ] ?? val)
                        : "Pilih model kerja"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {OPSI_MODEL.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.modelKerja && (
                <p className="text-xs text-destructive">{errors.modelKerja}</p>
              )}
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="tingkat">Tingkat Pengalaman</FieldLabel>
              <Select
                value={tingkatPengalaman ?? ""}
                onValueChange={(v) => setTingkatPengalaman(v || null)}
              >
                <SelectTrigger id="tingkat" className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      val
                        ? (labelTingkatPengalaman[
                            val as keyof typeof labelTingkatPengalaman
                          ] ?? val)
                        : "Pilih tingkat pengalaman"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {OPSI_TINGKAT.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.tingkatPengalaman && (
                <p className="text-xs text-destructive">
                  {errors.tingkatPengalaman}
                </p>
              )}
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

            <div className="space-y-2 sm:col-span-2">
              <FieldLabel htmlFor="lokasi">Lokasi Penempatan</FieldLabel>
              <Input
                id="lokasi"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Banjarmasin, Kalimantan Selatan"
                aria-invalid={!!errors.lokasi}
              />
              {errors.lokasi && (
                <p className="text-xs text-destructive">{errors.lokasi}</p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Kompensasi */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Rentang Gaji (Opsional)</h2>
              <p className="text-xs text-muted-foreground">
                Atur kisaran gaji dan visibilitasnya di halaman Karir.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="tampilkanGaji"
                checked={tampilkanGaji}
                onCheckedChange={setTampilkanGaji}
              />
              <FieldLabel htmlFor="tampilkanGaji" className="mb-0 text-xs">
                Tampilkan ke publik
              </FieldLabel>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel htmlFor="gajiMin">Gaji Minimum (Rp)</FieldLabel>
              <Input
                id="gajiMin"
                value={formatRupiah(gajiMin)}
                onChange={(e) => setGajiMin(parseRupiah(e.target.value))}
                placeholder="Contoh: 5.000.000"
                aria-invalid={!!errors.gajiMin}
              />
              {errors.gajiMin && (
                <p className="text-xs text-destructive">{errors.gajiMin}</p>
              )}
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="gajiMaks">Gaji Maksimum (Rp)</FieldLabel>
              <Input
                id="gajiMaks"
                value={formatRupiah(gajiMaks)}
                onChange={(e) => setGajiMaks(parseRupiah(e.target.value))}
                placeholder="Contoh: 10.000.000"
                aria-invalid={!!errors.gajiMaks}
              />
              {errors.gajiMaks && (
                <p className="text-xs text-destructive">{errors.gajiMaks}</p>
              )}
            </div>
          </div>
        </section>

        {/* 4. Deskripsi & Persyaratan */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Deskripsi & Persyaratan</h2>
            <p className="text-xs text-muted-foreground">
              Tulis tanggung jawab utama dan kualifikasi kandidat secara jelas.
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <FieldLabel htmlFor="deskripsi">Deskripsi Pekerjaan</FieldLabel>
              <Textarea
                id="deskripsi"
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan peran, ruang lingkup kerja, dan tanggung jawab utama..."
                rows={5}
                aria-invalid={!!errors.deskripsiJson}
              />
              {errors.deskripsiJson && (
                <p className="text-xs text-destructive">
                  {errors.deskripsiJson}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <FieldLabel htmlFor="persyaratan">Persyaratan Kandidat</FieldLabel>
              <Textarea
                id="persyaratan"
                value={persyaratan}
                onChange={(e) => setPersyaratan(e.target.value)}
                placeholder="Cantumkan pendidikan, pengalaman, dan keahlian yang dibutuhkan..."
                rows={5}
                aria-invalid={!!errors.persyaratanJson}
              />
              {errors.persyaratanJson && (
                <p className="text-xs text-destructive">
                  {errors.persyaratanJson}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 5. Tahapan Seleksi Khusus Posisi Ini */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Tahapan Seleksi Posisi</h2>
            <p className="text-xs text-muted-foreground">
              Sesuaikan tahapan asesmen yang berlaku khusus untuk lowongan ini.
              Tahap inti selalu aktif, sedangkan tahap asesmen lanjutan dapat
              diaktifkan sesuai kebutuhan posisi.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Tahap Inti (Otomatis Aktif)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TAHAPAN_WAJIB_LOWONGAN.map((kode) => (
                  <Badge key={kode} variant="secondary" className="text-xs">
                    {DEFINISI_TAHAP_REKRUTMEN[kode].namaInternal}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Tahap Asesmen Opsional (Pilih yang Dibutuhkan)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {TAHAPAN_OPSIONAL_LOWONGAN.map((kode) => {
                  const def = DEFINISI_TAHAP_REKRUTMEN[kode];
                  const aktif = tahapanAktif.includes(kode);
                  return (
                    <label
                      key={kode}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                        aktif
                          ? "border-primary/50 bg-primary/[0.04]"
                          : "border-border/70 hover:bg-muted/40"
                      }`}
                    >
                      <Checkbox
                        checked={aktif}
                        onCheckedChange={() => toggleTahapOpsional(kode)}
                      />
                      <span className="font-medium">{def.namaInternal}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 6. Jadwal & Metrik Rekrutmen */}
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-sm font-semibold">Jadwal & Requisisi</h2>
            <p className="text-xs text-muted-foreground">
              Tanggal requisisi dipakai untuk menghitung metrik Time to Fill.
            </p>
          </div>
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
              <FieldLabel htmlFor="berakhirPada">Batas Lamaran</FieldLabel>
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
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            onClick={() =>
              onCancel ? onCancel() : router.push("/rekrutmen/lowongan")
            }
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleSimpanDraft}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Save className="mr-2 size-4" />
            )}
            {isTerbit ? "Simpan Perubahan" : "Simpan Draft"}
          </Button>
          {!isTerbit && (
            <Button type="button" onClick={handleTerbit} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Send className="mr-2 size-4" />
              )}
              Terbitkan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
