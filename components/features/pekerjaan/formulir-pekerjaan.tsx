"use client";

/**
 * Formulir untuk membuat pekerjaan baru
 * Menggunakan React Hook Form + Zod
 *
 * Prinsip:
 * - Payload dibangun dari jenis AKHIR (bangunPayload), bukan `...data`,
 *   sehingga nilai sisa dari bagian form yang sudah disembunyikan tidak terkirim.
 * - String kosong tidak pernah dikirim: diubah menjadi undefined.
 * - Aturan lintas-field ada di satu tempat (superRefine) dan error menempel di field-nya.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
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
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";
import { buatPekerjaan } from "@/lib/actions/pekerjaan";
import { FormPengulangan } from "@/components/features/pekerjaan/form-pengulangan";
import type { AturanBerulangFormValue } from "@/components/features/pekerjaan/form-pengulangan";
import { FormTahap } from "./form-tahap";
import { MultiSelectKategori } from "./multi-select-kategori";
import { MultiSelectKolaborator } from "./multi-select-kolaborator";

// ============================================
// Label mapping untuk Select
// ============================================

const LABEL_JENIS: Record<string, string> = {
  harian: "Harian — Selesai dalam satu hari",
  proyek: "Proyek/Program — Bertahap",
  kolaborasi: "Kolaborasi — Melibatkan pihak lain",
};

const LABEL_HASIL: Record<string, string> = {
  belum_mulai: "Belum Dimulai",
  selesai: "Selesai",
  tertunda: "Tertunda",
  dibatalkan: "Dibatalkan",
};

const LABEL_LINGKUP: Record<string, string> = {
  internal: "Internal (sesama unit yayasan)",
  eksternal: "Eksternal (di luar yayasan)",
};

// Helper untuk format label dari snake_case
function formatLabel(value: string): string {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// ============================================
// Tipe & schema
// ============================================

type Jenis = "harian" | "proyek" | "kolaborasi";
type StatusTahap = "belum_mulai" | "sedang_jalan" | "tertunda" | "selesai";

interface TahapForm {
  id: string;
  nama: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: StatusTahap;
}

interface FormulirPekerjaanProps {
  kategori: Array<{ id: number; nama: string }>;
  pengguna: Array<{ id: string; nama: string }>;
  currentUserId?: string;
  onSuccess?: (id?: number) => void;
  onCancel?: () => void;
}

const skemaFormPekerjaan = z
  .object({
    jenis: z.enum(["harian", "proyek", "kolaborasi"]),
    nama: z.string().trim().min(1, "Nama pekerjaan tidak boleh kosong"),
    keterangan: z.string().optional(),
    tanggal: z.string().min(1, "Tanggal wajib diisi"),
    tanggalSelesai: z.string().optional(),
    privat: z.boolean(),
    // Harian
    hasil: z.enum(["belum_mulai", "selesai", "tertunda", "dibatalkan"]).optional(),
    alasan: z.string().optional(),
    tanggalHarapan: z.string().optional(),
    // Kolaborasi
    pihakKolaborator: z.string().optional(),
    lingkup: z.enum(["internal", "eksternal"]).optional(),
  })
  .superRefine((d, ctx) => {
    const galat = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if (d.jenis === "harian") {
      if (!d.hasil) galat("hasil", "Hasil wajib dipilih");

      if (d.hasil === "tertunda") {
        if (!d.alasan?.trim()) galat("alasan", "Alasan tertunda wajib diisi");
        if (!d.tanggalHarapan) {
          galat("tanggalHarapan", "Tanggal penyelesaian diharapkan wajib diisi");
        } else if (d.tanggal && d.tanggalHarapan < d.tanggal) {
          galat("tanggalHarapan", "Tanggal harapan tidak boleh sebelum tanggal mulai");
        }
      }

      if (d.hasil === "dibatalkan" && !d.alasan?.trim()) {
        galat("alasan", "Alasan dibatalkan wajib diisi");
      }
    }

    if (d.jenis === "kolaborasi") {
      if (!d.pihakKolaborator?.trim()) {
        galat("pihakKolaborator", "Pihak kolaborator wajib diisi");
      }
      if (!d.lingkup) galat("lingkup", "Lingkup wajib dipilih");
    }

    if (d.jenis !== "harian" && d.tanggalSelesai && d.tanggal && d.tanggalSelesai < d.tanggal) {
      galat("tanggalSelesai", "Tanggal selesai tidak boleh sebelum tanggal mulai");
    }
  });

type FormPekerjaanValues = z.infer<typeof skemaFormPekerjaan>;

// ============================================
// Helper (murni, di luar komponen)
// ============================================

/** Teks kosong/spasi saja menjadi undefined, agar tidak terkirim sebagai "". */
const teks = (v?: string) => v?.trim() || undefined;

