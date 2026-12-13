"use client";

/**
 * Dialog Tambah Karyawan / Staf HR baru.
 * Super Admin / HCM mengisi nama, email, peran, izin Sesi Satu-Satu,
 * dan password awal; akun langsung aktif tanpa konfirmasi email.
 */

import { useState, useTransition } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { tambahPengguna } from "@/lib/actions/pengguna";
import type { BarisPengguna } from "@/lib/supabase/queries/pengguna";

const LABEL_PERAN: Record<string, string> = {
  karyawan: "Staf HR",
  hcm: "HCM",
  super_admin: "Super Admin",
};

function buatPasswordAcak(panjang = 12): string {
  const hurufBesar = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const hurufKecil = "abcdefghijkmnopqrstuvwxyz";
  const angka = "23456789";
  const simbol = "!@#$%";
  const semua = hurufBesar + hurufKecil + angka + simbol;

  const wajib = [
    hurufBesar[Math.floor(Math.random() * hurufBesar.length)],
    hurufKecil[Math.floor(Math.random() * hurufKecil.length)],
    angka[Math.floor(Math.random() * angka.length)],
    simbol[Math.floor(Math.random() * simbol.length)],
  ];

  const sisa: string[] = [];
  const bytes = new Uint32Array(Math.max(0, panjang - wajib.length));
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      sisa.push(semua[bytes[i] % semua.length]);
    }
  } else {
    for (let i = 0; i < panjang - wajib.length; i++) {
      sisa.push(semua[Math.floor(Math.random() * semua.length)]);
    }
  }

  const gabung = [...wajib, ...sisa];
  for (let i = gabung.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [gabung[i], gabung[j]] = [gabung[j], gabung[i]];
  }
  return gabung.join("");
}

interface KredensialBaru {
  nama: string;
  email: string;
  password: string;
  peran: "karyawan" | "hcm" | "super_admin";
}

interface DialogTambahPenggunaProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sayaPeran: "super_admin" | "hcm" | "karyawan";
  onBerhasil: (penggunaBaru: BarisPengguna) => void;
}

