"use client";

/**
 * Manajemen pengguna staf Human Capital.
 * Super Admin / HCM dapat mengubah peran staf dan mengatur izin akses modul Sesi Satu-Satu.
 */

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquareText,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  ubahAksesSesiPengguna,
  ubahPeranPengguna,
} from "@/lib/actions/pengguna";
import { formatTanggalSingkat } from "@/lib/tanggal";
import type { BarisPengguna } from "@/lib/supabase/queries/pengguna";
import { DialogTambahPengguna } from "./dialog-tambah-pengguna";

const LABEL_PERAN: Record<string, string> = {
  super_admin: "Super Admin",
  hcm: "HCM",
  karyawan: "Staf HR",
};

const LABEL_FILTER_PERAN: Record<string, string> = {
  semua: "Semua Peran",
  super_admin: "Super Admin",
  hcm: "HCM",
  karyawan: "Staf HR",
};

interface DaftarPenggunaProps {
  penggunaAwal: BarisPengguna[];
  sayaId: string;
  sayaPeran: "super_admin" | "hcm" | "karyawan";
}

export function DaftarPengguna({
  penggunaAwal,
  sayaId,
  sayaPeran,
}: DaftarPenggunaProps) {
  const router = useRouter();
  const [pengguna, setPengguna] = useState<BarisPengguna[]>(penggunaAwal);
  const [pencarian, setPencarian] = useState("");
  const [filterPeran, setFilterPeran] = useState("semua");
  const [dialogTambahBuka, setDialogTambahBuka] = useState(false);
  const [sedangUbahId, setSedangUbahId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handlePenggunaDitambah = (penggunaBaru: BarisPengguna) => {
    setPengguna((prev) => [
      penggunaBaru,
      ...prev.filter((u) => u.id !== penggunaBaru.id),
    ]);
    router.refresh();
  };

  const hasilFilter = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();
    return pengguna.filter((u) => {
      if (filterPeran !== "semua" && u.peran !== filterPeran) return false;
      if (
        kata &&
        !u.nama.toLowerCase().includes(kata) &&
        !(u.email?.toLowerCase().includes(kata) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [pengguna, pencarian, filterPeran]);

  const jumlahAdminHcm = pengguna.filter(
    (u) => u.peran === "super_admin" || u.peran === "hcm"
  ).length;
  const jumlahStaf = pengguna.filter((u) => u.peran === "karyawan").length;
  const jumlahAksesSesi = pengguna.filter(
    (u) =>
      u.peran === "super_admin" ||
      u.peran === "hcm" ||
      u.akses_sesi_satu_satu
  ).length;

  const handleToggleSesi = (user: BarisPengguna, aktif: boolean) => {
    const sebelumnya = user.akses_sesi_satu_satu;
    setPengguna((prev) =>
      prev.map((u) =>
        u.id === user.id ? { ...u, akses_sesi_satu_satu: aktif } : u
      )
    );
    setSedangUbahId(user.id);

    startTransition(async () => {
      const res = await ubahAksesSesiPengguna(user.id, aktif);
      setSedangUbahId(null);

      if (!res.berhasil) {
        setPengguna((prev) =>
          prev.map((u) =>
            u.id === user.id ? { ...u, akses_sesi_satu_satu: sebelumnya } : u
          )
        );
        toast.error(res.galat);
        return;
      }

      toast.success(res.pesan ?? "Akses Sesi Satu-Satu diperbarui.");
      router.refresh();
    });
  };

  const handleUbahPeran = (
    user: BarisPengguna,
    peranBaru: "karyawan" | "hcm" | "super_admin"
  ) => {
    if (peranBaru === user.peran) return;
    const sebelumnya = user.peran;

    setPengguna((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, peran: peranBaru } : u))
    );
    setSedangUbahId(user.id);

    startTransition(async () => {
      const res = await ubahPeranPengguna(user.id, peranBaru);
      setSedangUbahId(null);

      if (!res.berhasil) {
        setPengguna((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, peran: sebelumnya } : u))
        );
        toast.error(res.galat);
        return;
      }

      toast.success(res.pesan ?? "Peran pengguna diperbarui.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Total Staf Terdaftar</span>
              <Users className="size-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {pengguna.length}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {jumlahAdminHcm} Super Admin / HCM • {jumlahStaf} Staf HR
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Akses Rekrutmen</span>
              <Shield className="size-4 text-primary" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {jumlahAdminHcm}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Khusus Super Admin & HCM (Lowongan & Pelamar)
            </p>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              <span>Akses Sesi Satu-Satu</span>
              <MessageSquareText className="size-4 text-emerald-600 dark:text-emerald-400" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {jumlahAksesSesi}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Super Admin, HCM, dan staf HR yang diizinkan
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* Tabel Pengguna */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base">
              Daftar Pengguna & Hak Akses
            </CardTitle>
            <CardDescription>
              Semua staf HR dapat mengakses Pekerjaan, Follow Up, Kategori,
              Kegiatan, Ulang Tahun, dan Pengingat. Atur izin modul Sesi
              Satu-Satu dan peran di bawah ini.
            </CardDescription>
          </div>
          <Button
            type="button"
            className="shrink-0"
            onClick={() => setDialogTambahBuka(true)}
          >
            <UserPlus className="mr-1.5 size-4" />
            Tambah Karyawan
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Cari nama atau email staf..."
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

            <Select
              value={filterPeran}
              onValueChange={(v) => v && setFilterPeran(v)}
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue>
                  {(val: string | null) =>
                    val ? (LABEL_FILTER_PERAN[val] ?? val) : "Semua Peran"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(LABEL_FILTER_PERAN).map(([val, label]) => (
                  <SelectItem key={val} value={val}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tabel */}
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Peran</TableHead>
                  <TableHead>Akses Sesi Satu-Satu</TableHead>
                  <TableHead>Bergabung</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hasilFilter.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Tidak ada pengguna yang cocok.
                    </TableCell>
                  </TableRow>
                ) : (
                  hasilFilter.map((u) => {
                    const adalahSaya = u.id === sayaId;
                    const otomatisSesi =
                      u.peran === "super_admin" || u.peran === "hcm";
                    const bisaUbahPeran =
                      !adalahSaya &&
                      (sayaPeran === "super_admin" || u.peran !== "super_admin");
                    const sibuk = sedangUbahId === u.id;

                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-9">
                              {u.avatar_url && (
                                <AvatarImage
                                  src={u.avatar_url}
                                  alt={u.nama}
                                  className="object-cover"
                                />
                              )}
                              <AvatarFallback className="text-xs font-semibold">
                                {u.nama.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-medium">
                                  {u.nama}
                                </span>
                                {adalahSaya && (
                                  <Badge variant="outline" className="text-[10px]">
                                    Anda
                                  </Badge>
                                )}
                              </div>
                              {u.email && (
                                <p className="truncate text-xs text-muted-foreground">
                                  {u.email}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          {bisaUbahPeran ? (
                            <Select
                              value={u.peran}
                              disabled={sibuk}
                              onValueChange={(v) => {
                                if (!v) return;
                                handleUbahPeran(
                                  u,
                                  v as "karyawan" | "hcm" | "super_admin"
                                );
                              }}
                            >
                              <SelectTrigger className="w-[145px]">
                                <SelectValue>
                                  {(val: string | null) =>
                                    val ? (LABEL_PERAN[val] ?? val) : "Peran"
                                  }
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="karyawan">Staf HR</SelectItem>
                                <SelectItem value="hcm">HCM</SelectItem>
                                {sayaPeran === "super_admin" && (
                                  <SelectItem value="super_admin">
                                    Super Admin
                                  </SelectItem>
                                )}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="secondary">
                              {LABEL_PERAN[u.peran] ?? u.peran}
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Switch
                              checked={otomatisSesi || u.akses_sesi_satu_satu}
                              disabled={otomatisSesi || sibuk}
                              onCheckedChange={(checked) =>
                                handleToggleSesi(u, checked)
                              }
                              aria-label={`Akses Sesi Satu-Satu untuk ${u.nama}`}
                            />
                            <span className="text-xs text-muted-foreground">
                              {otomatisSesi
                                ? "Otomatis (Peran)"
                                : u.akses_sesi_satu_satu
                                  ? "Diizinkan"
                                  : "Tidak aktif"}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-xs text-muted-foreground">
                          {formatTanggalSingkat(u.dibuat_di)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <DialogTambahPengguna
        open={dialogTambahBuka}
        onOpenChange={setDialogTambahBuka}
        sayaPeran={sayaPeran}
        onBerhasil={handlePenggunaDitambah}
      />
    </div>
  );
}
