"use client";

/**
 * Daftar sesi satu-satu milik pengguna yang sedang masuk.
 *
 * Hanya pembuat sesi yang dapat melihat daftarnya. Data sesi lain tidak
 * pernah dimuat ke klien.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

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

import {
  createOneOnOneSession,
  deleteOneOnOneSession,
} from "@/lib/actions/sesi-satu-satu";
import {
  LABEL_STATUS_SESI,
  faseDariLangkah,
  type SesiDaftarItem,
} from "@/lib/sesi-satu-satu";

interface SessionListProps {
  sesiAwal: SesiDaftarItem[];
  total: number;
  filterAwal: { status?: string; pencarian?: string };
}

export function SessionList({ sesiAwal, total, filterAwal }: SessionListProps) {
  const router = useRouter();

  const [sesi, setSesi] = useState(sesiAwal);
  const [status, setStatus] = useState<string>(filterAwal.status ?? "semua");
  const [pencarian, setPencarian] = useState(filterAwal.pencarian ?? "");
  const [sesiTerhapus, setSesiTerhapus] = useState<SesiDaftarItem | null>(null);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    setSesi(sesiAwal);
  }, [sesiAwal]);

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
    setSesiTerhapus(null);
    muatUlang();
  }

  const daftar = sesi.filter((item) => {
    if (status !== "semua" && item.status !== status) return false;
    if (pencarian && !item.kode.toLowerCase().includes(pencarian.toLowerCase()))
      return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-status">
            Status
          </label>
          <Select value={status} onValueChange={(v) => setStatus(v ?? "semua")}>
            <SelectTrigger id="filter-status" className="w-40">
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
          <label className="text-sm font-medium" htmlFor="filter-pencarian">
            Cari kode sesi
          </label>
          <Input
            id="filter-pencarian"
            value={pencarian}
            placeholder="S-001"
            className="w-48"
            onChange={(e) => setPencarian(e.target.value)}
          />
        </div>

        <Button onClick={buatSesi} disabled={sibuk}>
          <Plus className="size-4" />
          Sesi baru
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar sesi</CardTitle>
          <CardDescription>
            {total} sesi tercatat. Sesi yang masih draf dapat dilanjutkan kapan
            saja.
          </CardDescription>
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
                  <TableHead>Kode</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Identitas</TableHead>
                  <TableHead>Fase</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Isu</TableHead>
                  <TableHead className="w-[120px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {daftar.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/sesi-satu-satu/${item.id}/isi`}
                        className="underline-offset-4 hover:underline"
                      >
                        {item.kode}
                      </Link>
                    </TableCell>
                    <TableCell>{item.tanggal}</TableCell>
                    <TableCell>
                      {item.nama_penutur ?? "Anonim"}
                    </TableCell>
                    <TableCell>{faseDariLangkah(item.langkah_terakhir)}</TableCell>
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
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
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
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={sesiTerhapus !== null}
        onOpenChange={(open) => !open && setSesiTerhapus(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus sesi?</DialogTitle>
            <DialogDescription>
              Sesi {sesiTerhapus?.kode} akan dihapus. Nama penutur yang tersimpan
              ikut terhapus permanen dan tidak dapat dikembalikan.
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
    </div>
  );
}