export function DialogTambahPengguna({
  open,
  onOpenChange,
  sayaPeran,
  onBerhasil,
}: DialogTambahPenggunaProps) {
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [peran, setPeran] = useState<"karyawan" | "hcm" | "super_admin">(
    "karyawan"
  );
  const [aksesSesi, setAksesSesi] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kredensialTersimpan, setKredensialTersimpan] =
    useState<KredensialBaru | null>(null);
  const [tersalin, setTersalin] = useState(false);
  const [sedangKirim, startTransition] = useTransition();

  const otomatisSesi = peran === "super_admin" || peran === "hcm";

  const resetForm = () => {
    setNama("");
    setEmail("");
    setPassword("");
    setLihatPassword(false);
    setPeran("karyawan");
    setAksesSesi(false);
    setGalat(null);
    setKredensialTersimpan(null);
    setTersalin(false);
  };

  const handleOpenChange = (buka: boolean) => {
    if (!buka && sedangKirim) return;
    if (!buka) {
      resetForm();
    }
    onOpenChange(buka);
  };

  const handleBuatPassword = () => {
    setPassword(buatPasswordAcak(12));
    setLihatPassword(true);
    setGalat(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGalat(null);

    const namaBersih = nama.trim();
    const emailBersih = email.trim().toLowerCase();

    if (namaBersih.length < 2) {
      setGalat("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!emailBersih || !emailBersih.includes("@")) {
      setGalat("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 8) {
      setGalat("Password awal minimal 8 karakter.");
      return;
    }

    startTransition(async () => {
      const hasil = await tambahPengguna({
        nama: namaBersih,
        email: emailBersih,
        password,
        peran,
        akses_sesi_satu_satu: otomatisSesi ? false : aksesSesi,
      });

      if (!hasil.berhasil) {
        setGalat(hasil.galat);
        toast.error(hasil.galat);
        return;
      }

      toast.success(hasil.pesan ?? `Akun ${namaBersih} berhasil dibuat.`);

      if (hasil.data) {
        onBerhasil(hasil.data);
      }

      setKredensialTersimpan({
        nama: namaBersih,
        email: emailBersih,
        password,
        peran,
      });
    });
  };

  const handleSalinKredensial = async () => {
    if (!kredensialTersimpan) return;
    const urlLogin =
      typeof window !== "undefined"
        ? `${window.location.origin}/login`
        : "/login";
    const teks = [
      `Halo ${kredensialTersimpan.nama}, akun Re:Form Anda sudah aktif:`,
      `Tautan Login: ${urlLogin}`,
      `Email: ${kredensialTersimpan.email}`,
      `Password Awal: ${kredensialTersimpan.password}`,
      `Peran: ${LABEL_PERAN[kredensialTersimpan.peran] ?? kredensialTersimpan.peran}`,
      ``,
      `Silakan login dan segera ubah password Anda di halaman Profil Saya.`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(teks);
      setTersalin(true);
      toast.success("Info login berhasil disalin ke clipboard.");
      setTimeout(() => setTersalin(false), 2500);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        {kredensialTersimpan ? (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-5 shrink-0" />
                <DialogTitle>Akun Karyawan Berhasil Dibuat</DialogTitle>
              </div>
              <DialogDescription>
                Akun langsung aktif dan siap digunakan untuk masuk. Salin info
                login di bawah ini untuk dikirimkan kepada{" "}
                <span className="font-medium text-foreground">
                  {kredensialTersimpan.nama}
                </span>
                .
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2.5 rounded-lg border bg-muted/40 p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Nama</span>
                <span className="font-medium">{kredensialTersimpan.nama}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Email</span>
                <span className="font-mono text-xs">
                  {kredensialTersimpan.email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Password Awal
                </span>
                <span className="rounded bg-background px-2 py-0.5 font-mono text-xs ring-1 ring-border">
                  {kredensialTersimpan.password}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Peran</span>
                <span className="font-medium">
                  {LABEL_PERAN[kredensialTersimpan.peran] ??
                    kredensialTersimpan.peran}
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={handleSalinKredensial}
            >
              {tersalin ? (
                <>
                  <Check className="mr-1.5 size-4 text-emerald-600 dark:text-emerald-400" />
                  Info Login Tersalin
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 size-4" />
                  Salin Info Login
                </>
              )}
            </Button>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
              >
                <UserPlus className="mr-1.5 size-4" />
                Tambah Lagi
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Selesai
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Tambah Karyawan Baru</DialogTitle>
              <DialogDescription>
                Buat akun baru untuk staf Human Capital. Akun akan langsung
                aktif dan dapat digunakan untuk login.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              {galat && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {galat}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="tambah-nama">Nama Lengkap</Label>
                <Input
                  id="tambah-nama"
                  placeholder="Contoh: Siti Khadijah"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  disabled={sedangKirim}
                  autoComplete="off"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tambah-email">Email Kerja</Label>
                <Input
                  id="tambah-email"
                  type="email"
                  placeholder="nama@hasnurcentre.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sedangKirim}
                  autoComplete="off"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="tambah-password">Password Awal</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 px-2 text-xs text-primary"
                    onClick={handleBuatPassword}
                    disabled={sedangKirim}
                  >
                    <RefreshCw className="mr-1 size-3" />
                    Buat Acak
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    id="tambah-password"
                    type={lihatPassword ? "text" : "password"}
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={sedangKirim}
                    autoComplete="new-password"
                    className="pr-10"
                    required
                    minLength={8}
                  />
                  <button
                    type="button"
                    onClick={() => setLihatPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={
                      lihatPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                  >
                    {lihatPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Karyawan dapat mengganti password ini kapan saja di menu
                  Profil Saya.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tambah-peran">Peran</Label>
                <Select
                  value={peran}
                  disabled={sedangKirim}
                  onValueChange={(v) => {
                    if (!v) return;
                    setPeran(v as "karyawan" | "hcm" | "super_admin");
                  }}
                >
                  <SelectTrigger id="tambah-peran" className="w-full">
                    <SelectValue>
                      {(val: string | null) =>
                        val ? (LABEL_PERAN[val] ?? val) : "Pilih Peran"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="karyawan">Staf HR</SelectItem>
                    <SelectItem value="hcm">HCM</SelectItem>
                    {sayaPeran === "super_admin" && (
                      <SelectItem value="super_admin">Super Admin</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  {peran === "karyawan"
                    ? "Dapat mengakses Pekerjaan, Follow Up, Kategori, Kegiatan, Ulang Tahun, dan Pengingat."
                    : "Memiliki akses penuh ke Rekrutmen (Lowongan & Pelamar) serta Sesi Satu-Satu."}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="tambah-akses-sesi"
                    className="text-sm font-medium"
                  >
                    Izin Akses Sesi Satu-Satu
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {otomatisSesi
                      ? "Otomatis aktif untuk peran HCM & Super Admin."
                      : "Izinkan staf HR ini mengakses modul Sesi Satu-Satu."}
                  </p>
                </div>
                <Switch
                  id="tambah-akses-sesi"
                  checked={otomatisSesi || aksesSesi}
                  disabled={otomatisSesi || sedangKirim}
                  onCheckedChange={setAksesSesi}
                />
              </div>

              <DialogFooter className="gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={sedangKirim}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={sedangKirim}>
                  {sedangKirim ? (
                    <>
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <UserPlus className="mr-1.5 size-4" />
                      Simpan Karyawan
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
