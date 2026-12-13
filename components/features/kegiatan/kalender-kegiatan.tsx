"use client";

/**
 * Komponen Kalender Kegiatan dengan FullCalendar
 * Menggunakan dynamic import untuk SSR compatibility
 */

import { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PanelHari } from "@/components/features/kegiatan/panel-hari";
import { FormKegiatan } from "@/components/features/kegiatan/form-kegiatan";
import { DialogScope } from "@/components/shared/dialogs/dialog-scope";
import { DeleteDialog } from "@/components/features/kegiatan/dialog-kegiatan";
import { konversiSemuaKegiatanKeEvents, filterKejadianPerHari } from "@/lib/utils/kalender";
import { hapusKegiatan } from "@/lib/actions/kegiatan";
import type { Kegiatan, ScopeEdit, KejadianKegiatan } from "@/lib/schemas/kegiatan";
import { Plus, Calendar as CalendarIcon } from "lucide-react";

// Satu chunk dinamis (client-only) untuk FullCalendar + semua plugin (hindari double waterfall)
const FullCalendarView = dynamic(() => import("./fullcalendar-view"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[560px] items-center justify-center rounded-lg bg-muted/30 animate-pulse">
      <div className="text-center space-y-2">
        <CalendarIcon className="mx-auto size-10 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">Memuat kalender...</p>
      </div>
    </div>
  ),
});

interface KalenderKegiatanProps {
  kegiatanList: Kegiatan[];
  canWrite: boolean;
}

export function KalenderKegiatan({ kegiatanList, canWrite }: KalenderKegiatanProps) {
  // State
  const events = useMemo(
    () => konversiSemuaKegiatanKeEvents(kegiatanList),
    [kegiatanList]
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTanggal, setPanelTanggal] = useState<string>("");

  // Dialog form
  const [formOpen, setFormOpen] = useState(false);
  const [kegiatanEdit, setKegiatanEdit] = useState<Kegiatan | undefined>();
  const [tanggalAwal, setTanggalAwal] = useState<string>("");

  // Dialog scope & delete
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeKegiatan, setScopeKegiatan] = useState<Kegiatan | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteKegiatan, setDeleteKegiatan] = useState<Kegiatan | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Refresh handler
  const handleSuccess = useCallback(() => {
    setFormOpen(false);
    setDeleteOpen(false);
    setScopeOpen(false);
    setRefreshKey((k) => k + 1);
  }, []);

  // Date click handler
  const handleDateClick = useCallback((info: { dateStr: string }) => {
    const tanggal = info.dateStr.split("T")[0];
    setPanelTanggal(tanggal);
    setPanelOpen(true);
  }, []);

  // Event click handler
  const handleEventClick = useCallback((info: any) => {
    const props = info.event.extendedProps;
    const tanggal = info.event.start?.toISOString().split("T")[0];

    setPanelTanggal(tanggal ?? "");
    setPanelOpen(true);

    if (props.id && props.idInduk === null && props.berulang && canWrite) {
      const kegiatan = kegiatanList.find((k) => k.id === props.id);
      if (kegiatan) {
        setScopeKegiatan(kegiatan);
        setFormOpen(true);
        setKegiatanEdit(kegiatan);
        setTanggalAwal(tanggal ?? "");
      }
    }
  }, [canWrite, kegiatanList]);

  // Handle tambah dari toolbar
  const handleTambah = useCallback(() => {
    const tanggal = new Date().toLocaleDateString("sv-SE");
    setFormOpen(true);
    setKegiatanEdit(undefined);
    setTanggalAwal(tanggal);
    setScopeKegiatan(null);
  }, []);

  // Handle tambah dari panel
  const handleTambahDiPanel = useCallback(() => {
    setFormOpen(true);
    setKegiatanEdit(undefined);
    setTanggalAwal(panelTanggal);
    setScopeKegiatan(null);
    setPanelOpen(false);
  }, [panelTanggal]);

  // Handle edit dari panel
  const handleEditDiPanel = useCallback((kejadian: KejadianKegiatan) => {
    const kegiatan = kegiatanList.find((k) => k.id === kejadian.id);
    if (kegiatan) {
      setFormOpen(true);
      setKegiatanEdit({
        ...kegiatan,
        tanggal: kejadian.tanggal,
        jam_mulai: kejadian.jamMulai,
        jam_selesai: kejadian.jamSelesai,
      });
      setTanggalAwal(kejadian.tanggal);
      setScopeKegiatan(kegiatan);
    }
  }, [kegiatanList]);

  // Handle confirm delete
  const handleConfirmDelete = useCallback(async (scope: ScopeEdit = "semua") => {
    if (!deleteKegiatan) return;
    const hasil = await hapusKegiatan(deleteKegiatan.id, scope);
    if (hasil.berhasil) {
      handleSuccess();
    }
  }, [deleteKegiatan, handleSuccess]);

  return (
    <div className="flex gap-4 h-[calc(100vh-200px)] min-h-[600px]">
      {/* Kalender */}
      <div className="flex-1 bg-card rounded-lg border overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            {canWrite && (
              <Button onClick={handleTambah}>
                <Plus className="size-4 mr-1" />
                Tambah
              </Button>
            )}
          </div>
        </div>

        {/* FullCalendar */}
        <div className="flex-1 p-4 overflow-auto">
          <FullCalendarView
            key={refreshKey}
            events={events}
            onDateClick={handleDateClick}
            onEventClick={handleEventClick}
          />
        </div>
      </div>

      {/* Panel hari desktop */}
      {panelOpen && (
        <div className="hidden lg:block w-80 bg-card rounded-lg border shrink-0">
          <PanelHari
            tanggal={panelTanggal}
            kejadian={filterKejadianPerHari(events, panelTanggal)}
            onTambah={handleTambahDiPanel}
            onEdit={handleEditDiPanel}
            canWrite={canWrite}
          />
        </div>
      )}

      {/* Dialog panel mobile */}
      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        <DialogContent className="sm:max-w-[425px] p-0 max-h-[80vh]">
          <PanelHari
            tanggal={panelTanggal}
            kejadian={filterKejadianPerHari(events, panelTanggal)}
            onTambah={handleTambahDiPanel}
            onEdit={handleEditDiPanel}
            canWrite={canWrite}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog form */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <FormKegiatan
            kegiatan={kegiatanEdit}
            isEdit={!!kegiatanEdit}
            tanggalAwal={tanggalAwal}
            onCancel={() => setFormOpen(false)}
            onSuccess={handleSuccess}
            onPilihScope={
              scopeKegiatan?.berulang
                ? (keg, cb) => {
                    setScopeKegiatan(keg);
                    setScopeOpen(true);
                    (window as any).__scopeCallback = cb;
                  }
                : undefined
            }
          />
        </DialogContent>
      </Dialog>

      {/* Dialog scope */}
      <DialogScope
        open={scopeOpen}
        onOpenChange={setScopeOpen}
        nama={scopeKegiatan?.nama ?? ""}
        isBerulang={true}
        onScopeChange={(scope) => {
          const cb = (window as any).__scopeCallback;
          if (cb) cb(scope);
          setScopeOpen(false);
        }}
      />

      {/* Dialog delete */}
      {deleteKegiatan && (
        deleteKegiatan.berulang ? (
          <DialogScope
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            nama={deleteKegiatan.nama}
            isBerulang={true}
            onScopeChange={handleConfirmDelete}
          />
        ) : (
          <DeleteDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            kegiatan={deleteKegiatan}
            onSuccess={handleSuccess}
          />
        )
      )}
    </div>
  );
}
