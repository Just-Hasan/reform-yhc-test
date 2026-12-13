"use client";

/**
 * Tab 1 Instrumen 360°: Editor Dimensi, Butir Pertanyaan, dan Matriks Relevansi 6 Kelompok.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  hapusButir360,
  hapusDimensi360,
  perbaruiKelompokButir360,
  simpanButir360,
  simpanDimensi360,
  ubahUrutanDimensi360,
} from "@/lib/actions/kinerja-360-instrumen";
import {
  KELOMPOK_PENILAI,
  LABEL_KELOMPOK_SINGKAT,
  type Butir360Row,
  type Dimensi360Row,
  type InstrumenLengkap,
  type KelompokPenilai,
} from "@/lib/360/types";

interface TabDimensiButirProps {
  instrumen: InstrumenLengkap;
}

export function TabDimensiButir({ instrumen }: TabDimensiButirProps) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [terbukaIds, setTerbukaIds] = useState<Set<string>>(
    () => new Set(instrumen.dimensi.slice(0, 2).map((d) => d.id))
  );

  // Dialog Dimensi
  const [dialogDimensi, setDialogDimensi] = useState<{
    buka: boolean;
    edit?: Dimensi360Row;
  }>({ buka: false });
  const [dimKode, setDimKode] = useState("");
  const [dimNama, setDimNama] = useState("");
  const [dimProlog, setDimProlog] = useState("");
  const [dimAktif, setDimAktif] = useState(true);

  // Dialog Butir
  const [dialogButir, setDialogButir] = useState<{
    buka: boolean;
    dimensiId: string;
    dimensiKode: string;
    edit?: Butir360Row;
  }>({ buka: false, dimensiId: "", dimensiKode: "" });
  const [btrKode, setBtrKode] = useState("");
  const [btrTeks, setBtrTeks] = useState("");
  const [btrKelompok, setBtrKelompok] = useState<KelompokPenilai[]>([
    ...KELOMPOK_PENILAI,
  ]);
  const [btrAktif, setBtrAktif] = useState(true);

  // Konfirmasi hapus
  const [hapusTarget, setHapusTarget] = useState<{
    jenis: "dimensi" | "butir";
    id: string;
    label: string;
  } | null>(null);

  // Hitung beban butir aktif per kelompok
  const bebanPerKelompok: Record<KelompokPenilai, number> = {
    advisor: 0,
    bawahan: 0,
    peer: 0,
    hcm: 0,
    sekum: 0,
    diri: 0,
  };
  for (const d of instrumen.dimensi) {
    if (!d.aktif) continue;
    for (const b of d.butir) {
      if (!b.aktif) continue;
      for (const k of b.kelompok_sasaran) {
        if (k in bebanPerKelompok) bebanPerKelompok[k] += 1;
      }
    }
  }

  const toggleExpand = (id: string) => {
    setTerbukaIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bukaTambahDimensi = () => {
    const nomorBaru = instrumen.dimensi.length + 1;
    setDimKode(`D${nomorBaru}`);
    setDimNama("");
    setDimProlog("");
    setDimAktif(true);
    setDialogDimensi({ buka: true });
  };

  const bukaEditDimensi = (d: Dimensi360Row) => {
    setDimKode(d.kode);
    setDimNama(d.nama);
    setDimProlog(d.prolog ?? "");
    setDimAktif(d.aktif);
    setDialogDimensi({ buka: true, edit: d });
  };

  const handleSimpanDimensi = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await simpanDimensi360({
        id: dialogDimensi.edit?.id,
        instrumen_id: instrumen.id,
        kode: dimKode,
        nama: dimNama,
        prolog: dimProlog,
        aktif: dimAktif,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Dimensi disimpan.");
      setDialogDimensi({ buka: false });
      router.refresh();
    });
  };

  const bukaTambahButir = (d: Dimensi360Row & { butir: Butir360Row[] }) => {
    setBtrKode(`${d.kode}.${d.butir.length + 1}`);
    setBtrTeks("");
    setBtrKelompok([...KELOMPOK_PENILAI]);
    setBtrAktif(true);
    setDialogButir({ buka: true, dimensiId: d.id, dimensiKode: d.kode });
  };

  const bukaEditButir = (d: Dimensi360Row, b: Butir360Row) => {
    setBtrKode(b.kode);
    setBtrTeks(b.teks);
    setBtrKelompok([...b.kelompok_sasaran]);
    setBtrAktif(b.aktif);
    setDialogButir({
      buka: true,
      dimensiId: d.id,
      dimensiKode: d.kode,
      edit: b,
    });
  };

  const handleSimpanButir = (e: React.FormEvent) => {
    e.preventDefault();
    if (btrKelompok.length === 0) {
      toast.error("Pilih minimal 1 kelompok penilai.");
      return;
    }
    startTransition(async () => {
      const res = await simpanButir360({
        id: dialogButir.edit?.id,
        instrumen_id: instrumen.id,
        dimensi_id: dialogButir.dimensiId,
        kode: btrKode,
        teks: btrTeks,
        kelompok_sasaran: btrKelompok,
        aktif: btrAktif,
      });
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan ?? "Butir disimpan.");
      setDialogButir({ buka: false, dimensiId: "", dimensiKode: "" });
      router.refresh();
    });
  };

  const handleToggleKelompokInline = (
    b: Butir360Row,
    kelompok: KelompokPenilai
  ) => {
    const ada = b.kelompok_sasaran.includes(kelompok);
    const baru = ada
      ? b.kelompok_sasaran.filter((k) => k !== kelompok)
      : [...b.kelompok_sasaran, kelompok];

    if (baru.length === 0) {
      toast.error("Minimal 1 kelompok penilai harus tetap dipilih.");
      return;
    }

    startTransition(async () => {
      const res = await perbaruiKelompokButir360(b.id, baru);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      router.refresh();
    });
  };

  const handleUrutanDimensi = (dimId: string, arah: "naik" | "turun") => {
    startTransition(async () => {
      const res = await ubahUrutanDimensi360(instrumen.id, dimId, arah);
      if (!res.berhasil) toast.error(res.galat);
      router.refresh();
    });
  };

  const handleKonfirmasiHapus = () => {
    if (!hapusTarget) return;
    startTransition(async () => {
      const res =
        hapusTarget.jenis === "dimensi"
          ? await hapusDimensi360(hapusTarget.id)
          : await hapusButir360(hapusTarget.id);
      if (!res.berhasil) {
        toast.error(res.galat);
      } else {
        toast.success(res.pesan ?? "Berhasil dihapus.");
      }
      setHapusTarget(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {/* Header beban butir per kelompok */}
      <Card size="sm">
        <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Beban Butir Aktif per Kelompok Penilai
            </p>
            <div className="flex flex-wrap gap-1.5">
              {KELOMPOK_PENILAI.map((k) => (
                <Badge key={k} variant="secondary" className="tabular-nums">
                  {LABEL_KELOMPOK_SINGKAT[k]}: {bebanPerKelompok[k]} butir
                </Badge>
              ))}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={bukaTambahDimensi}
            disabled={sedangProses}
          >
            <Plus className="mr-1.5 size-4" />
            Tambah Dimensi
          </Button>
        </CardContent>
      </Card>

      {/* Daftar Dimensi */}
      {instrumen.dimensi.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Belum ada dimensi pada instrumen ini. Klik &ldquo;Tambah
            Dimensi&rdquo; untuk memulai.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {instrumen.dimensi.map((dim, idx) => {
            const terbuka = terbukaIds.has(dim.id);
            return (
              <Card key={dim.id} className={!dim.aktif ? "opacity-60" : undefined}>
                <CardHeader className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpand(dim.id)}
                      className="flex items-center gap-2 text-left hover:text-primary"
                    >
                      {terbuka ? (
                        <ChevronDown className="size-4 shrink-0" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0" />
                      )}
                      <Badge variant="outline" className="font-mono">
                        {dim.kode}
                      </Badge>
                      <CardTitle className="text-sm sm:text-base">
                        {dim.nama}
                      </CardTitle>
                      <Badge variant="secondary" className="text-[11px]">
                        {dim.butir.length} butir
                      </Badge>
                      {!dim.aktif && (
                        <Badge variant="destructive" className="text-[10px]">
                          Nonaktif
                        </Badge>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={idx === 0 || sedangProses}
                        onClick={() => handleUrutanDimensi(dim.id, "naik")}
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={
                          idx === instrumen.dimensi.length - 1 || sedangProses
                        }
                        onClick={() => handleUrutanDimensi(dim.id, "turun")}
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => bukaEditDimensi(dim)}
                        title="Ubah dimensi"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:text-destructive"
                        onClick={() =>
                          setHapusTarget({
                            jenis: "dimensi",
                            id: dim.id,
                            label: `${dim.kode} — ${dim.nama}`,
                          })
                        }
                        title="Hapus dimensi"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => bukaTambahButir(dim)}
                      >
                        <Plus className="mr-1 size-3" />
                        Butir
                      </Button>
                    </div>
                  </div>
                  {dim.prolog && terbuka && (
                    <p className="mt-1 pl-6 text-xs text-muted-foreground">
                      Prolog: {dim.prolog}
                    </p>
                  )}
                </CardHeader>

                {terbuka && (
                  <CardContent className="pt-0">
                    {dim.butir.length === 0 ? (
                      <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                        Belum ada butir pertanyaan di dimensi ini.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {dim.butir.map((b) => (
                          <div
                            key={b.id}
                            className={`flex flex-col gap-2.5 p-3 lg:flex-row lg:items-center lg:justify-between ${
                              !b.aktif ? "opacity-55" : ""
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-primary">
                                  {b.kode}
                                </span>
                                {!b.aktif && (
                                  <Badge variant="outline" className="text-[10px]">
                                    Nonaktif
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm leading-snug">{b.teks}</p>
                            </div>

                            {/* Matriks Relevansi 6 Kelompok */}
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-muted/40 px-2 py-1">
                                {KELOMPOK_PENILAI.map((k) => {
                                  const aktifK = b.kelompok_sasaran.includes(k);
                                  return (
                                    <label
                                      key={k}
                                      className="flex cursor-pointer items-center gap-1 text-[11px] select-none"
                                    >
                                      <Checkbox
                                        checked={aktifK}
                                        disabled={sedangProses}
                                        onCheckedChange={() =>
                                          handleToggleKelompokInline(b, k)
                                        }
                                      />
                                      <span
                                        className={
                                          aktifK
                                            ? "font-medium text-foreground"
                                            : "text-muted-foreground"
                                        }
                                      >
                                        {LABEL_KELOMPOK_SINGKAT[k]}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => bukaEditButir(dim, b)}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="text-destructive hover:text-destructive"
                                onClick={() =>
                                  setHapusTarget({
                                    jenis: "butir",
                                    id: b.id,
                                    label: `${b.kode}`,
                                  })
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog Tambah/Edit Dimensi */}
      <Dialog
        open={dialogDimensi.buka}
        onOpenChange={(b) => setDialogDimensi({ buka: b })}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialogDimensi.edit ? "Ubah Dimensi" : "Tambah Dimensi Baru"}
            </DialogTitle>
            <DialogDescription>
              Prolog akan muncul di atas butir pertama dimensi saat responden
              mengisi kuesioner.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSimpanDimensi} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dim-kode">Kode</Label>
                <Input
                  id="dim-kode"
                  value={dimKode}
                  onChange={(e) => setDimKode(e.target.value)}
                  required
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label htmlFor="dim-nama">Nama Dimensi</Label>
                <Input
                  id="dim-nama"
                  value={dimNama}
                  onChange={(e) => setDimNama(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="dim-prolog">Prolog Pengantar (Opsional)</Label>
              <Textarea
                id="dim-prolog"
                rows={3}
                value={dimProlog}
                onChange={(e) => setDimProlog(e.target.value)}
                placeholder="Penjelasan singkat perilaku yang diamati pada dimensi ini..."
              />
            </div>
            {dialogDimensi.edit && (
              <div className="flex items-center justify-between rounded-lg border p-2.5">
                <Label htmlFor="dim-aktif">Status Dimensi Aktif</Label>
                <Switch
                  id="dim-aktif"
                  checked={dimAktif}
                  onCheckedChange={setDimAktif}
                />
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogDimensi({ buka: false })}
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangProses}>
                Simpan Dimensi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah/Edit Butir */}
      <Dialog
        open={dialogButir.buka}
        onOpenChange={(b) =>
          setDialogButir((prev) => ({ ...prev, buka: b }))
        }
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {dialogButir.edit
                ? `Ubah Butir ${dialogButir.edit.kode}`
                : `Tambah Butir di ${dialogButir.dimensiKode}`}
            </DialogTitle>
            <DialogDescription>
              Tulis redaksi perilaku yang diawali kata kerja (di layar responden
              akan otomatis diawali nama panggilan peserta).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSimpanButir} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="btr-kode">Kode Butir</Label>
              <Input
                id="btr-kode"
                value={btrKode}
                onChange={(e) => setBtrKode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="btr-teks">Redaksi Perilaku</Label>
              <Textarea
                id="btr-teks"
                rows={3}
                value={btrTeks}
                onChange={(e) => setBtrTeks(e.target.value)}
                placeholder="Contoh: menyampaikan arahan kerja dengan jelas dan terukur"
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Kelompok Penilai Sasaran</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setBtrKelompok([...KELOMPOK_PENILAI])}
                >
                  <CheckCheck className="mr-1 size-3" />
                  Pilih Semua
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-lg border p-3 sm:grid-cols-3">
                {KELOMPOK_PENILAI.map((k) => {
                  const checked = btrKelompok.includes(k);
                  return (
                    <label
                      key={k}
                      className="flex cursor-pointer items-center gap-2 text-xs"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => {
                          if (val) {
                            setBtrKelompok((prev) =>
                              prev.includes(k) ? prev : [...prev, k]
                            );
                          } else {
                            setBtrKelompok((prev) =>
                              prev.filter((x) => x !== k)
                            );
                          }
                        }}
                      />
                      <span>{LABEL_KELOMPOK_SINGKAT[k]}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            {dialogButir.edit && (
              <div className="flex items-center justify-between rounded-lg border p-2.5">
                <Label htmlFor="btr-aktif">Butir Aktif</Label>
                <Switch
                  id="btr-aktif"
                  checked={btrAktif}
                  onCheckedChange={setBtrAktif}
                />
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setDialogButir({ buka: false, dimensiId: "", dimensiKode: "" })
                }
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangProses}>
                Simpan Butir
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Hapus */}
      <AlertDialog
        open={Boolean(hapusTarget)}
        onOpenChange={(b) => !b && setHapusTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Hapus</AlertDialogTitle>
            <AlertDialogDescription>
              Anda yakin ingin menghapus{" "}
              <strong>{hapusTarget?.label}</strong>? Perubahan ini hanya berlaku
              untuk siklus baru dan tidak mempengaruhi siklus yang sudah
              di-deploy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleKonfirmasiHapus}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
