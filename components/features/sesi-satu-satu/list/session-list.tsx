"use client";

/**
 * Daftar sesi satu-satu (akses bersama untuk Super Admin & HCM).
 *
 * Mendukung filter status, filter kelompok unit / unit kerja, sortir lewat
 * dropdown, kode sesi deskriptif berbasis eNPS, serta klik baris untuk
 * membuka detail sesi di dalam dialog.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, Plus, Trash2, X } from "lucide-react";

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { DialogDetailSesi } from "./dialog-detail-sesi";
import {
  createOneOnOneSession,
  deleteManyOneOnOneSessions,
  deleteOneOnOneSession,
} from "@/lib/actions/sesi-satu-satu";
import {
  LABEL_KATEGORI_ENPS,
  LABEL_STATUS_SESI,
  faseDariLangkah,
  kategoriEnps,
  type KategoriEnps,
  type SesiDaftarItem,
  type UnitKerjaRow,
} from "@/lib/sesi-satu-satu";

interface SessionListProps {
  sesiAwal: SesiDaftarItem[];
  total: number;
  filterAwal: { status?: string; pencarian?: string };
  unitKerjaAwal: UnitKerjaRow[];
}

type OpsiSortir =
  | "terbaru"
  | "kelompok_asc"
  | "unit_asc"
  | "enps_desc"
  | "enps_asc";

const LABEL_SORTIR: Record<OpsiSortir, string> = {
  terbaru: "Terbaru",
  kelompok_asc: "Kelompok unit (A–Z)",
  unit_asc: "Unit kerja (A–Z)",
  enps_desc: "Skor eNPS tertinggi",
  enps_asc: "Skor eNPS terendah",
};

const GAYA_BADGE_ENPS: Record<KategoriEnps, string> = {
  promotor: "bg-emerald-100 text-emerald-800 border-emerald-200",
  pasif: "bg-amber-100 text-amber-800 border-amber-200",
  detraktor: "bg-rose-100 text-rose-800 border-rose-200",
};

export function SessionList({
  sesiAwal,
  total,
  filterAwal,
  unitKerjaAwal,
}: SessionListProps) {
  const router = useRouter();

  const [status, setStatus] = useState<string>(filterAwal.status ?? "semua");
  const [kelompok, setKelompok] = useState<string>("semua");
  const [unitId, setUnitId] = useState<string>("semua");
  const [sortir, setSortir] = useState<OpsiSortir>("terbaru");
  const [pencarian, setPencarian] = useState(filterAwal.pencarian ?? "");
  const [sesiDetailId, setSesiDetailId] = useState<number | null>(null);
  const [sesiTerhapus, setSesiTerhapus] = useState<SesiDaftarItem | null>(null);
  const [terpilihIds, setTerpilihIds] = useState<number[]>([]);
  const [konfirmasiHapusBanyak, setKonfirmasiHapusBanyak] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const daftarKelompok = useMemo(() => {
    const unik = Array.from(new Set(unitKerjaAwal.map((u) => u.kelompok)));
    return [
      { value: "semua", label: "Semua kelompok" },
      ...unik.map((k) => ({ value: k, label: k })),
    ];
  }, [unitKerjaAwal]);

  const daftarUnitTersaring = useMemo(() => {
    const unit =
      kelompok === "semua"
        ? unitKerjaAwal
        : unitKerjaAwal.filter((u) => u.kelompok === kelompok);
    return [
      { value: "semua", label: "Semua unit" },
      ...unit.map((u) => ({ value: String(u.id), label: u.nama })),
    ];
  }, [unitKerjaAwal, kelompok]);

  const itemStatus = {
    semua: "Semua",
    draf: "Draf",
    selesai: "Selesai",
  };

  async function muatUlang() {
    router.refresh();
  }

  async function buatSesi() {
    setSibuk(true);
    const hasil = await createOneOnOneSession();
    setSibuk(false);

    if (!hasil.berhasil || !hasil.data) {
      toast.error(hasil.berhasil ? "Sesi gagal dibuat" : hasil.galat);
      return;
    }

    router.push(`/sesi-satu-satu/${hasil.data.id}/isi`);
  }

  async function hapusSesi() {
    if (!sesiTerhapus) return;

    setSibuk(true);
    const hasil = await deleteOneOnOneSession(sesiTerhapus.id);
    setSibuk(false);

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return;
    }

    toast.success("Sesi dihapus");
    setTerpilihIds((prev) => prev.filter((id) => id !== sesiTerhapus.id));
    setSesiTerhapus(null);
    muatUlang();
  }

  async function hapusBanyakSesi() {
    const ids = sesiTerpilih.map((s) => s.id);
    if (ids.length === 0) return;

    setSibuk(true);
    const hasil = await deleteManyOneOnOneSessions(ids);
    setSibuk(false);

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return;
    }

    toast.success(hasil.pesan ?? `${ids.length} sesi dihapus`);
    setTerpilihIds([]);
    setKonfirmasiHapusBanyak(false);
    muatUlang();
  }

  const daftar = useMemo(() => {
    const cari = pencarian.trim().toLowerCase();
    const tersaring = sesiAwal.filter((item) => {
      if (status !== "semua" && item.status !== status) return false;
      if (kelompok !== "semua" && item.unit_kelompok !== kelompok) return false;
      if (unitId !== "semua" && String(item.unit_id ?? "") !== unitId)
        return false;
      if (cari) {
        const kategori = kategoriEnps(item.skor_e5);
        const labelKategori = kategori
          ? LABEL_KATEGORI_ENPS[kategori].toLowerCase()
          : "";
        const cocok =
          item.kode.toLowerCase().includes(cari) ||
          (item.unit_nama ?? "").toLowerCase().includes(cari) ||
          (item.unit_kelompok ?? "").toLowerCase().includes(cari) ||
          labelKategori.includes(cari);
        if (!cocok) return false;
      }
      return true;
    });

    return [...tersaring].sort((a, b) => {
      if (sortir === "kelompok_asc") {
        const ka = a.unit_kelompok ?? "zzz";
        const kb = b.unit_kelompok ?? "zzz";
        const cmpK = ka.localeCompare(kb, "id");
        if (cmpK !== 0) return cmpK;
        const ua = a.unit_nama ?? "zzz";
        const ub = b.unit_nama ?? "zzz";
        const cmpU = ua.localeCompare(ub, "id");
        if (cmpU !== 0) return cmpU;
        return b.id - a.id;
      }
      if (sortir === "unit_asc") {
        const ua = a.unit_nama ?? "zzz";
        const ub = b.unit_nama ?? "zzz";
        const cmpU = ua.localeCompare(ub, "id");
        return cmpU !== 0 ? cmpU : b.id - a.id;
      }
      if (sortir === "enps_desc") {
        const ea = a.skor_e5 ?? -1;
        const eb = b.skor_e5 ?? -1;
        return eb !== ea ? eb - ea : b.id - a.id;
      }
      if (sortir === "enps_asc") {
        const ea = a.skor_e5 ?? 99;
        const eb = b.skor_e5 ?? 99;
        return ea !== eb ? ea - eb : b.id - a.id;
      }
      return b.id - a.id;
    });
  }, [sesiAwal, status, kelompok, unitId, pencarian, sortir]);

  const terpilihSet = new Set(terpilihIds);
  const sesiTerpilih = daftar.filter((item) => terpilihSet.has(item.id));
  const semuaTerpilih = daftar.length > 0 && sesiTerpilih.length === daftar.length;
  const sebagianTerpilih =
    sesiTerpilih.length > 0 && sesiTerpilih.length < daftar.length;

  function toggleSemua(centang: boolean) {
    if (centang) {
      setTerpilihIds(daftar.map((item) => item.id));
    } else {
      const idDaftar = new Set(daftar.map((item) => item.id));
      setTerpilihIds((prev) => prev.filter((id) => !idDaftar.has(id)));
    }
  }

  function toggleSatu(id: number, centang: boolean) {
    setTerpilihIds((prev) =>
      centang
        ? prev.includes(id)
          ? prev
          : [...prev, id]
        : prev.filter((item) => item !== id)
    );
  }

  const maksKodeTampil = 8;
  const kodeTampil = sesiTerpilih.slice(0, maksKodeTampil).map((s) => s.kode);
  const sisaKode = sesiTerpilih.length - kodeTampil.length;
  const ringkasanKodeHapus =
    sisaKode > 0
      ? `${kodeTampil.join(", ")}, dan ${sisaKode} sesi lainnya`
      : kodeTampil.join(", ");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-status">
            Status
          </label>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v ?? "semua")}
            items={itemStatus}
          >
            <SelectTrigger id="filter-status" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua</SelectItem>
              <SelectItem value="draf">Draf</SelectItem>
              <SelectItem value="selesai">Selesai</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-kelompok">
            Kelompok unit
          </label>
          <Select
            value={kelompok}
            onValueChange={(v) => {
              const nilai = v ?? "semua";
              setKelompok(nilai);
              setUnitId("semua");
            }}
            items={Object.fromEntries(
              daftarKelompok.map((k) => [k.value, k.label])
            )}
          >
            <SelectTrigger id="filter-kelompok" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {daftarKelompok.map((k) => (
                <SelectItem key={k.value} value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-unit">
            Unit kerja
          </label>
          <Select
            value={unitId}
            onValueChange={(v) => setUnitId(v ?? "semua")}
            items={Object.fromEntries(
              daftarUnitTersaring.map((u) => [u.value, u.label])
            )}
          >
            <SelectTrigger id="filter-unit" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {daftarUnitTersaring.map((u) => (
                <SelectItem key={u.value} value={u.value}>
                  {u.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="sortir-sesi">
            Urutkan
          </label>
          <Select
            value={sortir}
            onValueChange={(v) => setSortir((v as OpsiSortir) ?? "terbaru")}
            items={LABEL_SORTIR}
          >
            <SelectTrigger id="sortir-sesi" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(LABEL_SORTIR) as OpsiSortir[]).map((kunci) => (
                <SelectItem key={kunci} value={kunci}>
                  {LABEL_SORTIR[kunci]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-pencarian">
            Cari sesi / unit / eNPS
          </label>
          <Input
            id="filter-pencarian"
            value={pencarian}
            placeholder="S-001, Promotor, Digitaliz"
            className="w-52"
            onChange={(e) => setPencarian(e.target.value)}
          />
        </div>

        <Button onClick={buatSesi} disabled={sibuk}>
          <Plus className="size-4" />
          Sesi baru
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Daftar sesi</CardTitle>
            <CardDescription>
              {total} sesi tercatat. Klik baris sesi untuk melihat detail lengkap
              di dialog.
            </CardDescription>
          </div>

          {sesiTerpilih.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5">
              <span className="text-sm font-medium">
                {sesiTerpilih.length} sesi dipilih
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setTerpilihIds([])}
                disabled={sibuk}
              >
                <X className="size-3.5" />
                Batal pilih
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setKonfirmasiHapusBanyak(true)}
                disabled={sibuk}
              >
                <Trash2 className="size-3.5" />
                Hapus terpilih ({sesiTerpilih.length})
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {daftar.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada sesi yang cocok dengan filter.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="Pilih semua sesi yang ditampilkan"
                      checked={semuaTerpilih}
                      indeterminate={sebagianTerpilih}
                      onCheckedChange={(v) => toggleSemua(Boolean(v))}
                    />
                  </TableHead>
                  <TableHead>Kode & eNPS</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Unit & Kelompok</TableHead>
                  <TableHead>Identitas</TableHead>
                  <TableHead>Fase</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Isu</TableHead>
                  <TableHead className="w-[140px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {daftar.map((item) => {
                  const kategori = kategoriEnps(item.skor_e5);
                  const dipilih = terpilihSet.has(item.id);
                  return (
                    <TableRow
                      key={item.id}
                      data-state={dipilih ? "selected" : undefined}
                      onClick={() => setSesiDetailId(item.id)}
                      className="cursor-pointer"
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          aria-label={`Pilih sesi ${item.kode}`}
                          checked={dipilih}
                          onCheckedChange={(v) =>
                            toggleSatu(item.id, Boolean(v))
                          }
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{item.kode}</span>
                          {kategori && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${GAYA_BADGE_ENPS[kategori]}`}
                            >
                              {LABEL_KATEGORI_ENPS[kategori]} ({item.skor_e5})
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{item.tanggal}</TableCell>
                      <TableCell>
                        <div className="leading-snug">
                          <p className="font-medium">
                            {item.unit_nama ?? "-"}
                          </p>
                          {item.unit_kelompok && (
                            <p className="text-xs text-muted-foreground">
                              {item.unit_kelompok}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.nama_penutur ?? "Anonim"}
                      </TableCell>
                      <TableCell>
                        {faseDariLangkah(item.langkah_terakhir)}
                      </TableCell>
                      <TableCell>
                        {LABEL_STATUS_SESI[item.status] ?? item.status}
                      </TableCell>
                      <TableCell>
                        {item.jumlah_isu > 0 ? (
                          <span
                            className={
                              item.jumlah_isu_u1 > 0
                                ? "font-medium text-destructive"
                                : ""
                            }
                          >
                            {item.jumlah_isu}
                            {item.jumlah_isu_u1 > 0
                              ? ` (${item.jumlah_isu_u1} U1)`
                              : ""}
                          </span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Detail sesi ${item.kode}`}
                            onClick={() => setSesiDetailId(item.id)}
                          >
                            <Eye className="size-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            nativeButton={false}
                            render={
                              <Link href={`/sesi-satu-satu/${item.id}/isi`} />
                            }
                          >
                            Buka
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Hapus sesi ${item.kode}`}
                            onClick={() => setSesiTerhapus(item)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <DialogDetailSesi
        sesiId={sesiDetailId}
        onTutup={() => setSesiDetailId(null)}
      />

      <Dialog
        open={sesiTerhapus !== null}
        onOpenChange={(open) => !open && setSesiTerhapus(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus sesi?</DialogTitle>
            <DialogDescription>
              Sesi {sesiTerhapus?.kode} akan dihapus. Nama penutur yang
              tersimpan ikut terhapus permanen dan tidak dapat dikembalikan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSesiTerhapus(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={hapusSesi} disabled={sibuk}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={konfirmasiHapusBanyak}
        onOpenChange={(open) => !open && setKonfirmasiHapusBanyak(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus {sesiTerpilih.length} sesi?</DialogTitle>
            <DialogDescription>
              Sesi berikut akan dihapus: {ringkasanKodeHapus}. Nama penutur yang
              tersimpan ikut terhapus permanen dan tidak dapat dikembalikan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setKonfirmasiHapusBanyak(false)}
              disabled={sibuk}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={hapusBanyakSesi}
              disabled={sibuk}
            >
              {sibuk ? "Menghapus..." : `Hapus ${sesiTerpilih.length} sesi`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
