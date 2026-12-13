"use client";

/**
 * Portal Responden Publik 360° (/360/[token]):
 * - Layar 1: Masuk Email
 * - Layar 2: Verifikasi OTP 6 Digit (support paste 6 digit, cooldown 60 detik)
 * - Layar 3: Daftar Orang yang Dinilai + Kartu Laporan Versi Peserta (jika dibuka)
 * - Delegasi ke `PengisianPenugasan` untuk Layar 4–8
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type { ParticipantReportDTO } from "@/lib/360/calculator";
import {
  PengisianPenugasan,
  type DataPenugasanPublik,
} from "./pengisian-penugasan";

interface InfoSiklusPublik {
  nama: string;
  status: string;
  tautan_mulai: string;
  tautan_akhir: string;
  jendela_aktif: boolean;
  alasan_nonaktif: string | null;
  hasil_dibuka: boolean;
}

interface DataMeResponse {
  terautentikasi: boolean;
  siklus: {
    id: string;
    nama: string;
    status: string;
    tautan_mulai: string;
    tautan_akhir: string;
    hasil_dibuka: boolean;
    jendela_aktif: boolean;
    alasan_nonaktif: string | null;
  };
  penilai: {
    id: string;
    nama: string;
    email: string;
    unit_nama: string | null;
  };
  penugasan: Array<{
    id: string;
    peserta_id: string;
    kelompok: string;
    label_kelompok: string;
    status: "belum" | "draf" | "terkirim";
    butir_terisi: number;
    butir_wajib: number;
    dikirim_pada: string | null;
    peserta: {
      id: string;
      nama: string;
      jabatan: string | null;
      unit_nama: string | null;
    };
  }>;
  bisa_lihat_hasil: boolean;
}

interface Portal360ClientProps {
  token: string;
  siklusInfo: InfoSiklusPublik;
}

export function Portal360Client({ token, siklusInfo }: Portal360ClientProps) {
  const [memuatSesi, setMemuatSesi] = useState(true);
  const [dataMe, setDataMe] = useState<DataMeResponse | null>(null);

  // Layar 1 & 2 (Auth OTP)
  const [langkahAuth, setLangkahAuth] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [digitOtp, setDigitOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [cooldown, setCooldown] = useState(0);
  const [sibukAuth, setSibukAuth] = useState(false);
  const [galatAuth, setGalatAuth] = useState<string | null>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Layar Pengisian Penugasan aktif
  const [penugasanAktif, setPenugasanAktif] =
    useState<DataPenugasanPublik | null>(null);
  const [memuatPenugasanId, setMemuatPenugasanId] = useState<string | null>(
    null
  );

  // Layar Hasil Versi Peserta
  const [laporanSaya, setLaporanSaya] = useState<{
    siklus_nama: string;
    laporan: ParticipantReportDTO;
  } | null>(null);
  const [memuatLaporan, setMemuatLaporan] = useState(false);

  const muatSesiMe = useCallback(async () => {
    setMemuatSesi(true);
    try {
      const res = await fetch(
        `/api/publik/360/me?token=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setDataMe(null);
        return;
      }
      const json = (await res.json()) as DataMeResponse;
      if (json.terautentikasi) {
        setDataMe(json);
      } else {
        setDataMe(null);
      }
    } catch {
      setDataMe(null);
    } finally {
      setMemuatSesi(false);
    }
  }, [token]);

  useEffect(() => {
    let dibatalkan = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/publik/360/me?token=${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );
        if (dibatalkan) return;
        if (!res.ok) {
          setDataMe(null);
          return;
        }
        const json = (await res.json()) as DataMeResponse;
        if (!dibatalkan) {
          setDataMe(json.terautentikasi ? json : null);
        }
      } catch {
        if (!dibatalkan) setDataMe(null);
      } finally {
        if (!dibatalkan) setMemuatSesi(false);
      }
    })();
    return () => {
      dibatalkan = true;
    };
  }, [token]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setGalatAuth(null);
    setSibukAuth(true);
    try {
      const res = await fetch("/api/publik/360/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email: email.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setGalatAuth(json.galat ?? "Gagal mengirim kode verifikasi.");
        if (typeof json.sisaDetik === "number") setCooldown(json.sisaDetik);
        return;
      }
      setLangkahAuth("otp");
      setDigitOtp(["", "", "", "", "", ""]);
      setCooldown(json.cooldownDetik ?? 60);
      toast.success(json.pesan ?? "Kode verifikasi dikirim ke email Anda.");
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch {
      setGalatAuth("Gagal menghubungi server. Periksa koneksi internet Anda.");
    } finally {
      setSibukAuth(false);
    }
  };

  const handleVerifyOtp = async (kodeLengkap?: string) => {
    const kode = kodeLengkap ?? digitOtp.join("");
    if (kode.length !== 6) {
      setGalatAuth("Masukkan 6 digit kode verifikasi.");
      return;
    }
    setGalatAuth(null);
    setSibukAuth(true);
    try {
      const res = await fetch("/api/publik/360/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          email: email.trim().toLowerCase(),
          kode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setGalatAuth(json.galat ?? "Kode verifikasi salah.");
        return;
      }
      toast.success("Verifikasi berhasil!");
      await muatSesiMe();
    } catch {
      setGalatAuth("Gagal memverifikasi kode. Coba lagi.");
    } finally {
      setSibukAuth(false);
    }
  };

  const handleInputDigit = (idx: number, val: string) => {
    const hanyaAngka = val.replace(/\D/g, "");
    if (hanyaAngka.length > 1) {
      // Support paste 6 digit sekaligus
      const potong = hanyaAngka.slice(0, 6).split("");
      const baru = ["", "", "", "", "", ""];
      potong.forEach((d, i) => {
        baru[i] = d;
      });
      setDigitOtp(baru);
      const nextFocus = Math.min(5, potong.length);
      otpRefs.current[nextFocus]?.focus();
      if (potong.length === 6) {
        handleVerifyOtp(baru.join(""));
      }
      return;
    }

    const baru = [...digitOtp];
    baru[idx] = hanyaAngka;
    setDigitOtp(baru);
    if (hanyaAngka && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDownOtp = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !digitOtp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/publik/360/logout", { method: "POST" });
    setDataMe(null);
    setPenugasanAktif(null);
    setLaporanSaya(null);
    setLangkahAuth("email");
    toast.success("Anda telah keluar dari portal.");
  };

  const handleBukaPenugasan = async (penugasanId: string) => {
    setMemuatPenugasanId(penugasanId);
    try {
      const res = await fetch(`/api/publik/360/penugasan/${penugasanId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.galat ?? "Gagal memuat formulir penilaian.");
        if (res.status === 401) setDataMe(null);
        return;
      }
      setPenugasanAktif(json as DataPenugasanPublik);
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setMemuatPenugasanId(null);
    }
  };

  const handleBukaLaporanSaya = async () => {
    setMemuatLaporan(true);
    try {
      const res = await fetch("/api/publik/360/hasil-saya", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.galat ?? "Laporan hasil belum tersedia.");
        return;
      }
      setLaporanSaya(json);
    } catch {
      toast.error("Gagal memuat laporan hasil.");
    } finally {
      setMemuatLaporan(false);
    }
  };

  if (memuatSesi) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-muted-foreground">
        <Loader2 className="size-6 animate-spin text-primary" />
        Memeriksa sesi verifikasi...
      </div>
    );
  }

  // Sedang mengisi 1 penugasan (Layar 4–8)
  if (penugasanAktif) {
    return (
      <PengisianPenugasan
        data={penugasanAktif}
        onKembaliKeDaftar={async () => {
          setPenugasanAktif(null);
          await muatSesiMe();
        }}
      />
    );
  }

  // Sedang melihat Laporan Versi Peserta (jika hasil_dibuka = true)
  if (laporanSaya) {
    const lap = laporanSaya.laporan;
    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setLaporanSaya(null)}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Kembali ke Daftar
        </Button>

        <Card>
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              Laporan 360° • Versi Peserta
            </Badge>
            <CardTitle className="pt-1 text-xl">{lap.peserta.nama}</CardTitle>
            <CardDescription>{laporanSaya.siklus_nama}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg border p-3">
                <p className="text-[11px] text-muted-foreground">Skor 360°</p>
                <p className="text-2xl font-bold text-primary tabular-nums">
                  {lap.skor_360?.toFixed(2) ?? "—"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-[11px] text-muted-foreground">Diri Sendiri</p>
                <p className="text-2xl font-bold tabular-nums">
                  {lap.skor_diri?.toFixed(2) ?? "—"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-[11px] text-muted-foreground">Selisih</p>
                <p className="text-2xl font-bold tabular-nums">
                  {lap.selisih_total !== null
                    ? `${lap.selisih_total >= 0 ? "+" : ""}${lap.selisih_total.toFixed(2)}`
                    : "—"}
                </p>
              </div>
            </div>

            {/* Ringkasan Kelompok (Terlebur & Tersamarkan < min_anonimitas) */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Skor per Kelompok Penilai
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {lap.kolom_kelompok.map((k) => (
                  <div key={k.kunci} className="rounded-lg border p-3 text-xs">
                    <p className="font-medium">{k.label}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {k.disamarkan
                        ? "Disamarkan"
                        : k.skor !== null
                          ? k.skor.toFixed(2)
                          : "—"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {k.disamarkan
                        ? `Pengisi < ${lap.min_anonimitas} (menjaga anonimitas)`
                        : `${k.jumlah_penilai_terkirim} pengisi`}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Skor per Dimensi */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Skor per Dimensi
              </p>
              <div className="divide-y rounded-lg border">
                {lap.dimensi.map((d) => (
                  <div
                    key={d.dimensi_id}
                    className="flex items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div>
                      <span className="mr-1.5 font-mono font-semibold text-primary">
                        {d.kode}
                      </span>
                      <span className="font-medium">{d.nama}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 tabular-nums">
                      <span className="font-bold text-primary">
                        {d.skor_360?.toFixed(2) ?? "—"}
                      </span>
                      <span className="text-muted-foreground">
                        Diri: {d.skor_diri?.toFixed(2) ?? "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 3: DAFTAR ORANG YANG DINILAI (SUDAH TERVERIFIKASI OTP)
  // -------------------------------------------------------------------------
  if (dataMe) {
    const selesai = dataMe.penugasan.filter(
      (p) => p.status === "terkirim"
    ).length;
    const total = dataMe.penugasan.length;
    const persen = total > 0 ? Math.round((selesai / total) * 100) : 0;

    return (
      <div className="space-y-5">
        {/* Header Penilai */}
        <Card>
          <CardContent className="space-y-4 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {dataMe.siklus.nama}
                </p>
                <h1 className="text-xl font-bold">Halo, {dataMe.penilai.nama}</h1>
                <p className="text-xs text-muted-foreground">
                  {dataMe.penilai.email}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleLogout}
              >
                <LogOut className="mr-1 size-3.5" />
                Keluar
              </Button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Clock className="size-3.5" />
                  Tenggat: {dataMe.siklus.tautan_akhir} (WITA)
                </span>
                <span className="font-semibold tabular-nums">
                  {selesai}/{total} selesai
                </span>
              </div>
              <Progress value={persen} />
            </div>

            {!dataMe.siklus.jendela_aktif && dataMe.siklus.alasan_nonaktif && (
              <Alert>
                <AlertTitle>Jendela Pengisian Ditutup</AlertTitle>
                <AlertDescription>
                  {dataMe.siklus.alasan_nonaktif}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Kartu Hasil Peserta (jika hasil_dibuka = true) */}
        {dataMe.bisa_lihat_hasil && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Award className="mt-0.5 size-6 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">
                    Laporan 360° Anda Sudah Dibuka
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Lihat ringkasan skor agregat dan perbandingan persepsi Anda.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={memuatLaporan}
                onClick={handleBukaLaporanSaya}
              >
                {memuatLaporan ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : null}
                Lihat Laporan Saya
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Kartu per Peserta */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Daftar Orang yang Perlu Anda Nilai ({total})
          </h2>

          {dataMe.penugasan.map((pg) => {
            const sedangMuat = memuatPenugasanId === pg.id;
            return (
              <Card key={pg.id}>
                <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{pg.peserta.nama}</span>
                      <Badge variant="outline" className="text-[11px]">
                        {pg.label_kelompok}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {pg.peserta.jabatan ?? "Peserta"}
                      {pg.peserta.unit_nama ? ` • ${pg.peserta.unit_nama}` : ""}
                    </p>
                    <div className="pt-0.5">
                      {pg.status === "terkirim" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          Terkirim
                        </span>
                      ) : pg.status === "draf" ? (
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                          Draf • {pg.butir_terisi}/{pg.butir_wajib} butir
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Belum mulai ({pg.butir_wajib} butir)
                        </span>
                      )}
                    </div>
                  </div>

                  {pg.status === "terkirim" ? (
                    <Badge variant="secondary" className="w-fit">
                      Selesai ✓
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      className="h-10 w-full sm:w-auto"
                      disabled={!dataMe.siklus.jendela_aktif || sedangMuat}
                      onClick={() => handleBukaPenugasan(pg.id)}
                    >
                      {sedangMuat ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : null}
                      {pg.status === "draf" ? "Lanjutkan" : "Mulai Menilai"}
                      <ArrowRight className="ml-1.5 size-4" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 1 & 2: MASUK EMAIL & VERIFIKASI OTP 6 DIGIT
  // -------------------------------------------------------------------------
  const bolehMasuk =
    siklusInfo.jendela_aktif ||
    (siklusInfo.hasil_dibuka &&
      ["berjalan", "terkunci", "selesai"].includes(siklusInfo.status));

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader className="space-y-1.5">
        <Badge variant="secondary" className="w-fit text-[11px]">
          Penilaian Umpan Balik 360°
        </Badge>
        <CardTitle className="text-xl leading-snug">{siklusInfo.nama}</CardTitle>
        <CardDescription>
          Akses tanpa akun aplikasi. Masukkan alamat email Anda yang terdaftar
          untuk menerima kode verifikasi 6 digit.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!bolehMasuk && siklusInfo.alasan_nonaktif ? (
          <Alert>
            <AlertTitle>Tautan Tidak Aktif</AlertTitle>
            <AlertDescription>{siklusInfo.alasan_nonaktif}</AlertDescription>
          </Alert>
        ) : langkahAuth === "email" ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            {galatAuth && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {galatAuth}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="portal-email">Alamat Email Anda</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="portal-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="nama@hasnurcentre.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sibukAuth}
                  className="h-11 pl-9 text-base"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              className="h-11 w-full text-base"
              disabled={sibukAuth || !email.trim()}
            >
              {sibukAuth ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Mengirim Kode...
                </>
              ) : (
                <>
                  Kirim Kode Verifikasi
                  <ArrowRight className="ml-1.5 size-4" />
                </>
              )}
            </Button>

            <p className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-[11px] text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              Kode OTP 6 digit memastikan hanya pemilik email yang sah yang
              dapat mengakses dan mengirim penilaian.
            </p>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 p-3 text-xs">
              Kode 6 digit dikirim ke{" "}
              <strong className="text-foreground">{email.trim()}</strong>.
              Berlaku 10 menit.
            </div>

            {galatAuth && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {galatAuth}
              </div>
            )}

            <div className="space-y-2">
              <Label>Masukkan 6 Digit Kode Verifikasi</Label>
              <div className="grid grid-cols-6 gap-2">
                {digitOtp.map((d, idx) => (
                  <Input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? "one-time-code" : "off"}
                    maxLength={6}
                    value={d}
                    onChange={(e) => handleInputDigit(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDownOtp(idx, e)}
                    disabled={sibukAuth}
                    className="h-12 text-center font-mono text-lg font-bold"
                  />
                ))}
              </div>
            </div>

            <Button
              type="button"
              className="h-11 w-full text-base"
              disabled={sibukAuth || digitOtp.join("").length !== 6}
              onClick={() => handleVerifyOtp()}
            >
              {sibukAuth ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  <KeyRound className="mr-1.5 size-4" />
                  Verifikasi & Masuk
                </>
              )}
            </Button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setLangkahAuth("email");
                  setGalatAuth(null);
                }}
              >
                Ganti Email
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || sibukAuth}
                onClick={() => handleRequestOtp()}
                className="font-medium text-primary disabled:text-muted-foreground"
              >
                {cooldown > 0
                  ? `Kirim ulang (${cooldown}d)`
                  : "Kirim Ulang Kode"}
              </button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
