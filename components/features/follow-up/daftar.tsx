"use client";

/**
 * Daftar To-Do List dengan perpindahan tab & filter instan (0ms client-side).
 * Mendukung filter: Visibilitas (Punya Saya / Publik / Semua), Status, Prioritas, PIC, dan Terlewat.
 */

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckSquare,
  Grid,
  List,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  buatCatatan,
  hapusCatatan,
  simpanMetadataTodo,
  ubahVisibilitas,
} from "@/lib/actions/follow-up";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  LABEL_STATUS_TODO,
  pecahNamaPic,
  PRIORITAS_TODO,
  STATUS_TODO,
  type PrioritasTodo,
  type StatusTodo,
  type TodoItemRingkas,
} from "@/lib/schemas/follow-up";
import { FollowUpCard } from "./card";
import { FollowUpTableRow } from "./table-row";

interface DaftarFollowUpProps {
  catatanAwal: TodoItemRingkas[];
  profilId: string;
  hariIniWita: string;
  tampilanAwal?: "grid" | "tabel";
}

export function DaftarFollowUp({
  catatanAwal,
  profilId,
  hariIniWita,
  tampilanAwal = "grid",
}: DaftarFollowUpProps) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [sedangBuat, setSedangBuat] = useState(false);

  const [catatan, setCatatan] = useState<TodoItemRingkas[]>(catatanAwal);
  const [tabVisibilitas, setTabVisibilitas] = useState<
    "punya_saya" | "publik" | "semua"
  >("semua");
  const [filterStatus, setFilterStatus] = useState<string>("semua");
  const [filterPrioritas, setFilterPrioritas] = useState<string>("semua");
  const [filterPic, setFilterPic] = useState<string>("semua");
  const [hanyaTerlewat, setHanyaTerlewat] = useState(false);
  const [pencarian, setPencarian] = useState("");
  const [tampilan, setTampilan] = useState<"grid" | "tabel">(tampilanAwal);

  // Dialog states
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [visibilitasDialogOpen, setVisibilitasDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TodoItemRingkas | null>(null);

  // Daftar PIC unik (dipecah per orang bila multi-PIC) untuk filter
  const daftarPic = useMemo(() => {
    const set = new Set<string>();
    for (const c of catatan) {
      for (const nama of pecahNamaPic(c.pic_nama)) {
        set.add(nama);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [catatan]);

  // Hitung badge jumlah per tab & terlewat (instan)
  const hitungan = useMemo(() => {
    let punyaSaya = 0;
    let publikLain = 0;
    let terlewat = 0;
    for (const c of catatan) {
      if (c.pemilik_id === profilId) punyaSaya += 1;
      else if (c.visibilitas === "publik") publikLain += 1;
      if (apakahTodoTerlewat(c.tenggat, c.status, hariIniWita)) terlewat += 1;
    }
    return { punyaSaya, publikLain, semua: catatan.length, terlewat };
  }, [catatan, profilId, hariIniWita]);

  const hasilFilter = useMemo(() => {
    const q = pencarian.trim().toLowerCase();
    return catatan.filter((item) => {
      if (tabVisibilitas === "punya_saya" && item.pemilik_id !== profilId) {
        return false;
      }
      if (
        tabVisibilitas === "publik" &&
        !(item.visibilitas === "publik" && item.pemilik_id !== profilId)
      ) {
        return false;
      }
      if (filterStatus !== "semua" && item.status !== filterStatus) {
        return false;
      }
      if (filterPrioritas !== "semua" && item.prioritas !== filterPrioritas) {
        return false;
      }
      if (
        filterPic !== "semua" &&
        !pecahNamaPic(item.pic_nama).includes(filterPic)
      ) {
        return false;
      }
      if (
        hanyaTerlewat &&
        !apakahTodoTerlewat(item.tenggat, item.status, hariIniWita)
      ) {
        return false;
      }
      if (q) {
        const cocok =
          (item.judul?.toLowerCase().includes(q) ?? false) ||
          item.ringkasan.toLowerCase().includes(q) ||
          (item.pic_nama?.toLowerCase().includes(q) ?? false) ||
          (item.profil?.nama?.toLowerCase().includes(q) ?? false);
        if (!cocok) return false;
      }
      return true;
    });
  }, [
    catatan,
    tabVisibilitas,
    profilId,
    filterStatus,
    filterPrioritas,
    filterPic,
    hanyaTerlewat,
    hariIniWita,
    pencarian,
  ]);

  const adaFilterAktif =
    filterStatus !== "semua" ||
    filterPrioritas !== "semua" ||
    filterPic !== "semua" ||
    hanyaTerlewat ||
    pencarian.trim().length > 0;

  // Buat To-Do baru secara cepat & langsung arahkan ke editor
  const handleBuatBaru = async () => {
    setSedangBuat(true);
    try {
      const hasil = await buatCatatan();
      if (!hasil.berhasil || !hasil.data?.id) {
        toast.error(!hasil.berhasil ? hasil.galat : "Gagal membuat To-Do.");
        setSedangBuat(false);
        return;
      }
      router.push(`/follow-up/${hasil.data.id}`);
    } catch {
      toast.error("Gagal membuat To-Do baru.");
      setSedangBuat(false);
    }
  };

  const handleUbahStatusCepat = (
    item: TodoItemRingkas,
    statusBaru: StatusTodo
  ) => {
    const lama = item.status;
    setCatatan((prev) =>
      prev.map((c) => (c.id === item.id ? { ...c, status: statusBaru } : c))
    );
    startTransition(async () => {
      const res = await simpanMetadataTodo(item.id, { status: statusBaru });
      if (!res.berhasil) {
        setCatatan((prev) =>
          prev.map((c) => (c.id === item.id ? { ...c, status: lama } : c))
        );
        toast.error(res.galat);
      }
    });
  };

  const handleHapus = () => {
    if (!selectedItem) return;
    const itemId = selectedItem.id;
    startTransition(async () => {
      const hasil = await hapusCatatan(itemId);
      if (hasil.berhasil) {
        toast.success("To-Do berhasil dihapus");
        setCatatan((prev) => prev.filter((item) => item.id !== itemId));
        setHapusDialogOpen(false);
        setSelectedItem(null);
      } else {
        toast.error(hasil.galat);
      }
    });
  };

  const handleUbahVisibilitas = () => {
    if (!selectedItem) return;
    const visibilitasBaru =
      selectedItem.visibilitas === "pribadi" ? "publik" : "pribadi";
    const itemId = selectedItem.id;

    startTransition(async () => {
      const hasil = await ubahVisibilitas(itemId, visibilitasBaru);
      if (hasil.berhasil) {
        toast.success(
          visibilitasBaru === "publik"
            ? "To-Do sekarang publik"
            : "To-Do sekarang pribadi"
        );
        setCatatan((prev) =>
          prev.map((item) =>
            item.id === itemId ? { ...item, visibilitas: visibilitasBaru } : item
          )
        );
        setVisibilitasDialogOpen(false);
        setSelectedItem(null);
      } else {
        toast.error(hasil.galat);
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Baris 1: Tabs Visibilitas (0ms instan) + Tombol To-Do Baru + Mode Tampilan */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "semua", label: "Semua", count: hitungan.semua },
              { id: "punya_saya", label: "Punya Saya", count: hitungan.punyaSaya },
              { id: "publik", label: "Publik Tim", count: hitungan.publikLain },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTabVisibilitas(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                tabVisibilitas === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-background/20 px-1.5 py-0.2 text-[11px] tabular-nums">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border bg-background p-0.5">
            <Button
              type="button"
              variant={tampilan === "grid" ? "secondary" : "ghost"}
              size="icon-xs"
              onClick={() => setTampilan("grid")}
              title="Tampilan Grid"
            >
              <Grid className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant={tampilan === "tabel" ? "secondary" : "ghost"}
              size="icon-xs"
              onClick={() => setTampilan("tabel")}
              title="Tampilan Tabel"
            >
              <List className="size-3.5" />
            </Button>
          </div>

          <Button
            type="button"
            onClick={handleBuatBaru}
            disabled={sedangBuat}
          >
            {sedangBuat ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Membuka...
              </>
            ) : (
              <>
                <Plus className="mr-1.5 size-4" />
                To-Do Baru
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Baris 2: Pencarian + Filter Status, Prioritas, PIC, & Terlewat */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari judul, isi, atau PIC..."
            value={pencarian}
            onChange={(e) => setPencarian(e.target.value)}
            className="pl-9 pr-8"
          />
          {pencarian && (
            <button
              type="button"
              onClick={() => setPencarian("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filterStatus}
            onValueChange={(v) => v && setFilterStatus(v)}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "semua"
                    ? "Semua Status"
                    : (LABEL_STATUS_TODO[val as StatusTodo] ?? val)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Status</SelectItem>
              {STATUS_TODO.map((st) => (
                <SelectItem key={st} value={st}>
                  {LABEL_STATUS_TODO[st]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filterPrioritas}
            onValueChange={(v) => v && setFilterPrioritas(v)}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "semua"
                    ? "Semua Prioritas"
                    : (LABEL_PRIORITAS_TODO[val as PrioritasTodo] ?? val)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Prioritas</SelectItem>
              {PRIORITAS_TODO.map((pr) => (
                <SelectItem key={pr} value={pr}>
                  {LABEL_PRIORITAS_TODO[pr]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {daftarPic.length > 0 && (
            <Select
              value={filterPic}
              onValueChange={(v) => v && setFilterPic(v)}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue>
                  {(val: string | null) =>
                    !val || val === "semua" ? "Semua PIC" : val
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua PIC</SelectItem>
                {daftarPic.map((pic) => (
                  <SelectItem key={pic} value={pic}>
                    {pic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button
            type="button"
            variant={hanyaTerlewat ? "destructive" : "outline"}
            size="sm"
            onClick={() => setHanyaTerlewat((v) => !v)}
          >
            <AlertTriangle className="mr-1.5 size-3.5" />
            Terlewat
            {hitungan.terlewat > 0 && (
              <Badge
                variant={hanyaTerlewat ? "secondary" : "destructive"}
                className="ml-1.5 px-1.5 text-[10px]"
              >
                {hitungan.terlewat}
              </Badge>
            )}
          </Button>

          {adaFilterAktif && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilterStatus("semua");
                setFilterPrioritas("semua");
                setFilterPic("semua");
                setHanyaTerlewat(false);
                setPencarian("");
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Konten Daftar */}
      {hasilFilter.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <CheckSquare className="size-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">Tidak ada To-Do yang cocok</p>
            <p className="text-sm text-muted-foreground">
              {catatan.length === 0
                ? "Mulai buat daftar tugas, catatan rapat, dan follow-up pertama Anda."
                : "Ubah filter atau kata kunci pencarian untuk melihat item lain."}
            </p>
          </div>
          {catatan.length === 0 && (
            <Button type="button" onClick={handleBuatBaru} disabled={sedangBuat}>
              <Plus className="mr-1.5 size-4" />
              Buat To-Do Pertama
            </Button>
          )}
        </div>
      ) : tampilan === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hasilFilter.map((item) => (
            <FollowUpCard
              key={item.id}
              item={item}
              hariIniWita={hariIniWita}
              isOwner={item.pemilik_id === profilId}
            />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Judul To-Do</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Prioritas</TableHead>
                <TableHead>PIC</TableHead>
                <TableHead>Tenggat</TableHead>
                <TableHead>Visibilitas</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {hasilFilter.map((item) => (
                <FollowUpTableRow
                  key={item.id}
                  item={item}
                  hariIniWita={hariIniWita}
                  isOwner={item.pemilik_id === profilId}
                  onUbahStatus={(st) => handleUbahStatusCepat(item, st)}
                  onHapus={() => {
                    setSelectedItem(item);
                    setHapusDialogOpen(true);
                  }}
                  onUbahVisibilitas={() => {
                    setSelectedItem(item);
                    setVisibilitasDialogOpen(true);
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialog Hapus */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus To-Do?</DialogTitle>
            <DialogDescription>
              To-Do ini akan dihapus permanen dan tidak dapat dikembalikan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setHapusDialogOpen(false)}
              disabled={sedangProses}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleHapus}
              disabled={sedangProses}
            >
              {sedangProses ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ubah Visibilitas */}
      <Dialog
        open={visibilitasDialogOpen}
        onOpenChange={setVisibilitasDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedItem?.visibilitas === "pribadi"
                ? "Jadikan To-Do Publik?"
                : "Jadikan To-Do Pribadi?"}
            </DialogTitle>
            <DialogDescription>
              {selectedItem?.visibilitas === "pribadi"
                ? "Semua anggota tim yang login akan dapat melihat To-Do ini."
                : "Hanya Anda yang dapat melihat dan mengedit To-Do ini."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVisibilitasDialogOpen(false)}
              disabled={sedangProses}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleUbahVisibilitas}
              disabled={sedangProses}
            >
              {sedangProses ? "Menyimpan..." : "Konfirmasi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
