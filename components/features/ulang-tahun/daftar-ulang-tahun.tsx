"use client";

/**
 * Komponen daftar ulang tahun karyawan (Table UI)
 */

import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UlangTahunActions } from "@/components/features/ulang-tahun/dialog-ulang-tahun";
import type { UlangTahun } from "@/lib/schemas/ulang-tahun";
import { Cake, Search } from "lucide-react";

interface DaftarUlangTahunProps {
  ulangTahun: UlangTahun[];
  onSuccess?: () => void;
}

type Urutan = "nama_asc" | "nama_desc" | "umur_asc" | "umur_desc";

const OPSI_URUTAN: { value: Urutan; label: string }[] = [
  { value: "nama_asc", label: "Nama A-Z" },
  { value: "nama_desc", label: "Nama Z-A" },
  { value: "umur_asc", label: "Umur Termuda" },
  { value: "umur_desc", label: "Umur Tertua" },
];

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

import { tanggalHariIniWita } from "@/lib/pengulangan/zona-waktu";

function formatTanggal(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  return `${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}`;
}

function hitungUsia(tanggalLahir: string): number {
  const [tahun, bulan, hari] = tanggalLahir.split("-").map(Number);
  const [tahunSekarang, bulanSekarang, hariSekarang] = tanggalHariIniWita()
    .split("-")
    .map(Number);
  let usia = tahunSekarang - tahun;
  const belumUlangTahun =
    bulanSekarang < bulan ||
    (bulanSekarang === bulan && hariSekarang < hari);
  if (belumUlangTahun) usia--;
  return usia;
}

export function DaftarUlangTahun({ ulangTahun, onSuccess }: DaftarUlangTahunProps) {
  const [pencarian, setPencarian] = useState("");
  const [urutkan, setUrutkan] = useState<Urutan>("nama_asc");

  const dataTerfilter = useMemo(() => {
    let hasil = [...ulangTahun];

    // Filter berdasarkan pencarian
    if (pencarian.trim()) {
      const cari = pencarian.toLowerCase();
      hasil = hasil.filter(
        (item) =>
          item.nama_karyawan.toLowerCase().includes(cari) ||
          item.jabatan?.toLowerCase().includes(cari) ||
          item.unit?.toLowerCase().includes(cari)
      );
    }

    // Sort
    hasil.sort((a, b) => {
      switch (urutkan) {
        case "nama_asc":
          return a.nama_karyawan.localeCompare(b.nama_karyawan);
        case "nama_desc":
          return b.nama_karyawan.localeCompare(a.nama_karyawan);
        case "umur_asc": // termuda dulu (tanggal lahir terbaru)
          return b.tanggal_lahir.localeCompare(a.tanggal_lahir);
        case "umur_desc": // tertua dulu (tanggal lahir terlama)
          return a.tanggal_lahir.localeCompare(b.tanggal_lahir);
        default:
          return 0;
      }
    });

    return hasil;
  }, [ulangTahun, pencarian, urutkan]);

  return (
    <div className="space-y-4">
      {/* Filter & Sort */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm ml-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama, jabatan, atau unit..."
            value={pencarian}
            onChange={(e) => setPencarian(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={urutkan} onValueChange={(value) => setUrutkan(value as Urutan)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Urutkan">
              {OPSI_URUTAN.find((o) => o.value === urutkan)?.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {OPSI_URUTAN.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {dataTerfilter.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-4">
            <Cake className="size-6 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground">
            {pencarian ? "Tidak ada hasil pencarian" : "Belum ada data ulang tahun"}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">No</TableHead>
              <TableHead>Nama Karyawan</TableHead>
              <TableHead>Jabatan</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Tanggal Lahir</TableHead>
              <TableHead className="text-right">Umur</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dataTerfilter.map((item, index) => {
              const usia = hitungUsia(item.tanggal_lahir);

              return (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{index + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="size-8 rounded-full bg-pink-100 flex items-center justify-center">
                        <Cake className="size-4 text-pink-600" />
                      </div>
                      <span>{item.nama_karyawan}</span>
                    </div>
                  </TableCell>
                  <TableCell>{item.jabatan || "-"}</TableCell>
                  <TableCell>{item.unit || "-"}</TableCell>
                  <TableCell>{formatTanggal(item.tanggal_lahir)}</TableCell>
                  <TableCell className="text-right">{usia} tahun</TableCell>
                  <TableCell className="text-right">
                    <UlangTahunActions ulangTahun={item} onSuccess={onSuccess} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}