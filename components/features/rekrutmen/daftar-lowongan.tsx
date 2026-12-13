"use client";

/**
 * Komponen daftar lowongan
 * Dengan mode grid dan tabel
 */

import { useState, useCallback, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Grid, List } from "lucide-react";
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



import { KartuLowongan } from "./kartu-lowongan";
import { BarisTabelLowongan } from "./baris-tabel-lowongan";
import { FilterLowongan } from "./filter-lowongan";
import { GridSkeleton, TableSkeleton } from "./skeleton";
import {
  createJobPosting,
  duplicateJobPosting,
  publishJobPosting,
  closeJobPosting,
  reopenJobPosting,
  deleteJobPosting,
} from "@/lib/actions/rekrutmen";
import { toast } from "sonner";
import type { JobPostingDomain } from "@/lib/mappers/job-posting.mapper";
import type { StatusLowongan } from "@/lib/schemas/rekrutmen";

interface DaftarLowonganProps {
  lowonganAwal: JobPostingDomain[];
  totalAwal: number;
  halamanAwal: number;
  ukuranAwal: number;
  filterAwal: {
    status?: string;
    jenisKontrak?: string;
    modelKerja?: string;
    pencarian?: string;
    urut?: string;
  };
  tampilanAwal: "grid" | "tabel";
}

