"use client";

/**
 * Daftar lowongan dengan mode grid & tabel, filter, bulk delete,
 * dan Slide-Over Sheet untuk Buat & Ubah lowongan.
 */

import { useState, useCallback, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Grid, List, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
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
import { SheetLowongan } from "./sheet-lowongan";
import {
  duplicateJobPosting,
  publishJobPosting,
  closeJobPosting,
  reopenJobPosting,
  deleteJobPosting,
  deleteManyJobPostings,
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

  const [lowongan, setLowongan] = useState<JobPostingDomain[]>(lowonganAwal);
  const [total, setTotal] = useState(totalAwal);
  const [halaman, setHalaman] = useState(halamanAwal);
  const [filter, setFilter] = useState(filterAwal);
  const [tampilan, setTampilan] = useState<"grid" | "tabel">(tampilanAwal);

  // Selection for Bulk Delete
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkHapusOpen, setBulkHapusOpen] = useState(false);

  // Slide-Over Sheet for Buat / Ubah
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingLowongan, setEditingLowongan] =
    useState<JobPostingDomain | null>(null);

  // Action dialogs
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [terbitkanDialogOpen, setTerbitkanDialogOpen] = useState(false);
  const [tutupDialogOpen, setTutupDialogOpen] = useState(false);
  const [bukaKembaliDialogOpen, setBukaKembaliDialogOpen] = useState(false);
  const [selectedLowongan, setSelectedLowongan] =
    useState<JobPostingDomain | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLowongan(lowonganAwal);
    setSelectedIds(new Set());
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

  const buildUrl = useCallback(
    (
      nextFilter: typeof filter,
      nextTampilan: "grid" | "tabel",
      nextHalaman: number
    ) => {
      const params = new URLSearchParams();
      if (nextFilter.status) params.set("status", nextFilter.status);
      if (nextFilter.jenisKontrak)
        params.set("jenis_kontrak", nextFilter.jenisKontrak);
      if (nextFilter.modelKerja)
        params.set("model_kerja", nextFilter.modelKerja);
      if (nextFilter.pencarian?.trim())
        params.set("q", nextFilter.pencarian.trim());
      if (nextFilter.urut && nextFilter.urut !== "terbaru") {
        params.set("urut", nextFilter.urut);
      }
      params.set("tampilan", nextTampilan);
      if (nextHalaman > 1) params.set("halaman", String(nextHalaman));
      return `/rekrutmen/lowongan?${params.toString()}`;
    },
    []
  );

  const handleBuatBaru = useCallback(() => {
    setEditingLowongan(null);
    setSheetOpen(true);
  }, []);

  const handleUbah = useCallback((item: JobPostingDomain) => {
    setEditingLowongan(item);
    setSheetOpen(true);
  }, []);

  // Perbaiki bug stale state: bangun URL dari mergedFilter, bukan filter lama
  const handleFilterChange = useCallback(
    (newFilter: Partial<typeof filter>) => {
      const merged = { ...filter, ...newFilter };
      setFilter(merged);
      setHalaman(1);
      startTransition(() => {
        router.push(buildUrl(merged, tampilan, 1), { scroll: false });
      });
    },
    [buildUrl, filter, router, tampilan]
  );

  const handleSearchChange = useCallback(
    (search: string) => {
      const merged = { ...filter, pencarian: search };
      setFilter(merged);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = setTimeout(() => {
        startTransition(() => {
          router.push(buildUrl(merged, tampilan, 1), { scroll: false });
        });
      }, 300);
    },
    [buildUrl, filter, router, tampilan]
  );

  const handleResetFilter = useCallback(() => {
    const kosong = { urut: "terbaru" };
    setFilter(kosong);
    setHalaman(1);
    startTransition(() => {
      router.push(buildUrl(kosong, tampilan, 1), { scroll: false });
    });
  }, [buildUrl, router, tampilan]);

  const handleTampilanChange = useCallback(
    (newTampilan: "grid" | "tabel") => {
      setTampilan(newTampilan);
      document.cookie = `rekrutmen_lowongan_tampilan=${newTampilan}; path=/; max-age=31536000`;
      startTransition(() => {
        router.push(buildUrl(filter, newTampilan, halaman), { scroll: false });
      });
    },
    [buildUrl, filter, halaman, router]
  );

  const toggleSelect = useCallback((id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const allChecked =
    lowongan.length > 0 && lowongan.every((item) => selectedIds.has(item.id));

  const toggleSelectAll = useCallback(() => {
    if (allChecked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(lowongan.map((item) => item.id)));
    }
  }, [allChecked, lowongan]);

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

  const handleHapus = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("hapus");
    startTransition(async () => {
      const hasil = await deleteJobPosting(selectedLowongan.id);

      if (hasil.berhasil) {
        toast.success("Lowongan berhasil dihapus");
        setHapusDialogOpen(false);
        setSelectedLowongan(null);
        setLowongan((prev) =>
          prev.filter((item) => item.id !== selectedLowongan.id)
        );
        setTotal((prev) => Math.max(0, prev - 1));
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan]);

  const handleBulkHapus = useCallback(() => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setActionLoading("bulkHapus");
    startTransition(async () => {
      const hasil = await deleteManyJobPostings(ids);

      if (hasil.berhasil) {
        toast.success(hasil.pesan ?? `${ids.length} lowongan berhasil dihapus`);
        setBulkHapusOpen(false);
        setSelectedIds(new Set());
        router.refresh();
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [router, selectedIds]);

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
        setLowongan((prev) =>
          prev.map((item) =>
            item.id === selectedLowongan.id
              ? { ...item, status: "terbit" as StatusLowongan }
              : item
          )
        );
      } else if (hasil.detail) {
        Object.entries(hasil.detail).forEach(([field, err]) => {
          toast.error(`${field}: ${err}`);
        });
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan]);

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
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan]);

  const handleBukaKembali = useCallback(() => {
    if (!selectedLowongan) return;

    setActionLoading("bukaKembali");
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
        toast.success("Lowongan berhasil dibuka kembali");
        setBukaKembaliDialogOpen(false);
        setSelectedLowongan(null);
        router.refresh();
      } else if (hasil.detail) {
        Object.entries(hasil.detail).forEach(([field, err]) => {
          toast.error(`${field}: ${err}`);
        });
      } else {
        toast.error(hasil.galat);
      }
      setActionLoading(null);
    });
  }, [selectedLowongan, router]);

  const handleDuplikat = useCallback(
    (item: JobPostingDomain) => {
      startTransition(async () => {
        const hasil = await duplicateJobPosting(item.id);
        if (hasil.berhasil) {
          toast.success("Lowongan berhasil diduplikat sebagai draft");
          router.refresh();
        } else {
          toast.error(hasil.galat);
        }
      });
    },
    [router]
  );

  void ukuranAwal;

  return (
    <div className="space-y-4">
      {/* Header dengan tombol dan toggle tampilan */}
      <div className="flex items-center justify-between gap-4">
        <Button onClick={handleBuatBaru} disabled={isPending}>
          <Plus className="size-4 mr-2" />
          Lowongan Baru
        </Button>

        <div className="flex items-center gap-2">
          <div className="flex border rounded-md">
            <button
              type="button"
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
              type="button"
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
        onJenisKontrakChange={(jenisKontrak) =>
          handleFilterChange({ jenisKontrak })
        }
        onModelKerjaChange={(modelKerja) => handleFilterChange({ modelKerja })}
        onSearchChange={handleSearchChange}
        onUrutChange={(urut) => handleFilterChange({ urut })}
        onReset={handleResetFilter}
      />

      {/* Bulk Action Bar */}
      {lowongan.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <Checkbox
              checked={allChecked}
              onCheckedChange={toggleSelectAll}
              aria-label="Pilih semua lowongan"
            />
            <span className="text-muted-foreground">
              {selectedIds.size > 0
                ? `${selectedIds.size} lowongan dipilih`
                : `Pilih semua (${lowongan.length})`}
            </span>
          </label>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
              >
                Batal Pilih
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setBulkHapusOpen(true)}
                disabled={actionLoading === "bulkHapus"}
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Hapus ({selectedIds.size})
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Loading state */}
      {isPending && (
        <div className="py-4">
          {tampilan === "grid" ? <GridSkeleton /> : <TableSkeleton />}
        </div>
      )}

      {/* Empty state */}
      {!isPending && lowongan.length === 0 && (
        <div className="rounded-xl border border-dashed py-12 text-center text-muted-foreground">
          <p className="font-medium text-foreground">Belum ada lowongan</p>
          <p className="mt-1 text-sm">
            Buat lowongan baru atau ubah filter pencarian Anda.
          </p>
          <Button variant="outline" onClick={handleBuatBaru} className="mt-4">
            <Plus className="mr-1.5 size-4" />
            Buat Lowongan Baru
          </Button>
        </div>
      )}

      {/* Grid mode */}
      {!isPending && lowongan.length > 0 && tampilan === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {lowongan.map((item) => (
            <KartuLowongan
              key={item.id}
              lowongan={item}
              checked={selectedIds.has(item.id)}
              onCheckedChange={(checked) => toggleSelect(item.id, checked)}
              onUbah={() => handleUbah(item)}
            />
          ))}
        </div>
      )}

      {/* Table mode */}
      {!isPending && lowongan.length > 0 && tampilan === "tabel" && (
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pr-0">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Pilih semua baris"
                  />
                </TableHead>
                <TableHead className="w-[280px]">Judul</TableHead>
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
                  checked={selectedIds.has(item.id)}
                  onCheckedChange={(checked) => toggleSelect(item.id, checked)}
                  onUbah={() => handleUbah(item)}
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

      {/* Info jumlah */}
      {!isPending && lowongan.length > 0 && (
        <div className="text-sm text-muted-foreground">
          Menampilkan {lowongan.length} dari {total} lowongan
        </div>
      )}

      {/* Slide-Over Sheet Buat & Ubah Lowongan */}
      <SheetLowongan
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setEditingLowongan(null);
        }}
        lowongan={editingLowongan}
        onSuccess={() => router.refresh()}
      />

      {/* Dialog Hapus Satuan */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hapus Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus lowongan &quot;
              {selectedLowongan?.judul}&quot;? Tindakan ini tidak dapat
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHapusDialogOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleHapus}
              disabled={actionLoading === "hapus"}
            >
              {actionLoading === "hapus" ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Bulk Hapus */}
      <Dialog open={bulkHapusOpen} onOpenChange={setBulkHapusOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hapus {selectedIds.size} Lowongan?</DialogTitle>
            <DialogDescription>
              Semua lowongan yang Anda pilih ({selectedIds.size} item) akan
              dihapus dari daftar dan tidak tampil lagi di halaman Karir.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkHapusOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkHapus}
              disabled={actionLoading === "bulkHapus"}
            >
              {actionLoading === "bulkHapus"
                ? "Menghapus..."
                : `Hapus ${selectedIds.size} Lowongan`}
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
              Apakah Anda yakin ingin menerbitkan lowongan &quot;
              {selectedLowongan?.judul}&quot;? Lowongan akan terlihat oleh
              kandidat.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTerbitkanDialogOpen(false)}
            >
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
              Apakah Anda yakin ingin menutup lowongan &quot;
              {selectedLowongan?.judul}&quot;? Lowongan tidak akan terlihat lagi
              oleh kandidat.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTutupDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleTutup} disabled={actionLoading === "tutup"}>
              {actionLoading === "tutup" ? "Menutup..." : "Tutup"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Buka Kembali */}
      <Dialog
        open={bukaKembaliDialogOpen}
        onOpenChange={setBukaKembaliDialogOpen}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Buka Kembali Lowongan</DialogTitle>
            <DialogDescription>
              Apakah Anda ingin membuka kembali lowongan &quot;
              {selectedLowongan?.judul}&quot; sebagai draft atau langsung
              diterbitkan?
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
              {actionLoading === "bukaKembali"
                ? "Membuka..."
                : "Terbitkan Langsung"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
