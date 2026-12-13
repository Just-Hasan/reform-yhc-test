"use client";

/**
 * Tab 2 (Skala & Jangkar), Tab 3 (Pertanyaan Esai), dan Tab 4 (Master Penilai Tetap)
 * untuk halaman Konfigurasi Instrumen 360°.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  hapusPenilaiTetap360,
  hapusTerbuka360,
  perbaruiMetaDanSkalaInstrumen360,
  simpanPenilaiTetap360,
  simpanTerbuka360,
} from "@/lib/actions/kinerja-360-instrumen";
import {
  LABEL_KELOMPOK,
  type InstrumenLengkap,
  type JangkarSkala,
  type KelompokPenilaiTetap,
  type PenilaiTetap360Row,
  type Terbuka360Row,
} from "@/lib/360/types";

const LABEL_TETAP: Record<KelompokPenilaiTetap, string> = {
  hcm: LABEL_KELOMPOK.hcm,
  sekum: LABEL_KELOMPOK.sekum,
  advisor: LABEL_KELOMPOK.advisor,
};

// ----------------------------------------------------------------------------
// TAB 2: SKALA & JANGKAR PERILAKU
// ----------------------------------------------------------------------------

export function TabSkalaJangkar({ instrumen }: { instrumen: InstrumenLengkap }) {
  const router = useRouter();
  const [sedangSimpan, startTransition] = useTransition();
  const [nama, setNama] = useState(instrumen.nama);
  const [deskripsi, setDeskripsi] = useState(instrumen.deskripsi ?? "");
  const [skalaMin, setSkalaMin] = useState(instrumen.skala_min);
  const [skalaMax, setSkalaMax] = useState(instrumen.skala_max);
  const [jangkar, setJangkar] = useState<JangkarSkala[]>(
    instrumen.jangkar_json ?? []
  );

  const sesuaikanRentang = (minBaru: number, maxBaru: number) => {
    const min = Math.max(1, Math.min(9, minBaru));
    const max = Math.max(min + 1, Math.min(10, maxBaru));
    setSkalaMin(min);
    setSkalaMax(max);
    setJangkar((prev) => {
      const peta = new Map(prev.map((j) => [j.nilai, j]));
      const hasil: JangkarSkala[] = [];
      for (let v = min; v <= max; v++) {
        hasil.push(
          peta.get(v) ?? { nilai: v, label: `Skala ${v}`, deskripsi: "" }
        );
      }
      return hasil;
    });
  };

  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await perbaruiMetaDanSkalaInstrumen360({
        id: instrumen.id,
        nama,
        deskripsi,
        skala_min: skalaMin,
        skala_max: skalaMax,
        jangkar_json: jangkar,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Skala & jangkar tersimpan.");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Identitas, Skala & Jangkar Perilaku</CardTitle>
        <CardDescription>
          Label dan deskripsi tiap angka akan ditampilkan langsung pada kartu
          pilihan skala di portal responden.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSimpan} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inst-nama">Nama Template Instrumen</Label>
              <Input
                id="inst-nama"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="skala-min">Skala Min</Label>
                <Input
                  id="skala-min"
                  type="number"
                  min={1}
                  max={9}
                  value={skalaMin}
                  onChange={(e) =>
                    sesuaikanRentang(Number(e.target.value), skalaMax)
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="skala-max">Skala Maks</Label>
                <Input
                  id="skala-max"
                  type="number"
                  min={2}
                  max={10}
                  value={skalaMax}
                  onChange={(e) =>
                    sesuaikanRentang(skalaMin, Number(e.target.value))
                  }
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-desc">Deskripsi Singkat</Label>
            <Textarea
              id="inst-desc"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
            />
          </div>

          <div className="space-y-2.5">
            <Label>Definisi Jangkar per Angka ({skalaMin}–{skalaMax})</Label>
            <div className="space-y-2">
              {jangkar.map((item, idx) => (
                <div
                  key={item.nilai}
                  className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12 sm:items-start"
                >
                  <div className="flex items-center sm:col-span-1 sm:pt-1.5">
                    <Badge variant="default" className="font-mono text-sm">
                      {item.nilai}
                    </Badge>
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      value={item.label}
                      placeholder="Label angka"
                      onChange={(e) => {
                        const val = e.target.value;
                        setJangkar((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, label: val } : x
                          )
                        );
                      }}
                      required
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <Input
                      value={item.deskripsi}
                      placeholder="Deskripsi perilaku yang terlihat pada angka ini..."
                      onChange={(e) => {
                        const val = e.target.value;
                        setJangkar((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, deskripsi: val } : x
                          )
                        );
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={sedangSimpan}>
              <Save className="mr-1.5 size-4" />
              Simpan Perubahan Skala
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// ----------------------------------------------------------------------------
// TAB 3: PERTANYAAN URAIAN (ESAI)
// ----------------------------------------------------------------------------

export function TabPertanyaanEsai({
  instrumen,
}: {
  instrumen: InstrumenLengkap;
}) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [dialog, setDialog] = useState<{ buka: boolean; edit?: Terbuka360Row }>(
    { buka: false }
  );
  const [kode, setKode] = useState("");
  const [judul, setJudul] = useState("");
  const [placeholder, setPlaceholder] = useState("");
  const [wajib, setWajib] = useState(false);
  const [hapusId, setHapusId] = useState<string | null>(null);

  const bukaTambah = () => {
    setKode(`T${instrumen.terbuka.length + 1}`);
    setJudul("");
    setPlaceholder("");
    setWajib(true);
    setDialog({ buka: true });
  };

  const bukaEdit = (t: Terbuka360Row) => {
    setKode(t.kode);
    setJudul(t.judul);
    setPlaceholder(t.placeholder);
    setWajib(t.wajib);
    setDialog({ buka: true, edit: t });
  };

  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await simpanTerbuka360({
        id: dialog.edit?.id,
        instrumen_id: instrumen.id,
        kode,
        judul,
        placeholder,
        wajib,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Pertanyaan esai disimpan.");
      setDialog({ buka: false });
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Pertanyaan Uraian (Esai)</CardTitle>
          <CardDescription>
            Ditampilkan setelah seluruh butir skala selesai. Jawaban esai hanya
            tampil pada Laporan HC (anonim) dan tidak disertakan di Versi
            Peserta.
          </CardDescription>
        </div>
        <Button type="button" size="sm" onClick={bukaTambah}>
          <Plus className="mr-1.5 size-4" />
          Tambah Esai
        </Button>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {instrumen.terbuka.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            Belum ada pertanyaan esai.
          </p>
        ) : (
          instrumen.terbuka.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between gap-3 rounded-lg border p-3.5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">
                    {t.kode}
                  </Badge>
                  <span className="font-medium text-sm">{t.judul}</span>
                  <Badge variant={t.wajib ? "default" : "secondary"}>
                    {t.wajib ? "Wajib" : "Opsional"}
                  </Badge>
                </div>
                {t.placeholder && (
                  <p className="text-xs text-muted-foreground">
                    Placeholder: {t.placeholder}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => bukaEdit(t)}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setHapusId(t.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}

        <Dialog
          open={dialog.buka}
          onOpenChange={(b) => setDialog({ buka: b })}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {dialog.edit ? "Ubah Pertanyaan Esai" : "Tambah Pertanyaan Esai"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSimpan} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="esai-kode">Kode</Label>
                  <Input
                    id="esai-kode"
                    value={kode}
                    onChange={(e) => setKode(e.target.value)}
                    required
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label htmlFor="esai-judul">Judul Pertanyaan</Label>
                  <Input
                    id="esai-judul"
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="esai-ph">Teks Panduan (Placeholder)</Label>
                <Textarea
                  id="esai-ph"
                  rows={3}
                  value={placeholder}
                  onChange={(e) => setPlaceholder(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-2.5">
                <Label htmlFor="esai-wajib">Wajib Diisi Responden</Label>
                <Switch
                  id="esai-wajib"
                  checked={wajib}
                  onCheckedChange={setWajib}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialog({ buka: false })}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={sedangProses}>
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={Boolean(hapusId)}
          onOpenChange={(b) => !b && setHapusId(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus Pertanyaan Esai?</AlertDialogTitle>
              <AlertDialogDescription>
                Pertanyaan akan dihapus dari template ini (tidak mengubah siklus
                yang sudah berjalan).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (!hapusId) return;
                  startTransition(async () => {
                    const res = await hapusTerbuka360(hapusId);
                    if (!res.berhasil) toast.error(res.galat);
                    else toast.success(res.pesan);
                    setHapusId(null);
                    router.refresh();
                  });
                }}
              >
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

// ----------------------------------------------------------------------------
// TAB 4: MASTER PENILAI TETAP
// ----------------------------------------------------------------------------

export function TabPenilaiTetap({
  penilaiTetap,
}: {
  penilaiTetap: PenilaiTetap360Row[];
}) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [dialog, setDialog] = useState<{
    buka: boolean;
    edit?: PenilaiTetap360Row;
  }>({ buka: false });
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [jabatan, setJabatan] = useState("");
  const [kelompok, setKelompok] = useState<KelompokPenilaiTetap>("hcm");
  const [hapusId, setHapusId] = useState<string | null>(null);

  const bukaTambah = () => {
    setNama("");
    setEmail("");
    setJabatan("");
    setKelompok("hcm");
    setDialog({ buka: true });
  };

  const bukaEdit = (p: PenilaiTetap360Row) => {
    setNama(p.nama);
    setEmail(p.email);
    setJabatan(p.jabatan ?? "");
    setKelompok(p.kelompok_default);
    setDialog({ buka: true, edit: p });
  };

  const handleSimpan = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await simpanPenilaiTetap360({
        id: dialog.edit?.id,
        nama,
        email,
        jabatan,
        kelompok_default: kelompok,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Penilai tetap disimpan.");
      setDialog({ buka: false });
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Master Penilai Tetap</CardTitle>
          <CardDescription>
            Daftar HCM, Sekretaris Umum, atau Advisor lintas siklus yang dapat
            dipetakan otomatis ke seluruh peserta dalam 1 klik pada Wizard
            Siklus.
          </CardDescription>
        </div>
        <Button type="button" size="sm" onClick={bukaTambah}>
          <Plus className="mr-1.5 size-4" />
          Tambah Penilai Tetap
        </Button>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {penilaiTetap.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            Belum ada penilai tetap terdaftar. Tambahkan HCM atau Sekretaris
            Umum di sini.
          </p>
        ) : (
          penilaiTetap.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{p.nama}</span>
                  <Badge variant="secondary">
                    {LABEL_TETAP[p.kelompok_default]}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {p.email}
                  {p.jabatan ? ` • ${p.jabatan}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => bukaEdit(p)}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setHapusId(p.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}

        <Dialog open={dialog.buka} onOpenChange={(b) => setDialog({ buka: b })}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {dialog.edit ? "Ubah Penilai Tetap" : "Tambah Penilai Tetap"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSimpan} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="pt-nama">Nama Lengkap</Label>
                <Input
                  id="pt-nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pt-email">Email</Label>
                <Input
                  id="pt-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pt-jabatan">Jabatan (Opsional)</Label>
                <Input
                  id="pt-jabatan"
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  placeholder="Contoh: Human Capital Manager"
                />
              </div>
              <div className="space-y-1">
                <Label>Kedudukan Default</Label>
                <Select
                  value={kelompok}
                  onValueChange={(v) =>
                    v && setKelompok(v as KelompokPenilaiTetap)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(val: string | null) =>
                        val
                          ? (LABEL_TETAP[val as KelompokPenilaiTetap] ?? val)
                          : "Pilih Kedudukan"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hcm">{LABEL_TETAP.hcm}</SelectItem>
                    <SelectItem value="sekum">{LABEL_TETAP.sekum}</SelectItem>
                    <SelectItem value="advisor">{LABEL_TETAP.advisor}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialog({ buka: false })}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={sedangProses}>
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={Boolean(hapusId)}
          onOpenChange={(b) => !b && setHapusId(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus Penilai Tetap?</AlertDialogTitle>
              <AlertDialogDescription>
                Penilai akan dihapus dari master penilai tetap.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (!hapusId) return;
                  startTransition(async () => {
                    const res = await hapusPenilaiTetap360(hapusId);
                    if (!res.berhasil) toast.error(res.galat);
                    else toast.success(res.pesan);
                    setHapusId(null);
                    router.refresh();
                  });
                }}
              >
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