export function DaftarLowongan({
  lowonganAwal,
  totalAwal,
  halamanAwal,
  ukuranAwal,
  filterAwal,
  tampilanAwal,
}: DaftarLowonganProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // State
  const [lowongan, setLowongan] = useState<JobPostingDomain[]>(lowonganAwal);
  const [total, setTotal] = useState(totalAwal);
  const [halaman, setHalaman] = useState(halamanAwal);
  const [tampilan, setTampilan] = useState<"grid" | "tabel">(tampilanAwal);
  const [filter, setFilter] = useState(filterAwal);

  // Dialog states
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [terbitkanDialogOpen, setTerbitkanDialogOpen] = useState(false);
  const [tutupDialogOpen, setTutupDialogOpen] = useState(false);
  const [bukaKembaliDialogOpen, setBukaKembaliDialogOpen] = useState(false);
  const [selectedLowongan, setSelectedLowongan] = useState<JobPostingDomain | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Sync props dengan state saat berubah (setelah navigasi)
  useEffect(() => {
    setLowongan(lowonganAwal);
  }, [lowonganAwal]);

  useEffect(() => {
    setTotal(totalAwal);
  }, [totalAwal]);

  useEffect(() => {
    setFilter(filterAwal);
  }, [filterAwal]);

  useEffect(() => {
    setTampilan(tampilanAwal);
  }, [tampilanAwal]);

  // Handler buat lowongan baru
  const handleBuatBaru = useCallback(async () => {
    startTransition(async () => {
      const hasil = await createJobPosting({
        judul: "Lowongan Baru",
      });

      if (hasil.berhasil && hasil.data) {
        toast.success("Lowongan baru berhasil dibuat");
        router.push(`/rekrutmen/lowongan/${hasil.data.id}/ubah`);
      } else {
      }
    });
  }, [router]);

  // Handler filter change
  const handleFilterChange = useCallback(
    (newFilter: Partial<typeof filter>) => {
      setFilter((prev) => ({ ...prev, ...newFilter }));
      setHalaman(1);
      // Build URL with params
      const params = new URLSearchParams();
      if (filter.status) params.set("status", filter.status);
      if (filter.jenisKontrak) params.set("jenis_kontrak", filter.jenisKontrak);
      if (filter.modelKerja) params.set("model_kerja", filter.modelKerja);
      if (filter.pencarian) params.set("q", filter.pencarian);
      params.set("urut", filter.urut || "terbaru");
      params.set("tampilan", tampilan);
      params.set("halaman", "1");
      router.push(`/rekrutmen/lowongan?${params.toString()}`);
    },
    [router, filter, tampilan]
  );

  // Handler search
  const handleSearchChange = useCallback(
    (search: string) => {
      // Debounce dan redirect
      const timeoutId = setTimeout(() => {
        handleFilterChange({ pencarian: search });
      }, 300);
      return () => clearTimeout(timeoutId);
    },
    [handleFilterChange]
  );

  // Handler tampilan change
  const handleTampilanChange = useCallback(
    (newTampilan: "grid" | "tabel") => {
      setTampilan(newTampilan);
      // Set cookie untuk preferensi
      document.cookie = `rekrutmen_lowongan_tampilan=${newTampilan}; path=/; max-age=31536000`;
      const params = new URLSearchParams();
      if (filter.status) params.set("status", filter.status);
      if (filter.jenisKontrak) params.set("jenis_kontrak", filter.jenisKontrak);
      if (filter.modelKerja) params.set("model_kerja", filter.modelKerja);
      if (filter.pencarian) params.set("q", filter.pencarian);
      params.set("urut", filter.urut || "terbaru");
      params.set("tampilan", newTampilan);
      params.set("halaman", String(halaman));
      router.push(`/rekrutmen/lowongan?${params.toString()}`);
    },
    [router, filter, halaman]
  );

  // Handler pagination
  const handleHalamanChange = useCallback(
    (newHalaman: number) => {
      setHalaman(newHalaman);
      const params = new URLSearchParams();
      if (filter.status) params.set("status", filter.status);
      if (filter.jenisKontrak) params.set("jenis_kontrak", filter.jenisKontrak);
      if (filter.modelKerja) params.set("model_kerja", filter.modelKerja);
      if (filter.pencarian) params.set("q", filter.pencarian);
      params.set("urut", filter.urut || "terbaru");
      params.set("tampilan", tampilan);
      params.set("halaman", String(newHalaman));
      router.push(`/rekrutmen/lowongan?${params.toString()}`);
    },
    [router, filter, tampilan]
  );

  // Open action dialogs
  const openHapusDialog = useCallback((item: JobPostingDomain) => {
    setSelectedLowongan(item);
    setHapusDialogOpen(true);
  }, []);

  const openTerbitkanDialog = useCallback((item: JobPostingDomain) => {
    setSelectedLowongan(item);
    setTerbitkanDialogOpen(true);
  }, []);

  const openTutupDialog = useCallback((item: JobPostingDomain) => {
    setSelectedLowongan(item);
    setTutupDialogOpen(true);
  }, []);

  const openBukaKembaliDialog = useCallback((item: JobPostingDomain) => {
    setSelectedLowongan(item);
    setBukaKembaliDialogOpen(true);
  }, []);

  // Handler actions
  const handleHapus = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("hapus");
    startTransition(async () => {
      const hasil = await deleteJobPosting(selectedLowongan.id);

      if (hasil.berhasil) {
        toast.success("Lowongan berhasil dihapus");
        setHapusDialogOpen(false);
        setSelectedLowongan(null);
        setLowongan((prev) => prev.filter((item) => item.id !== selectedLowongan.id));
        setTotal((prev) => Math.max(0, prev - 1));
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan]);

  const handleTerbitkan = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("terbitkan");
    startTransition(async () => {
      const hasil = await publishJobPosting(selectedLowongan.id, {
        judul: selectedLowongan.judul,
        unit: selectedLowongan.unit,
        jenisKontrak: selectedLowongan.jenisKontrak,
        modelKerja: selectedLowongan.modelKerja,
        tingkatPengalaman: selectedLowongan.tingkatPengalaman,
        lokasi: selectedLowongan.lokasi,
        gajiMin: selectedLowongan.gajiMin,
        gajiMaks: selectedLowongan.gajiMaks,
        tampilkanGaji: selectedLowongan.tampilkanGaji,
        deskripsiJson: selectedLowongan.deskripsiJson,
        persyaratanJson: selectedLowongan.persyaratanJson,
        tanggalRequisisiDisetujui: selectedLowongan.tanggalRequisisiDisetujui,
        jumlahPosisi: selectedLowongan.jumlahPosisi,
        berakhirPada: selectedLowongan.berakhirPada,
      });

      if (hasil.berhasil) {
        toast.success("Lowongan berhasil diterbitkan");
        setTerbitkanDialogOpen(false);
        setSelectedLowongan(null);
        // Update status di lokal
        setLowongan((prev) =>
          prev.map((item) =>
            item.id === selectedLowongan.id
              ? { ...item, status: "terbit" as StatusLowongan }
              : item
          )
        );
        router.refresh();
      } else {
        if (hasil.detail) {
          // Tampilkan error per field
          Object.entries(hasil.detail).forEach(([field, error]) => {
            toast.error(`${field}: ${error}`);
          });
        } else {
          toast.error(hasil.galat);
        }
      }
      setActionLoading(null);
    });
  }, [selectedLowongan, router]);

  const handleTutup = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("tutup");
    startTransition(async () => {
      const hasil = await closeJobPosting(selectedLowongan.id);

      if (hasil.berhasil) {
        toast.success("Lowongan berhasil ditutup");
        setTutupDialogOpen(false);
        setSelectedLowongan(null);
        setLowongan((prev) =>
          prev.map((item) =>
            item.id === selectedLowongan.id
              ? { ...item, status: "ditutup" as StatusLowongan }
              : item
          )
        );
        router.refresh();
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan, router]);

  const handleBukaKembali = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("bukaKembali");
    startTransition(async () => {
      const hasil = await reopenJobPosting(selectedLowongan.id);

      if (hasil.berhasil) {
        toast.success("Lowongan berhasil dibuka kembali");
        setBukaKembaliDialogOpen(false);
        setSelectedLowongan(null);
        router.refresh();
      } else {
        if (hasil.detail) {
          Object.entries(hasil.detail).forEach(([field, error]) => {
            toast.error(`${field}: ${error}`);
          });
        } else {
          toast.error(hasil.galat);
        }
      }
      setActionLoading(null);
    });
  }, [selectedLowongan, router]);

  const handleDuplikat = useCallback((item: JobPostingDomain) => {
    startTransition(async () => {
      const hasil = await duplicateJobPosting(item.id);

      if (hasil.berhasil && hasil.data) {
        toast.success("Lowongan berhasil diduplikat");
        router.push(`/rekrutmen/lowongan/${hasil.data.id}/ubah`);
      } else {
      }
    });
  }, [router]);

  const totalHalaman = Math.ceil(total / ukuranAwal);

  return (
    <div className="space-y-4">
      {/* Header dengan tombol dan filter */}
      <div className="flex items-center justify-between gap-4">
        <Button onClick={handleBuatBaru} disabled={isPending}>
          <Plus className="size-4 mr-2" />
          Lowongan Baru
        </Button>

        <div className="flex items-center gap-2">
          {/* Toggle tampilan */}
          <div className="flex border rounded-md">
            <button
              onClick={() => handleTampilanChange("grid")}
              className={`p-2 rounded-l-md transition-colors ${
                tampilan === "grid"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted"
              }`}
              title="Tampilan grid"
            >
              <Grid className="size-4" />
            </button>
            <button
              onClick={() => handleTampilanChange("tabel")}
              className={`p-2 rounded-r-md transition-colors ${
                tampilan === "tabel"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted"
              }`}
              title="Tampilan tabel"
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <FilterLowongan
        status={filter.status}
        jenisKontrak={filter.jenisKontrak}
        modelKerja={filter.modelKerja}
        pencarian={filter.pencarian}
        urut={filter.urut}
        onStatusChange={(status) => handleFilterChange({ status })}
        onJenisKontrakChange={(jenisKontrak) => handleFilterChange({ jenisKontrak })}
        onModelKerjaChange={(modelKerja) => handleFilterChange({ modelKerja })}
        onSearchChange={handleSearchChange}
        onUrutChange={(urut) => handleFilterChange({ urut })}
      />

      {/* Loading state */}
      {isPending && (
        <div className="py-8">
          {tampilan === "grid" ? <GridSkeleton /> : <TableSkeleton />}
        </div>
      )}

      {/* Empty state */}
      {!isPending && lowongan.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p>Belum ada lowongan</p>
          <Button variant="link" onClick={handleBuatBaru} className="mt-2">
            Buat lowongan pertama
          </Button>
        </div>
      )}

      {/* Grid mode */}
      {!isPending && lowongan.length > 0 && tampilan === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {lowongan.map((item) => (
            <KartuLowongan key={item.id} lowongan={item} />
          ))}
        </div>
      )}

      {/* Table mode */}
      {!isPending && lowongan.length > 0 && tampilan === "tabel" && (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Judul</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Lokasi</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Berakhir</TableHead>
                <TableHead>Diedit</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lowongan.map((item) => (
                <BarisTabelLowongan
                  key={item.id}
                  lowongan={item}
                  onDuplikat={() => handleDuplikat(item)}
                  onTerbitkan={
                    item.status === "draft"
                      ? () => openTerbitkanDialog(item)
                      : undefined
                  }
                  onTutup={
                    item.status === "terbit"
                      ? () => openTutupDialog(item)
                      : undefined
                  }
                  onBukaKembali={
                    item.status === "ditutup"
                      ? () => openBukaKembaliDialog(item)
                      : undefined
                  }
                  onHapus={() => openHapusDialog(item)}
                  isLoading={actionLoading !== null}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination info */}
      {!isPending && lowongan.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Menampilkan {lowongan.length} dari {total} lowongan
          </div>
          
        </div>
      )}

      {/* Dialog Hapus */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hapus Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus lowongan &quot;{selectedLowongan?.judul}&quot;?
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHapusDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleHapus}
              disabled={actionLoading === "hapus"}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionLoading === "hapus" ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Terbitkan */}
      <Dialog open={terbitkanDialogOpen} onOpenChange={setTerbitkanDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Terbitkan Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menerbitkan lowongan &quot;{selectedLowongan?.judul}&quot;?
              Lowongan akan terlihat oleh kandidat.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTerbitkanDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleTerbitkan}
              disabled={actionLoading === "terbitkan"}
            >
              {actionLoading === "terbitkan" ? "Menerbitkan..." : "Terbitkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tutup */}
      <Dialog open={tutupDialogOpen} onOpenChange={setTutupDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Tutup Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menutup lowongan &quot;{selectedLowongan?.judul}&quot;?
              Lowongan tidak akan terlihat lagi oleh kandidat.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTutupDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleTutup}
              disabled={actionLoading === "tutup"}
            >
              {actionLoading === "tutup" ? "Menutup..." : "Tutup"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Buka Kembali */}
      <Dialog open={bukaKembaliDialogOpen} onOpenChange={setBukaKembaliDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Buka Kembali Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda ingin membuka kembali lowongan &quot;{selectedLowongan?.judul}&quot; sebagai
              draft atau langsung diterbitkan?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setBukaKembaliDialogOpen(false);
                startTransition(async () => {
                  const hasil = await reopenJobPosting(selectedLowongan!.id);
                  if (hasil.berhasil) {
                    toast.success("Lowongan dibuka kembali sebagai draft");
                    router.refresh();
                  } else {
                    toast.error(hasil.galat);
                  }
                });
              }}
              disabled={actionLoading === "bukaKembali"}
            >
              Sebagai Draft
            </Button>
            <Button
              onClick={handleBukaKembali}
              disabled={actionLoading === "bukaKembali"}
            >
              {actionLoading === "bukaKembali" ? "Membuka..." : "Terbitkan Langsung"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