/** Tanggal hari ini di zona WITA (konsisten antara SSR dan klien). */
function hariIni(): string {
  return tanggalHariIniWita();
}

/** Validasi tahap. Mengembalikan pesan error, atau null bila valid. */
function validasiTahap(tahap: TahapForm[]): string | null {
  if (tahap.length === 0) {
    return "Pekerjaan proyek/kolaborasi wajib memiliki minimal 1 tahap";
  }
  if (tahap.some((t) => !t.nama.trim())) {
    return "Nama setiap tahap tidak boleh kosong";
  }
  if (
    tahap.some(
      (t) => t.tanggalMulai && t.tanggalSelesai && t.tanggalSelesai < t.tanggalMulai
    )
  ) {
    return "Tanggal selesai tahap tidak boleh sebelum tanggal mulainya";
  }
  return null;
}

interface BangunPayloadArgs {
  data: FormPekerjaanValues;
  jenis: Jenis; // jenis akhir (sudah termasuk auto-konversi)
  tahap: TahapForm[];
  kategoriIds: number[];
  kolaboratorIds: string[];
  aturanBerulang?: AturanBerulangFormValue;
}

/** Hanya field yang relevan dengan jenis akhir yang dikirim. */
function bangunPayload({ data, jenis, tahap, kategoriIds, kolaboratorIds, aturanBerulang }: BangunPayloadArgs) {
  const harian = jenis === "harian";
  const kolaborasi = jenis === "kolaborasi";

  const payload: Record<string, unknown> = {
    jenis,
    nama: data.nama.trim(),
    keterangan: teks(data.keterangan),
    tanggal: data.tanggal,
    tanggalSelesai: harian ? undefined : teks(data.tanggalSelesai),
    privat: data.privat,
    kategoriIds: kategoriIds.length > 0 ? kategoriIds : undefined,
    kolaboratorIds: kolaboratorIds.length > 0 ? kolaboratorIds : undefined,

    // Khusus harian
    hasil: harian ? data.hasil : undefined,
    alasan:
      harian && (data.hasil === "tertunda" || data.hasil === "dibatalkan")
        ? teks(data.alasan)
        : undefined,
    tanggalHarapan:
      harian && data.hasil === "tertunda" ? teks(data.tanggalHarapan) : undefined,

    // Khusus kolaborasi
    pihakKolaborator: kolaborasi ? teks(data.pihakKolaborator) : undefined,
    lingkup: kolaborasi ? data.lingkup : undefined,

    // Khusus proyek/kolaborasi
    tahap:
      harian || tahap.length === 0
        ? undefined
        : tahap.map((t, index) => ({
            nama: t.nama.trim(),
            tanggal_mulai: t.tanggalMulai || null,
            tanggal: t.tanggalSelesai || null,
            status: t.status,
            urutan: index,
          })),
  };

  // Pengulangan
  if (aturanBerulang?.berulang && aturanBerulang.frekuensi) {
    payload.aturan = {
      frekuensi: aturanBerulang.frekuensi,
      interval_ulang: aturanBerulang.interval ?? 1,
      hari_minggu: aturanBerulang.hariMinggu,
      berakhir_pada: aturanBerulang.berakhirPada,
      jumlah_kejadian: aturanBerulang.jumlahKejadian,
    };
  }

  return payload;
}

// ============================================
// Komponen
// ============================================

