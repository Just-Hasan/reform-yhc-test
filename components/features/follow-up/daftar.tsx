"use client";

/**
 * Komponen daftar follow-up
 * Dengan mode grid dan tabel
 */

import { useState, useCallback, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileText, Grid, List, Plus } from "lucide-react";
import { FollowUpCard } from "./card";
import { FollowUpTableRow } from "./table-row";
import { FilterBar } from "./filter-bar";
import { EmptyState } from "./empty-state";
import { GridSkeleton, TableSkeleton } from "./skeleton";
import {
  buatCatatan,
  hapusCatatan,
  ubahVisibilitas,
} from "@/lib/actions/follow-up";
import { toast } from "sonner";

interface FollowUpItem {
  id: string;
  judul: string | null;
  ringkasan: string;
  visibilitas: string;
  pemilik_id: string;
  diperbarui_di: string;
  profil?: { nama: string };
}

interface DaftarFollowUpProps {
  catatanAwal: FollowUpItem[];
  totalAwal: number;
  halamanAwal: number;
  ukuranAwal: number;
  filterAwal: "punya_saya" | "publik" | "semua";
  tampilanAwal: "grid" | "tabel";
  pencarianAwal?: string;
  profilId: string;
}

export function DaftarFollowUp({
  catatanAwal,
  totalAwal,
  halamanAwal,
  ukuranAwal,
  filterAwal,
  tampilanAwal,
  pencarianAwal,
  profilId,
}: DaftarFollowUpProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // State
  const [catatan, setCatatan] = useState<FollowUpItem[]>(catatanAwal);
  const [total, setTotal] = useState(totalAwal);
  const [halaman, setHalaman] = useState(halamanAwal);
  const [filter, setFilter] = useState<"punya_saya" | "publik" | "semua">(filterAwal);
  const [tampilan, setTampilan] = useState<"grid" | "tabel">(tampilanAwal);
  const [pencarian, setPencarian] = useState(pencarianAwal ?? "");

  // Sync props dengan state saat berubah (setelah navigasi)
  useEffect(() => {
    setCatatan(catatanAwal);
  }, [catatanAwal]);

  useEffect(() => {
    setTotal(totalAwal);
  }, [totalAwal]);

  useEffect(() => {
    setFilter(filterAwal);
  }, [filterAwal]);

  useEffect(() => {
    setTampilan(tampilanAwal);
  }, [tampilanAwal]);

  useEffect(() => {
    setPencarian(pencarianAwal ?? "");
  }, [pencarianAwal]);

  // State untuk dialog
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [visibilitasDialogOpen, setVisibilitasDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<FollowUpItem | null>(null);

  // Handler buat catatan baru
  const handleBuatBaru = useCallback(async () => {
    startTransition(async () => {
      const hasil = await buatCatatan();
      if (!hasil.berhasil) {
        toast.error(hasil.galat);
      }
      // Redirect handled by server action
    });
  }, []);

  // Handler filter change
  const handleFilterChange = useCallback(
    (newFilter: "punya_saya" | "publik" | "semua") => {
      setFilter(newFilter);
      setHalaman(1);
      // Build URL with params
      const params = new URLSearchParams();
      params.set("filter", newFilter);
      params.set("tampilan", tampilan);
      if (pencarian) params.set("q", pencarian);
      router.push(`/follow-up?${params.toString()}`);
    },
    [router, tampilan, pencarian]
  );

  // Handler search
  const handleSearchChange = useCallback(
    (search: string) => {
      setPencarian(search);
      // Debounce dan redirect
      const timeoutId = setTimeout(() => {
        setHalaman(1);
        const params = new URLSearchParams();
        params.set("filter", filter);
        params.set("tampilan", tampilan);
        if (search) params.set("q", search);
        router.push(`/follow-up?${params.toString()}`);
      }, 300);
      return () => clearTimeout(timeoutId);
    },
    [router, filter, tampilan]
  );

  // Handler tampilan change
  const handleTampilanChange = useCallback(
    (newTampilan: "grid" | "tabel") => {
      setTampilan(newTampilan);
      // Set cookie untuk preferensi
      document.cookie = `follow_up_tampilan=${newTampilan}; path=/; max-age=31536000`;
      const params = new URLSearchParams();
      params.set("filter", filter);
      params.set("tampilan", newTampilan);
      if (pencarian) params.set("q", pencarian);
      router.push(`/follow-up?${params.toString()}`);
    },
    [router, filter, pencarian]
  );

  // Handler hapus
  const handleHapus = () => {
    if (!selectedItem) return;

    const itemId = selectedItem.id;

    startTransition(async () => {
      const hasil = await hapusCatatan(itemId);

      if (hasil.berhasil) {
        toast.success("Catatan berhasil dihapus");
        setHapusDialogOpen(false);
        setSelectedItem(null);
        // Update state lokal untuk real-time update
        setCatatan((prev) => prev.filter((item) => item.id !== itemId));
        setTotal((prev) => Math.max(0, prev - 1));
      } else {
        toast.error(hasil.galat);
      }
    });
  };

  // Handler ubah visibilitas
  const handleUbahVisibilitas = () => {
    if (!selectedItem) return;

    const visibilitasBaru = selectedItem.visibilitas === "pribadi" ? "publik" : "pribadi";
    const itemId = selectedItem.id;

    startTransition(async () => {
      const hasil = await ubahVisibilitas(itemId, visibilitasBaru);

      if (hasil.berhasil) {
        toast.success(
          visibilitasBaru === "publik"
            ? "Catatan sekarang publik"
            : "Catatan sekarang pribadi"
        );
        setVisibilitasDialogOpen(false);
        setSelectedItem(null);
        // Update state lokal untuk real-time update
        setCatatan((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? { ...item, visibilitas: visibilitasBaru }
              : item
          )
        );
      } else {
        toast.error(hasil.galat);
      }
    });
  };

  // Open delete dialog
  const openHapusDialog = useCallback((item: FollowUpItem) => {
    setSelectedItem(item);
    setHapusDialogOpen(true);
  }, []);

  // Open visibilitas dialog
  const openVisibilitasDialog = useCallback((item: FollowUpItem) => {
    setSelectedItem(item);
    setVisibilitasDialogOpen(true);
  }, []);

  const totalHalaman = Math.ceil(total / ukuranAwal);

  return (
    <div className="space-y-4">
      {/* Header dengan tombol dan filter */}
      <div className="flex items-center justify-between gap-4">
        <Button onClick={handleBuatBaru} disabled={isPending}>
          <Plus className="size-4 mr-2" />
          Catatan Baru
        </Button>

        <div className="flex items-center gap-2">
          {/* Toggle tampilan */}
          <div className="flex border rounded-md">
            <button
              onClick={() => handleTampilanChange("grid")}
              className={`p-2 rounded-l-md transition-colors ${
                tampilan === "grid" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
              title="Tampilan grid"
            >
              <Grid className="size-4" />
            </button>
            <button
              onClick={() => handleTampilanChange("tabel")}
              className={`p-2 rounded-r-md transition-colors ${
                tampilan === "tabel" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
              title="Tampilan tabel"
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <FilterBar
        filter={filter}
        pencarian={pencarian}
        onFilterChange={handleFilterChange}
        onSearchChange={handleSearchChange}
      />

      {/* Loading state */}
      {isPending && (
        <div className="py-8">
          {tampilan === "grid" ? <GridSkeleton /> : <TableSkeleton />}
        </div>
      )}

      {/* Empty state */}
      {!isPending && catatan.length === 0 && (
        <EmptyState filter={filter} onBuatBaru={handleBuatBaru} />
      )}

      {/* Grid mode */}
      {!isPending && catatan.length > 0 && tampilan === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {catatan.map((item) => (
            <FollowUpCard
              key={item.id}
              id={item.id}
              judul={item.judul}
              ringkasan={item.ringkasan}
              visibilitas={item.visibilitas}
              pemilik_id={item.pemilik_id}
              diperbarui_di={item.diperbarui_di}
              namaPemilik={item.profil?.nama}
              isOwner={item.pemilik_id === profilId}
            />
          ))}
        </div>
      )}

      {/* Table mode */}
      {!isPending && catatan.length > 0 && tampilan === "tabel" && (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Judul</TableHead>
                <TableHead>Pemilik</TableHead>
                <TableHead>Visibilitas</TableHead>
                <TableHead>Diedit</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {catatan.map((item) => (
                <FollowUpTableRow
                  key={item.id}
                  id={item.id}
                  judul={item.judul}
                  ringkasan={item.ringkasan}
                  visibilitas={item.visibilitas}
                  pemilik_id={item.pemilik_id}
                  diperbarui_di={item.diperbarui_di}
                  namaPemilik={item.profil?.nama}
                  isOwner={item.pemilik_id === profilId}
                  onHapus={() => openHapusDialog(item)}
                  onUbahVisibilitas={() => openVisibilitasDialog(item)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination info */}
      {!isPending && catatan.length > 0 && (
        <div className="text-sm text-muted-foreground text-center">
          Menampilkan {catatan.length} dari {total} catatan
        </div>
      )}

      {/* Dialog Hapus */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hapus Catatan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus catatan &quot;{selectedItem?.judul || selectedItem?.ringkasan?.substring(0, 30)}&quot;?
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHapusDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleHapus}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ubah Visibilitas */}
      <Dialog open={visibilitasDialogOpen} onOpenChange={setVisibilitasDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>
              {selectedItem?.visibilitas === "pribadi"
                ? "Jadikan Publik?"
                : "Jadikan Pribadi?"}
            </DialogTitle>
            <DialogDescription>
              {selectedItem?.visibilitas === "pribadi"
                ? "Catatan ini akan bisa dilihat oleh semua pengguna yang login."
                : "Catatan ini hanya akan bisa dilihat oleh Anda."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVisibilitasDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleUbahVisibilitas}>
              {selectedItem?.visibilitas === "pribadi" ? "Jadikan Publik" : "Jadikan Pribadi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
