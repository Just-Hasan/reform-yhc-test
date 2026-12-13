"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MultiSelectKategori } from "./multi-select-kategori";
import { MultiSelectKolaborator } from "./multi-select-kolaborator";
import {
  ambilDetailPekerjaanAction,
  updatePekerjaan,
} from "@/lib/actions/pekerjaan";
import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";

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

const LABEL_JENIS: Record<string, string> = {
  harian: "Harian",
  proyek: "Proyek / Program",
  kolaborasi: "Kolaborasi",
};

interface SheetEditPekerjaanProps {
  pekerjaanId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kategori: Array<{ id: number; nama: string }>;
  pengguna: Array<{ id: string; nama: string }>;
  currentUserId?: string;
  onSuccess?: () => void;
}

export function SheetEditPekerjaan({
  pekerjaanId,
  open,
  onOpenChange,
  kategori,
  pengguna,
  currentUserId,
  onSuccess,
}: SheetEditPekerjaanProps) {
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const [jenis, setJenis] = useState<string>("harian");
  const [nama, setNama] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [tanggalSelesai, setTanggalSelesai] = useState("");
  const [privat, setPrivat] = useState(false);
  const [hasil, setHasil] = useState<string>("belum_mulai");
  const [alasan, setAlasan] = useState("");
  const [tanggalHarapan, setTanggalHarapan] = useState("");
  const [pihakKolaborator, setPihakKolaborator] = useState("");
  const [lingkup, setLingkup] = useState<string>("internal");
  const [kategoriIds, setKategoriIds] = useState<number[]>([]);
  const [kolaboratorIds, setKolaboratorIds] = useState<string[]>([]);

  const excludeIds = useMemo(
    () => (currentUserId ? [currentUserId] : []),
    [currentUserId]
  );

  useEffect(() => {
    if (!open || !pekerjaanId) return;
    let aktif = true;
    setMemuat(true);
    setGalat(null);

    ambilDetailPekerjaanAction(pekerjaanId).then((res) => {
      if (!aktif) return;
      setMemuat(false);
      if (!res.berhasil || !res.data) {
        setGalat(res.berhasil ? "Data tidak ditemukan" : res.galat);
        return;
      }
      const d = res.data;
      setJenis(d.jenis);
      setNama(d.nama);
      setKeterangan(d.keterangan ?? "");
      setTanggal(d.tanggal);
      setTanggalSelesai(d.tanggal_selesai ?? "");
      setPrivat(d.privat);
      setHasil(d.hasil ?? "belum_mulai");
      setAlasan(d.alasan ?? "");
      setTanggalHarapan(d.tanggal_harapan ?? "");
      setPihakKolaborator(d.pihak_kolaborator ?? "");
      setLingkup(d.lingkup ?? "internal");
      setKategoriIds(d.kategori.map((k) => k.kategori_id));
      setKolaboratorIds(d.kolaborator.map((k) => k.profil_id));
    });

    return () => {
      aktif = false;
    };
  }, [open, pekerjaanId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pekerjaanId) return;

    if (!nama.trim()) {
      setGalat("Nama pekerjaan wajib diisi");
      return;
    }

    if (jenis === "harian") {
      if ((hasil === "tertunda" || hasil === "dibatalkan") && !alasan.trim()) {
        setGalat("Alasan wajib diisi untuk status tertunda atau dibatalkan");
        return;
      }
      if (hasil === "tertunda" && !tanggalHarapan) {
        setGalat("Tanggal penyelesaian diharapkan wajib diisi untuk status tertunda");
        return;
      }
    }

    if (jenis !== "harian" && tanggalSelesai && tanggal && tanggalSelesai < tanggal) {
      setGalat("Tanggal selesai tidak boleh sebelum tanggal mulai");
      return;
    }

    setMenyimpan(true);
    setGalat(null);

    try {
      const payload: Record<string, unknown> = {
        nama: nama.trim(),
        keterangan: keterangan.trim() || null,
        tanggal,
        privat,
        kategoriIds,
        kolaboratorIds,
      };

      if (jenis === "harian") {
        payload.hasil = hasil;
        payload.alasan =
          hasil === "tertunda" || hasil === "dibatalkan"
            ? alasan.trim() || null
            : null;
        payload.tanggalHarapan =
          hasil === "tertunda" ? tanggalHarapan || null : null;
      } else {
        payload.tanggalSelesai = tanggalSelesai || null;
      }

      if (jenis === "kolaborasi") {
        payload.pihakKolaborator = pihakKolaborator.trim() || null;
        payload.lingkup = lingkup || null;
      }

      const res = await updatePekerjaan(pekerjaanId, payload);
      if (!res.berhasil) {
        setGalat(res.galat);
        return;
      }

      toast.success(res.pesan ?? "Pekerjaan berhasil diperbarui");
      onOpenChange(false);
      onSuccess?.();
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:sm:max-w-2xl"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Edit Pekerjaan</SheetTitle>
          <SheetDescription>
            Perbarui informasi pekerjaan ({LABEL_JENIS[jenis] ?? jenis}).
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {memuat ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {galat && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {galat}
                </div>
              )}

              <Field>
                <FieldLabel htmlFor="edit-nama">Nama Pekerjaan *</FieldLabel>
                <Input
                  id="edit-nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama pekerjaan"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="edit-keterangan">Keterangan</FieldLabel>
                <Textarea
                  id="edit-keterangan"
                  rows={3}
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Deskripsi atau catatan tambahan"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="edit-tanggal">
                    {jenis === "harian" ? "Tanggal *" : "Tanggal Mulai *"}
                  </FieldLabel>
                  <Input
                    id="edit-tanggal"
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </Field>

                {jenis !== "harian" && (
                  <Field>
                    <FieldLabel htmlFor="edit-tanggal-selesai">
                      Target Selesai
                    </FieldLabel>
                    <Input
                      id="edit-tanggal-selesai"
                      type="date"
                      value={tanggalSelesai}
                      min={tanggal || undefined}
                      onChange={(e) => setTanggalSelesai(e.target.value)}
                    />
                  </Field>
                )}
              </div>

              {jenis === "harian" && (
                <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
                  <Field>
                    <FieldLabel>Status Hasil</FieldLabel>
                    <Select
                      value={hasil}
                      onValueChange={(v) => v && setHasil(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {(val: string | null) =>
                            val ? (LABEL_HASIL[val] ?? val) : "Pilih status"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(LABEL_HASIL).map(([val, label]) => (
                          <SelectItem key={val} value={val}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  {(hasil === "tertunda" || hasil === "dibatalkan") && (
                    <Field>
                      <FieldLabel htmlFor="edit-alasan">Alasan *</FieldLabel>
                      <Textarea
                        id="edit-alasan"
                        rows={2}
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        placeholder="Jelaskan alasan..."
                      />
                    </Field>
                  )}

                  {hasil === "tertunda" && (
                    <Field>
                      <FieldLabel htmlFor="edit-tanggal-harapan">
                        Tanggal Penyelesaian Diharapkan *
                      </FieldLabel>
                      <Input
                        id="edit-tanggal-harapan"
                        type="date"
                        min={tanggalHariIniWita()}
                        value={tanggalHarapan}
                        onChange={(e) => setTanggalHarapan(e.target.value)}
                      />
                    </Field>
                  )}
                </div>
              )}

              {jenis === "kolaborasi" && (
                <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
                  <Field>
                    <FieldLabel htmlFor="edit-pihak">
                      Pihak Kolaborator
                    </FieldLabel>
                    <Input
                      id="edit-pihak"
                      value={pihakKolaborator}
                      onChange={(e) => setPihakKolaborator(e.target.value)}
                      placeholder="Unit atau pihak eksternal"
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Lingkup Kolaborasi</FieldLabel>
                    <Select
                      value={lingkup}
                      onValueChange={(v) => v && setLingkup(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {(val: string | null) =>
                            val ? (LABEL_LINGKUP[val] ?? val) : "Pilih lingkup"
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(LABEL_LINGKUP).map(([val, label]) => (
                          <SelectItem key={val} value={val}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              )}

              <Field>
                <FieldLabel>Kategori</FieldLabel>
                <MultiSelectKategori
                  kategori={kategori}
                  selected={kategoriIds}
                  onChange={setKategoriIds}
                />
              </Field>

              <Field>
                <FieldLabel>Kolaborator Internal</FieldLabel>
                <MultiSelectKolaborator
                  pengguna={pengguna}
                  selected={kolaboratorIds}
                  onChange={setKolaboratorIds}
                  excludeIds={excludeIds}
                />
              </Field>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <FieldLabel>Pekerjaan Privat</FieldLabel>
                  <FieldDescription>
                    Hanya terlihat oleh Anda dan kolaborator.
                  </FieldDescription>
                </div>
                <Switch checked={privat} onCheckedChange={setPrivat} />
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={menyimpan}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={menyimpan}>
                  {menyimpan ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Perubahan"
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