export function FormulirPekerjaan({
  kategori,
  pengguna,
  currentUserId,
  onSuccess,
  onCancel,
}: FormulirPekerjaanProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tahapError, setTahapError] = useState<string | null>(null);
  const [tahap, setTahap] = useState<TahapForm[]>([]);
  const [selectedKategori, setSelectedKategori] = useState<number[]>([]);
  const [selectedKolaborator, setSelectedKolaborator] = useState<string[]>([]);
  const [ulang, setUlang] = useState(false);
  const [aturanBerulang, setAturanBerulang] = useState<AturanBerulangFormValue>({
    berulang: false,
    frekuensi: "harian",
    interval: 1,
  });

  // Opsi integrasi ke Kalender Kegiatan
  const [masukkanKalender, setMasukkanKalender] = useState(false);
  const [kalJamMulai, setKalJamMulai] = useState("09:00");
  const [kalJamSelesai, setKalJamSelesai] = useState("10:00");
  const [kalJenis, setKalJenis] = useState<"offline" | "online">("offline");
  const [kalLokasi, setKalLokasi] = useState("Kantor Yayasan Hasnur Centre");
  const [kalLinkOnline, setKalLinkOnline] = useState("");

  const errorRef = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    setError: setFieldError,
    formState: { errors },
  } = useForm<FormPekerjaanValues>({
    resolver: zodResolver(skemaFormPekerjaan),
    defaultValues: {
      jenis: "harian",
      nama: "",
      keterangan: "",
      tanggal: hariIni(),
      tanggalSelesai: "",
      privat: false,
    },
  });

  const jenis = watch("jenis");
  const hasil = watch("hasil");
  const tanggal = watch("tanggal");
  const tanggalSelesai = watch("tanggalSelesai");

  // Satu sumber kebenaran untuk jenis akhir (dipakai di UI dan payload)
  const jenisEfektif: Jenis =
    jenis === "proyek" && selectedKolaborator.length > 0 ? "kolaborasi" : jenis;

  // Stabil supaya tidak memicu render ulang di MultiSelectKolaborator
  const excludeIds = useMemo(
    () => (currentUserId ? [currentUserId] : []),
    [currentUserId]
  );

  // Gulir ke banner error agar terlihat di form yang panjang
  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  /** Ganti jenis sambil membersihkan nilai milik jenis lain. */
  function gantiJenis(baru: Jenis) {
    setValue("jenis", baru, { shouldDirty: true });

    if (baru !== "harian") {
      setValue("hasil", undefined);
      setValue("alasan", "");
      setValue("tanggalHarapan", "");
    }
    if (baru === "harian") {
      setValue("tanggalSelesai", "");
    }
    if (baru !== "kolaborasi") {
      setValue("pihakKolaborator", "");
      setValue("lingkup", undefined);
    }

    clearErrors();
    setError(null);
    setTahapError(null);
  }

  /** Ganti hasil harian sambil membersihkan field yang tidak relevan lagi. */
  function gantiHasil(baru: FormPekerjaanValues["hasil"]) {
    setValue("hasil", baru, { shouldDirty: true, shouldValidate: true });

    if (baru !== "tertunda") setValue("tanggalHarapan", "");
    if (baru !== "tertunda" && baru !== "dibatalkan") setValue("alasan", "");
    clearErrors(["alasan", "tanggalHarapan"]);
  }

  async function onSubmit(data: FormPekerjaanValues) {
    setError(null);
    setTahapError(null);

    // Validasi yang tidak masuk schema (tahap disimpan di state terpisah)
    if (jenisEfektif !== "harian") {
      const pesan = validasiTahap(tahap);
      if (pesan) {
        setTahapError(pesan);
        return;
      }
    }

    // DB mewajibkan pihak_kolaborator & lingkup untuk jenis kolaborasi.
    // Dicek pada jenis AKHIR, karena proyek + kolaborator internal dikonversi otomatis.
    if (jenisEfektif === "kolaborasi") {
      let lengkap = true;
      if (!data.pihakKolaborator?.trim()) {
        setFieldError("pihakKolaborator", { message: "Pihak kolaborator wajib diisi" });
        lengkap = false;
      }
      if (!data.lingkup) {
        setFieldError("lingkup", { message: "Lingkup wajib dipilih" });
        lengkap = false;
      }
      if (!lengkap) return;
    }

    if (masukkanKalender) {
      if (kalJamMulai >= kalJamSelesai) {
        setError("Jam selesai Kalender Kegiatan harus setelah jam mulai.");
        return;
      }
      if (kalJenis === "offline" && !kalLokasi.trim()) {
        setError("Lokasi wajib diisi untuk kegiatan offline di Kalender Kegiatan.");
        return;
      }
    }

    setIsLoading(true);
    try {
      const payloadDasar = bangunPayload({
        data,
        jenis: jenisEfektif,
        tahap,
        kategoriIds: selectedKategori,
        kolaboratorIds: selectedKolaborator,
        aturanBerulang,
      });

      const respons = await buatPekerjaan({
        ...payloadDasar,
        ...(masukkanKalender
          ? {
              kalenderKegiatan: {
                jam_mulai: kalJamMulai,
                jam_selesai: kalJamSelesai,
                jenis: kalJenis,
                lokasi: kalJenis === "offline" ? kalLokasi.trim() : null,
                link_online:
                  kalJenis === "online" ? kalLinkOnline.trim() || null : null,
              },
            }
          : {}),
      });

      if (!respons.berhasil) {
        setError(respons.galat);
        return;
      }

      toast.success(respons.pesan ?? "Pekerjaan berhasil dibuat");
      if (onSuccess) {
        onSuccess(respons.data?.id);
        router.refresh();
      } else {
        router.push("/pekerjaan");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {error && (
        <div
          ref={errorRef}
          role="alert"
          className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Jenis */}
      <Card>
        <CardHeader>
          <CardTitle>Jenis Pekerjaan</CardTitle>
          <CardDescription>
            Pilih jenis pekerjaan sesuai dengan karakteristiknya
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            value={jenis}
            onValueChange={(value) => {
              if (value) gantiJenis(value as Jenis);
            }}
          >
            <SelectTrigger
              className="w-full md:w-[400px]"
              aria-label="Jenis pekerjaan"
            >
              <SelectValue>{LABEL_JENIS[jenis] ?? jenis}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="harian"><span>Harian — Selesai dalam satu hari</span></SelectItem>
              <SelectItem value="proyek"><span>Proyek/Program — Bertahap</span></SelectItem>
              <SelectItem value="kolaborasi"><span>Kolaborasi — Melibatkan pihak lain</span></SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Informasi dasar */}
      <Card>
        <CardHeader>
          <CardTitle>Informasi Pekerjaan</CardTitle>
          <CardDescription>Lengkapi detail pekerjaan Anda</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="nama">Nama Pekerjaan *</FieldLabel>
              <Input
                id="nama"
                {...register("nama")}
                aria-invalid={!!errors.nama}
                placeholder="Contoh: Rekrutmen Staff Administrasi"
              />
              {errors.nama && <FieldError>{errors.nama.message}</FieldError>}
            </Field>

            <Field>
              <FieldLabel htmlFor="tanggal">Tanggal Mulai *</FieldLabel>
              <Input
                id="tanggal"
                type="date"
                {...register("tanggal")}
                aria-invalid={!!errors.tanggal}
              />
              {errors.tanggal && <FieldError>{errors.tanggal.message}</FieldError>}
            </Field>
          </FieldGroup>

          {jenis !== "harian" && (
            <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="tanggalSelesai">Tanggal Selesai</FieldLabel>
                <Input
                  id="tanggalSelesai"
                  type="date"
                  {...register("tanggalSelesai")}
                  aria-invalid={!!errors.tanggalSelesai}
                />
                <FieldDescription>Tanggal target penyelesaian proyek</FieldDescription>
                {errors.tanggalSelesai && (
                  <FieldError>{errors.tanggalSelesai.message}</FieldError>
                )}
              </Field>
            </FieldGroup>
          )}

          <Separator />

          <Field>
            <FieldLabel htmlFor="keterangan">Keterangan</FieldLabel>
            <Textarea
              id="keterangan"
              {...register("keterangan")}
              placeholder="Jelaskan deskripsi pekerjaan..."
              rows={3}
            />
          </Field>

          <Separator />

          <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MultiSelectKategori
              kategori={kategori}
              selected={selectedKategori}
              onChange={setSelectedKategori}
              label="Kategori"
            />

            <MultiSelectKolaborator
              pengguna={pengguna}
              selected={selectedKolaborator}
              onChange={setSelectedKolaborator}
              excludeIds={excludeIds}
              label="Kolaborator Internal"
            />
          </FieldGroup>

          {jenis === "proyek" && selectedKolaborator.length > 0 && (
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="text-muted-foreground">
                Pekerjaan akan otomatis dikonversi menjadi <strong>Kolaborasi</strong>{" "}
                karena ada kolaborator internal yang ditambahkan. Lengkapi pihak
                kolaborator dan lingkup di bagian Informasi Kolaborasi.
              </p>
            </div>
          )}

          <Separator />

          <Field>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FieldLabel htmlFor="privat" className="text-base">
                  Tandai Privat
                </FieldLabel>
                <FieldDescription>
                  Pekerjaan privat hanya visible oleh pembuat, kolaborator, dan HCM
                </FieldDescription>
              </div>
              <Controller
                name="privat"
                control={control}
                render={({ field }) => (
                  <Switch
                    id="privat"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          </Field>
        </CardContent>
      </Card>

      {/* Khusus harian */}
      {jenis === "harian" && (
        <Card>
          <CardHeader>
            <CardTitle>Hasil Pekerjaan</CardTitle>
            <CardDescription>Tandai hasil pekerjaan Anda</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="hasil">Hasil *</FieldLabel>
                <Select
                  value={hasil ?? null}
                  onValueChange={(value) =>
                    gantiHasil((value ?? undefined) as FormPekerjaanValues["hasil"])
                  }
                >
                  <SelectTrigger id="hasil" aria-invalid={!!errors.hasil}>
                    <SelectValue>{hasil ? (LABEL_HASIL[hasil] ?? formatLabel(hasil)) : "Pilih hasil"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="belum_mulai"><span>Belum Dimulai</span></SelectItem>
                    <SelectItem value="selesai"><span>Selesai</span></SelectItem>
                    <SelectItem value="tertunda"><span>Tertunda</span></SelectItem>
                    <SelectItem value="dibatalkan"><span>Dibatalkan</span></SelectItem>
                  </SelectContent>
                </Select>
                {errors.hasil && <FieldError>{errors.hasil.message}</FieldError>}
              </Field>
            </FieldGroup>

            {(hasil === "tertunda" || hasil === "dibatalkan") && (
              <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hasil === "tertunda" && (
                  <Field>
                    <FieldLabel htmlFor="tanggalHarapan">
                      Tanggal Penyelesaian Diharapkan *
                    </FieldLabel>
                    <Input
                      id="tanggalHarapan"
                      type="date"
                      {...register("tanggalHarapan")}
                      aria-invalid={!!errors.tanggalHarapan}
                    />
                    {errors.tanggalHarapan && (
                      <FieldError>{errors.tanggalHarapan.message}</FieldError>
                    )}
                  </Field>
                )}

                <Field>
                  <FieldLabel htmlFor="alasan">
                    {hasil === "tertunda" ? "Alasan Tertunda *" : "Alasan Dibatalkan *"}
                  </FieldLabel>
                  <Textarea
                    id="alasan"
                    {...register("alasan")}
                    aria-invalid={!!errors.alasan}
                    placeholder={
                      hasil === "tertunda"
                        ? "Jelaskan alasan pekerjaan ditunda"
                        : "Jelaskan alasan pekerjaan dibatalkan"
                    }
                    rows={2}
                  />
                  {errors.alasan && <FieldError>{errors.alasan.message}</FieldError>}
                </Field>
              </FieldGroup>
            )}
          </CardContent>
        </Card>
      )}

      {/* Khusus kolaborasi */}
      {jenisEfektif === "kolaborasi" && (
        <Card>
          <CardHeader>
            <CardTitle>Informasi Kolaborasi</CardTitle>
            <CardDescription>
              Lengkapi informasi pihak kolaborator eksternal
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="pihakKolaborator">Pihak Kolaborator *</FieldLabel>
                <Input
                  id="pihakKolaborator"
                  {...register("pihakKolaborator")}
                  aria-invalid={!!errors.pihakKolaborator}
                  placeholder="Nama organisasi atau individu"
                />
                {errors.pihakKolaborator && (
                  <FieldError>{errors.pihakKolaborator.message}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="lingkup">Lingkup *</FieldLabel>
                <Controller
                  name="lingkup"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value ?? null}
                      onValueChange={(value) => field.onChange(value ?? undefined)}
                    >
                      <SelectTrigger id="lingkup" aria-invalid={!!errors.lingkup}>
                        <SelectValue>{field.value ? (LABEL_LINGKUP[field.value] ?? formatLabel(field.value)) : "Pilih lingkup"}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="internal">
                          <span>Internal (sesama unit yayasan)</span>
                        </SelectItem>
                        <SelectItem value="eksternal">
                          <span>Eksternal (di luar yayasan)</span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.lingkup && <FieldError>{errors.lingkup.message}</FieldError>}
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      )}

      {/* Tahap: proyek & kolaborasi (termasuk hasil auto-konversi) */}
      {jenisEfektif !== "harian" && (
        <Card>
          <CardHeader>
            <CardTitle>Tahap Pekerjaan</CardTitle>
            <CardDescription>
              Pecah pekerjaan menjadi beberapa tahap untuk melacak progress
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormTahap
              tahap={tahap}
              onChange={(nilai) => {
                setTahap(nilai);
                if (tahapError) setTahapError(null);
              }}
              tanggalMin={tanggal}
              tanggalMax={tanggalSelesai || undefined}
            />
            {tahapError && (
              <p role="alert" className="text-sm text-destructive">
                {tahapError}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Section Pengulangan */}
      <Card>
        <CardHeader>
          <CardTitle>Pengulangan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel>Ulangi pekerjaan ini</FieldLabel>
              <Switch checked={ulang} onCheckedChange={setUlang} />
            </div>
          </Field>

          {ulang && (
            <FormPengulangan
              tanggal={watch("tanggal") ?? hariIni()}
              value={aturanBerulang}
              onChange={setAturanBerulang}
            />
          )}
        </CardContent>
      </Card>

      {/* Section Integrasi Kalender Kegiatan */}
      <Card>
        <CardHeader>
          <CardTitle>Kalender Kegiatan</CardTitle>
          <CardDescription>
            Opsional: tampilkan pekerjaan ini otomatis sebagai jadwal di
            Kalender Kegiatan HC
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel>Masukkan ke Kalender Kegiatan</FieldLabel>
              <Switch
                checked={masukkanKalender}
                onCheckedChange={setMasukkanKalender}
              />
            </div>
          </Field>

          {masukkanKalender && (
            <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="kal-jam-mulai">Jam Mulai *</FieldLabel>
                  <Input
                    id="kal-jam-mulai"
                    type="time"
                    value={kalJamMulai}
                    onChange={(e) => setKalJamMulai(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="kal-jam-selesai">Jam Selesai *</FieldLabel>
                  <Input
                    id="kal-jam-selesai"
                    type="time"
                    value={kalJamSelesai}
                    onChange={(e) => setKalJamSelesai(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Jenis Kegiatan</FieldLabel>
                  <Select
                    value={kalJenis}
                    onValueChange={(v) =>
                      v && setKalJenis(v as "offline" | "online")
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(val: string | null) =>
                          val === "online" ? "Online" : "Offline"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="offline">Offline</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              {kalJenis === "offline" ? (
                <Field>
                  <FieldLabel htmlFor="kal-lokasi">Lokasi Kegiatan *</FieldLabel>
                  <Input
                    id="kal-lokasi"
                    value={kalLokasi}
                    onChange={(e) => setKalLokasi(e.target.value)}
                    placeholder="Contoh: Ruang Rapat Lt. 2 / Kantor YHC"
                  />
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor="kal-link">
                    Tautan Meeting (Opsional)
                  </FieldLabel>
                  <Input
                    id="kal-link"
                    type="url"
                    value={kalLinkOnline}
                    onChange={(e) => setKalLinkOnline(e.target.value)}
                    placeholder="https://zoom.us/j/... atau https://meet.google.com/..."
                  />
                </Field>
              )}

              {ulang && (
                <p className="text-xs text-muted-foreground">
                  Aturan pengulangan pekerjaan di atas otomatis akan disalin ke
                  Kalender Kegiatan.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => (onCancel ? onCancel() : router.back())}
        >
          Batal
        </Button>
        <Button type="submit" disabled={isLoading} size="lg">
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            "Simpan Pekerjaan"
          )}
        </Button>
      </div>
    </form>
  );
}