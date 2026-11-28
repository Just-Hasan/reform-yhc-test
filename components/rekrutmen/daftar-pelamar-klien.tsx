"use client";

/**
 * Daftar pelamar dengan filter client-side.
 *
 * Semua filter (pencarian, status, lowongan) dan paginasi berjalan di
 * browser sehingga tidak ada navigasi atau query string yang berubah.
 */

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";

import { KartuPelamar } from "@/components/beranda/kartu-pelamar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LABEL_STATUS_LAMARAN } from "@/lib/status";
import type { BarisLamaran } from "@/lib/supabase/queries/lamaran";

const UKURAN_HALAMAN = 9;

interface DaftarPelamarKlienProps {
  lamaran: BarisLamaran[];
  daftarLowongan: { id: number; judul: string }[];
}

export function DaftarPelamarKlien({
  lamaran,
  daftarLowongan,
}: DaftarPelamarKlienProps) {
  const [pencarian, setPencarian] = useState("");
  const [status, setStatus] = useState("semua");
  const [lowonganId, setLowonganId] = useState("semua");
  const [halaman, setHalaman] = useState(1);

  const hasilFilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();

    return lamaran.filter((item) => {
      if (status !== "semua" && item.status !== status) return false;
      if (lowonganId !== "semua" && String(item.lowongan_id) !== lowonganId) {
        return false;
      }
      if (
        kata &&
        !item.nama.toLowerCase().includes(kata) &&
        !item.email.toLowerCase().includes(kata)
      ) {
        return false;
      }
      return true;
    });
  }, [lamaran, pencarian, status, lowonganId]);

  const totalHalaman = Math.max(1, Math.ceil(hasilFilter.length / UKURAN_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman);
  const dataHalaman = hasilFilter.slice(
    (halamanAman - 1) * UKURAN_HALAMAN,
    halamanAman * UKURAN_HALAMAN
  );

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari nama atau email pelamar..."
            value={pencarian}
            onChange={(event) => {
              setPencarian(event.target.value);
              setHalaman(1);
            }}
            className="px-9"
          />
          {pencarian && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-1 top-1/2 size-6 -translate-y-1/2"
              onClick={() => {
                setPencarian("");
                setHalaman(1);
              }}
            >
              <X className="size-3" />
            </Button>
          )}
        </div>

        <Select
          value={status}
          onValueChange={(nilai) => {
            if (!nilai) return;
            setStatus(nilai);
            setHalaman(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Semua status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua status</SelectItem>
            {Object.entries(LABEL_STATUS_LAMARAN).map(([nilai, label]) => (
              <SelectItem key={nilai} value={nilai}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={lowonganId}
          onValueChange={(nilai) => {
            if (!nilai) return;
            setLowonganId(nilai);
            setHalaman(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue placeholder="Semua lowongan" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="semua">Semua lowongan</SelectItem>
            {daftarLowongan.map((lowongan) => (
              <SelectItem key={lowongan.id} value={String(lowongan.id)}>
                {lowongan.judul}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Daftar */}
      {dataHalaman.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Inbox className="size-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">Tidak ada pelamar</p>
            <p className="text-sm text-muted-foreground">
              {lamaran.length === 0
                ? "Lamaran yang masuk akan tampil di sini."
                : "Tidak ada pelamar yang cocok dengan filter."}
            </p>
          </div>
        </div>
      ) : (
        <>
          <KartuPelamar pelamar={dataHalaman} />

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Menampilkan {dataHalaman.length} dari {hasilFilter.length} pelamar
            </p>
            {totalHalaman > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                  disabled={halamanAman <= 1}
                >
                  <ChevronLeft />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setHalaman((h) => Math.min(totalHalaman, h + 1))
                  }
                  disabled={halamanAman >= totalHalaman}
                >
                  Berikutnya
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
