"use client";

/**
 * Formulir untuk membuat pekerjaan baru
 * Menggunakan React Hook Form + Zod
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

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
import { buatPekerjaan } from "@/lib/actions/pekerjaan";
import { FormTahap } from "../action/form-tahap";
import { MultiSelectKategori } from "../selection/multi-select-kategori";
import { MultiSelectKolaborator } from "../selection/multi-select-kolaborator";
import { z } from "zod";

interface FormulirPekerjaanProps {
  kategori: Array<{ id: number; nama: string }>;
  pengguna: Array<{ id: string; nama: string }>;
  currentUserId?: string;
}

// Schema untuk form
const skemaFormPekerjaan = z.object({
  jenis: z.enum(["harian", "proyek", "kolaborasi"]),
  nama: z.string().min(1, "Nama pekerjaan tidak boleh kosong"),
  keterangan: z.string().optional(),
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  tanggalSelesai: z.string().optional(),
  privat: z.boolean(),
  // Kategori
  kategoriIds: z.array(z.number()).optional(),
  kolaboratorIds: z.array(z.string()).optional(),
  // Harian
  hasil: z.enum(["selesai", "tertunda", "dibatalkan"]).optional(),
  alasan: z.string().optional(),
  tanggalHarapan: z.string().optional(),
  // Kolaborasi
  pihakKolaborator: z.string().optional(),
  lingkup: z.enum(["internal", "eksternal"]).optional(),
  // Tahap (untuk proyek/kolaborasi)
  tahap: z.array(z.object({
    nama: z.string().min(1, "Nama tahap tidak boleh kosong"),
    tanggalMulai: z.string().optional(),
    tanggalSelesai: z.string().optional(),
    status: z.enum(["belum_mulai", "sedang_jalan", "tertunda", "selesai"]),
  })).optional(),
});

type FormData = z.infer<typeof skemaFormPekerjaan>;

export function FormulirPekerjaan({ kategori, pengguna, currentUserId }: FormulirPekerjaanProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tahap, setTahap] = useState<Array<{
    id: string;
    nama: string;
    tanggalMulai: string;
    tanggalSelesai: string;
    status: "belum_mulai" | "sedang_jalan" | "tertunda" | "selesai";
  }>>([]);
  const [selectedKategori, setSelectedKategori] = useState<number[]>([]);
  const [selectedKolaborator, setSelectedKolaborator] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(skemaFormPekerjaan),
    defaultValues: {
      jenis: "harian" as const,
      nama: "",
      keterangan: "",
      tanggal: "",
      tanggalSelesai: "",
      privat: false as boolean,
    },
  });

  const jenis = watch("jenis");
  const hasil = watch("hasil");

  // Exclude current user from kolaborator list
  const excludeIds = currentUserId ? [currentUserId] : [];

  async function onSubmit(data: FormData) {
    setIsLoading(true);
    setError(null);

    // Validasi tambahan untuk harian
    if (data.jenis === "harian" && data.hasil === "tertunda") {
      if (!data.alasan || !data.tanggalHarapan) {
        setError("Pekerjaan tertunda wajib disertai alasan dan tanggal harapan");
        setIsLoading(false);
        return;
      }
    }

    if (data.jenis === "harian" && data.hasil === "dibatalkan") {
      if (!data.alasan) {
        setError("Pekerjaan dibatalkan wajib disertai alasan");
        setIsLoading(false);
        return;
      }
    }

    // Validasi tahap untuk proyek/kolaborasi
    if ((data.jenis === "proyek" || data.jenis === "kolaborasi") && tahap.length === 0) {
      setError("Pekerjaan proyek/kolaborasi wajib memiliki minimal 1 tahap");
      setIsLoading(false);
      return;
    }

    if (data.jenis === "kolaborasi") {
      if (!data.pihakKolaborator || !data.lingkup) {
        setError("Kolaborasi wajib disertai pihak dan lingkup");
        setIsLoading(false);
        return;
      }
    }

    // Auto-konversi ke kolaborasi jika ada kolaborator
    let finalJenis = data.jenis;
    if ((data.jenis === "proyek") && selectedKolaborator.length > 0) {
      finalJenis = "kolaborasi";
    }

    // Siapkan data submit
    const submitData = {
      ...data,
      jenis: finalJenis,
      kategoriIds: selectedKategori.length > 0 ? selectedKategori : undefined,
      kolaboratorIds: selectedKolaborator.length > 0 ? selectedKolaborator : undefined,
      tahap: tahap.length > 0 ? tahap.map((t, index) => ({
        nama: t.nama,
        tanggal_mulai: t.tanggalMulai || null,
        tanggal: t.tanggalSelesai || null,
        status: t.status,
        urutan: index,
      })) : undefined,
    };

    const hasil = await buatPekerjaan(submitData);

    if (!hasil.berhasil) {
      setError(hasil.galat);
      setIsLoading(false);
      return;
    }

    router.push("/pekerjaan");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Header Section */}
      <Card>
        <CardHeader>
          <CardTitle>Jenis Pekerjaan</CardTitle>
          <CardDescription>
            Pilih jenis pekerjaan sesuai dengan karakteristiknya
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            defaultValue={jenis}
            onValueChange={(value) =>
              setValue("jenis", value as "harian" | "proyek" | "kolaborasi")
            }
          >
            <SelectTrigger className="w-full md:w-[400px]">
              <SelectValue placeholder="Pilih jenis pekerjaan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="harian">📅 Harian — Selesai dalam satu hari</SelectItem>
              <SelectItem value="proyek">📋 Proyek/Program — Bertahap</SelectItem>
              <SelectItem value="kolaborasi">🤝 Kolaborasi — Melibatkan pihak lain</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Informasi Dasar */}
      <Card>
        <CardHeader>
          <CardTitle>Informasi Pekerjaan</CardTitle>
          <CardDescription>
            Lengkapi detail pekerjaan Anda
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Nama & Tanggal dalam grid */}
          <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="nama">Nama Pekerjaan *</FieldLabel>
              <Input
                id="nama"
                {...register("nama")}
                placeholder="Contoh: Rekrutmen Staff Administrasi"
              />
              {errors.nama && (
                <FieldError>{errors.nama.message}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="tanggal">Tanggal Mulai *</FieldLabel>
              <Input id="tanggal" type="date" {...register("tanggal")} />
              {errors.tanggal && (
                <FieldError>{errors.tanggal.message}</FieldError>
              )}
            </Field>
          </FieldGroup>

          {/* Tanggal Selesai untuk proyek/kolaborasi */}
          {(jenis === "proyek" || jenis === "kolaborasi") && (
            <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="tanggalSelesai">Tanggal Selesai</FieldLabel>
                <Input
                  id="tanggalSelesai"
                  type="date"
                  {...register("tanggalSelesai")}
                />
                <FieldDescription>
                  Tanggal target penyelesaian proyek
                </FieldDescription>
              </Field>
            </FieldGroup>
          )}

          <Separator />

          {/* Keterangan */}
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

          {/* Kategori & Kolaborator */}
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

          {/* Info auto-konversi */}
          {jenis === "proyek" && selectedKolaborator.length > 0 && (
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="text-muted-foreground">
                💡 Pekerjaan akan otomatis dikonversi menjadi <strong>Kolaborasi</strong> karena ada kolaborator internal yang ditambahkan.
              </p>
            </div>
          )}

          <Separator />

          {/* Privasi */}
          <Field>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FieldLabel htmlFor="privat" className="text-base">Tandai Privat</FieldLabel>
                <FieldDescription>
                  Pekerjaan privat hanya visible oleh pembuat, kolaborator, dan HCM
                </FieldDescription>
              </div>
              <Switch
                id="privat"
                checked={watch("privat")}
                onCheckedChange={(checked) => setValue("privat", checked)}
              />
            </div>
          </Field>
        </CardContent>
      </Card>

      {/* Field Khusus Harian */}
      {jenis === "harian" && (
        <Card>
          <CardHeader>
            <CardTitle>Hasil Pekerjaan</CardTitle>
            <CardDescription>
              Tandai hasil pekerjaan Anda
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="hasil">Hasil *</FieldLabel>
                <Select
                  onValueChange={(value) =>
                    setValue(
                      "hasil",
                      value as "selesai" | "tertunda" | "dibatalkan"
                    )
                  }
                >
                  <SelectTrigger id="hasil">
                    <SelectValue placeholder="Pilih hasil" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="selesai">✅ Selesai</SelectItem>
                    <SelectItem value="tertunda">⏸️ Tertunda</SelectItem>
                    <SelectItem value="dibatalkan">❌ Dibatalkan</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>

            {hasil === "tertunda" && (
              <FieldGroup className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="tanggalHarapan">
                    Tanggal Penyelesaian Diharapkan *
                  </FieldLabel>
                  <Input
                    id="tanggalHarapan"
                    type="date"
                    {...register("tanggalHarapan")}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="alasan">Alasan Tertunda *</FieldLabel>
                  <Textarea
                    id="alasan"
                    {...register("alasan")}
                    placeholder="Jelaskan alasan pekerjaan ditunda"
                    rows={2}
                  />
                  {errors.alasan && (
                    <FieldError>{errors.alasan.message}</FieldError>
                  )}
                </Field>
              </FieldGroup>
            )}

            {hasil === "dibatalkan" && (
              <Field>
                <FieldLabel htmlFor="alasan">Alasan Dibatalkan *</FieldLabel>
                <Textarea
                  id="alasan"
                  {...register("alasan")}
                  placeholder="Jelaskan alasan pekerjaan dibatalkan"
                  rows={2}
                />
                {errors.alasan && (
                  <FieldError>{errors.alasan.message}</FieldError>
                )}
              </Field>
            )}
          </CardContent>
        </Card>
      )}

      {/* Field Khusus Kolaborasi */}
      {jenis === "kolaborasi" && (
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
                <FieldLabel htmlFor="pihakKolaborator">
                  Pihak Kolaborator *
                </FieldLabel>
                <Input
                  id="pihakKolaborator"
                  {...register("pihakKolaborator")}
                  placeholder="Nama organisasi atau individu"
                />
                {errors.pihakKolaborator && (
                  <FieldError>{errors.pihakKolaborator.message}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="lingkup">Lingkup *</FieldLabel>
                <Select
                  onValueChange={(value) =>
                    setValue("lingkup", value as "internal" | "eksternal")
                  }
                >
                  <SelectTrigger id="lingkup">
                    <SelectValue placeholder="Pilih lingkup" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="internal">
                      🏢 Internal (sesama unit yayasan)
                    </SelectItem>
                    <SelectItem value="eksternal">
                      🌐 Eksternal (di luar yayasan)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      )}

      {/* Field Khusus Proyek & Kolaborasi - Tahap */}
      {(jenis === "proyek" || jenis === "kolaborasi") && (
        <Card>
          <CardHeader>
            <CardTitle>Tahap Pekerjaan</CardTitle>
            <CardDescription>
              Pecah pekerjaan menjadi beberapa tahap untuk melacak progress
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormTahap tahap={tahap} onChange={setTahap} />
          </CardContent>
        </Card>
      )}

      {/* Tombol Submit */}
      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={() => router.back()}>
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
