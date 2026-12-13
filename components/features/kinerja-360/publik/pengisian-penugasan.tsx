"use client";

/**
 * Alur Pengisian 1 Penugasan di Portal Publik 360°:
 * Layar 4 (Briefing) -> Layar 5 (1 Butir/Layar, ANTI AUTO-ADVANCE, Ragu di atas skala, Auto-save 700ms)
 * -> Layar 6 (Esai) -> Layar 7 (Review + Panel Butir Ragu) -> Layar 8 (Selesai).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Flag,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import type {
  JangkarSkala,
  JawabanMap,
  KelompokPenilai,
  ModeJawaban360,
  SnapshotTerbuka,
  TerbukaMap,
} from "@/lib/360/types";

export interface DataPenugasanPublik {
  penugasan: {
    id: string;
    kelompok: KelompokPenilai;
    label_kelompok: string;
    status: "belum" | "draf" | "terkirim";
    jawaban_json: JawabanMap;
    terbuka_json: TerbukaMap;
    butir_terisi: number;
    butir_wajib: number;
    dikirim_pada: string | null;
  };
  peserta: {
    id: string;
    nama: string;
    jabatan: string | null;
    unit_nama: string | null;
  };
  siklus: {
    id: string;
    nama: string;
    tautan_akhir: string;
    jendela_aktif: boolean;
    alasan_nonaktif: string | null;
    mode_jawaban: ModeJawaban360;
  };
  instrumen: {
    skala_min: number;
    skala_max: number;
    jangkar: JangkarSkala[];
    jumlah_dimensi: number;
    butir: Array<{
      id: string;
      kode: string;
      teks: string;
      dimensi_id: string;
      dimensi_kode: string;
      dimensi_nama: string;
      dimensi_prolog: string | null;
    }>;
    terbuka: SnapshotTerbuka[];
  };
}

type TahapPengisian = "briefing" | "butir" | "esai" | "review" | "selesai";

interface PengisianPenugasanProps {
  data: DataPenugasanPublik;
  onKembaliKeDaftar: () => void;
}

function namaDepan(namaLengkap: string): string {
  const kata = namaLengkap.trim().split(/\s+/);
  return kata[0] || namaLengkap;
}

export function PengisianPenugasan({
  data,
  onKembaliKeDaftar,
}: PengisianPenugasanProps) {
  const { penugasan, peserta, siklus, instrumen } = data;
  const sudahTerkirimAwal = penugasan.status === "terkirim";

  const [tahap, setTahap] = useState<TahapPengisian>(
    sudahTerkirimAwal ? "selesai" : "briefing"
  );
  const [indeksButir, setIndeksButir] = useState(0);
  const [jawaban, setJawaban] = useState<JawabanMap>(
    penugasan.jawaban_json ?? {}
  );
  const [terbuka, setTerbuka] = useState<TerbukaMap>(
    penugasan.terbuka_json ?? {}
  );
  const [statusSimpan, setStatusSimpan] = useState<
    "idle" | "menyimpan" | "tersimpan" | "gagal"
  >("idle");
  const [konfirmasiKirim, setKonfirmasiKirim] = useState(false);
  const [sedangKirim, setSedangKirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const terakhirDiubahRef = useRef(false);

  const totalButir = instrumen.butir.length;
  const butirSaatIni = instrumen.butir[indeksButir];

  // Skala dari skala_max turun ke skala_min
  const opsiSkala = useMemo(() => {
    const petaJangkar = new Map(instrumen.jangkar.map((j) => [j.nilai, j]));
    const arr: JangkarSkala[] = [];
    for (let v = instrumen.skala_max; v >= instrumen.skala_min; v--) {
      arr.push(
        petaJangkar.get(v) ?? { nilai: v, label: `Skala ${v}`, deskripsi: "" }
      );
    }
    return arr;
  }, [instrumen]);

  // Auto-save debounced 700ms (idempoten, kirim full state)
  const simpanDrafKeServer = useCallback(
    async (jwb: JawabanMap, trb: TerbukaMap) => {
      if (sudahTerkirimAwal || !siklus.jendela_aktif) return;
      setStatusSimpan("menyimpan");
      try {
        const res = await fetch(
          `/api/publik/360/penugasan/${penugasan.id}/draf`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jawaban_json: jwb, terbuka_json: trb }),
          }
        );
        if (!res.ok) {
          setStatusSimpan("gagal");
          return;
        }
        setStatusSimpan("tersimpan");
      } catch {
        setStatusSimpan("gagal");
      }
    },
    [penugasan.id, sudahTerkirimAwal, siklus.jendela_aktif]
  );

  useEffect(() => {
    if (!terakhirDiubahRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      simpanDrafKeServer(jawaban, terbuka);
    }, 700);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [jawaban, terbuka, simpanDrafKeServer]);

  const toggleRaguButir = (butirId: string, raguBaru: boolean) => {
    terakhirDiubahRef.current = true;
    setJawaban((prev) => {
      const lama = prev[butirId];
      if (!lama || lama.nilai === "NO") {
        // Izinkan menandai ragu SEBELUM memilih angka dengan state sementara?
        // Simpan flag ragu lokal pada state terpisah tidak diperlukan jika kita pantau:
        return prev;
      }
      return {
        ...prev,
        [butirId]: {
          nilai: lama.nilai,
          ...(raguBaru ? { ragu: true } : {}),
        },
      };
    });
  };

  // Simpan flag "ragu sebelum pilih angka" agar checkbox bisa dicentang sebelum maupun sesudah pilih angka!
  const [raguPraNilai, setRaguPraNilai] = useState<Record<string, boolean>>({});

  const cekRaguAktif = (butirId: string): boolean => {
    const jwb = jawaban[butirId];
    if (jwb && typeof jwb.nilai === "number") return Boolean(jwb.ragu);
    return Boolean(raguPraNilai[butirId]);
  };

  const handleToggleRagu = (butirId: string, checked: boolean) => {
    const jwb = jawaban[butirId];
    if (jwb && typeof jwb.nilai === "number") {
      toggleRaguButir(butirId, checked);
    } else {
      setRaguPraNilai((prev) => ({ ...prev, [butirId]: checked }));
    }
  };

  const handlePilihAngka = (butirId: string, nilai: number | "NO") => {
    terakhirDiubahRef.current = true;
    setJawaban((prev) => {
      if (nilai === "NO") {
        return { ...prev, [butirId]: { nilai: "NO" } };
      }
      const ragu =
        prev[butirId]?.ragu !== undefined
          ? Boolean(prev[butirId]?.ragu)
          : Boolean(raguPraNilai[butirId]);
      return {
        ...prev,
        [butirId]: {
          nilai,
          ...(ragu ? { ragu: true } : {}),
        },
      };
    });
  };

  const ubahTerbuka = (terbukaId: string, nilai: string) => {
    terakhirDiubahRef.current = true;
    setTerbuka((prev) => ({ ...prev, [terbukaId]: nilai }));
  };

  // Hitung ringkasan untuk Review
  const ringkasan = useMemo(() => {
    let terjawab = 0;
    let jumlahRagu = 0;
    let jumlahNo = 0;
    const angka: number[] = [];
    const butirRaguList: Array<{
      id: string;
      kode: string;
      teks: string;
      nilai: number;
      indeks: number;
    }> = [];
    const butirKosongList: Array<{
      id: string;
      kode: string;
      indeks: number;
    }> = [];

    instrumen.butir.forEach((b, idx) => {
      const j = jawaban[b.id];
      if (!j) {
        butirKosongList.push({ id: b.id, kode: b.kode, indeks: idx });
        return;
      }
      terjawab += 1;
      if (j.nilai === "NO") {
        jumlahNo += 1;
      } else if (typeof j.nilai === "number") {
        angka.push(j.nilai);
        if (j.ragu) {
          jumlahRagu += 1;
          butirRaguList.push({
            id: b.id,
            kode: b.kode,
            teks: b.teks,
            nilai: j.nilai,
            indeks: idx,
          });
        }
      }
    });

    const rataRata =
      angka.length > 0
        ? angka.reduce((a, b) => a + b, 0) / angka.length
        : null;

    return {
      terjawab,
      kosong: butirKosongList.length,
      jumlahRagu,
      jumlahNo,
      rataRata,
      butirRaguList,
      butirKosongList,
    };
  }, [instrumen.butir, jawaban]);

  const handleKirimPermanen = async () => {
    setSedangKirim(true);
    setGalatKirim(null);
    try {
      const res = await fetch(
        `/api/publik/360/penugasan/${penugasan.id}/kirim`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jawaban_json: jawaban, terbuka_json: terbuka }),
        }
      );
      const body = await res.json();

      if (!res.ok) {
        setKonfirmasiKirim(false);
        setGalatKirim(body.galat ?? "Gagal mengirim penilaian.");
        toast.error(body.galat ?? "Gagal mengirim penilaian.");
        if (
          body.butirKosongPertama &&
          typeof body.butirKosongPertama.indeks === "number"
        ) {
          setIndeksButir(body.butirKosongPertama.indeks);
          setTahap("butir");
        } else if (body.terbukaKosongPertama) {
          setTahap("esai");
        }
        return;
      }

      setKonfirmasiKirim(false);
      setTahap("selesai");
      toast.success("Penilaian berhasil dikirim!");
    } catch {
      toast.error("Koneksi terputus saat mengirim. Silakan coba lagi.");
    } finally {
      setSedangKirim(false);
    }
  };

  // Cek apakah butir saat ini adalah butir pertama dari dimensinya
  const adalahAwalDimensi =
    butirSaatIni &&
    (indeksButir === 0 ||
      instrumen.butir[indeksButir - 1]?.dimensi_id !== butirSaatIni.dimensi_id);

  // -------------------------------------------------------------------------
  // LAYAR 4: BRIEFING
  // -------------------------------------------------------------------------
  if (tahap === "briefing") {
    const indeksLanjut = Math.max(
      0,
      instrumen.butir.findIndex((b) => !jawaban[b.id])
    );

    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onKembaliKeDaftar}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Kembali ke Daftar
        </Button>

        <Card>
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              Kedudukan Anda: {penugasan.label_kelompok}
            </Badge>
            <CardTitle className="pt-1 text-xl">{peserta.nama}</CardTitle>
            <CardDescription>
              {peserta.jabatan ?? "Peserta Penilaian 360°"}
              {peserta.unit_nama ? ` • ${peserta.unit_nama}` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center text-xs">
              <div>
                <p className="text-muted-foreground">Total Butir</p>
                <p className="text-base font-bold">{totalButir}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Dimensi</p>
                <p className="text-base font-bold">{instrumen.jumlah_dimensi}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Batas Waktu</p>
                <p className="text-xs font-semibold pt-1">
                  {siklus.tautan_akhir}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 rounded-lg border p-3.5 text-sm">
              <p className="flex items-center gap-1.5 font-semibold text-primary">
                <ShieldCheck className="size-4 shrink-0" />
                Sebelum Anda Memulai
              </p>
              <ul className="space-y-2 pl-5 text-xs text-muted-foreground list-disc">
                <li>
                  <strong>Kerahasiaan Terjaga:</strong> Penilaian Anda
                  digabungkan secara agregat. Yang dinilai tidak dapat melihat
                  nama Anda maupun jawaban uraian Anda.
                </li>
                <li>
                  {siklus.mode_jawaban === "izinkan_no" ? (
                    <>
                      <strong>Pilihan N/O:</strong> Jika Anda benar-benar tidak
                      pernah mengamati suatu perilaku, pilih{" "}
                      <em>N/O — Tidak dapat mengamati</em> (tidak dihitung 0).
                    </>
                  ) : (
                    <>
                      <strong>Tanda &ldquo;Saya ragu&rdquo;:</strong> Setiap
                      butir wajib diisi angka. Jika pengamatan Anda terbatas,
                      centang <em>Saya ragu dengan angka ini</em> sebelum lanjut
                      — angkanya tetap dihitung dan membantu tim HC membaca data.
                    </>
                  )}
                </li>
                <li>
                  <strong>Simpan Otomatis:</strong> Progres Anda disimpan
                  otomatis setiap kali menjawab sehingga aman bila perlu jeda
                  dan dilanjutkan nanti.
                </li>
              </ul>
            </div>

            <Button
              type="button"
              className="h-11 w-full text-base"
              disabled={!siklus.jendela_aktif || totalButir === 0}
              onClick={() => {
                setIndeksButir(indeksLanjut >= 0 ? indeksLanjut : 0);
                setTahap("butir");
              }}
            >
              {Object.keys(jawaban).length > 0
                ? "Lanjutkan Pengisian"
                : "Mulai Menilai"}
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 5: 1 BUTIR PER LAYAR (ANTI AUTO-ADVANCE)
  // -------------------------------------------------------------------------
  if (tahap === "butir" && butirSaatIni) {
    const jwbSekarang = jawaban[butirSaatIni.id];
    const nilaiTerpilih = jwbSekarang?.nilai ?? null;
    const raguAktif = cekRaguAktif(butirSaatIni.id);
    const persen = Math.round(((indeksButir + 1) / totalButir) * 100);
    const subjek =
      penugasan.kelompok === "diri" ? "Saya" : namaDepan(peserta.nama);

    return (
      <div className="space-y-4">
        {/* Top bar progres & auto-save */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onKembaliKeDaftar}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Daftar
            </button>
            <span className="font-semibold tabular-nums">
              Butir {indeksButir + 1} dari {totalButir}
            </span>
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              {statusSimpan === "menyimpan" ? (
                <>
                  <CloudUpload className="size-3.5 animate-pulse text-primary" />
                  Menyimpan...
                </>
              ) : statusSimpan === "tersimpan" ? (
                <>
                  <Cloud className="size-3.5 text-emerald-600" />
                  Tersimpan
                </>
              ) : statusSimpan === "gagal" ? (
                <>
                  <AlertCircle className="size-3.5 text-destructive" />
                  Gagal simpan
                </>
              ) : (
                <span>Otomatis</span>
              )}
            </span>
          </div>
          <Progress value={persen} />
        </div>

        {/* Kartu Prolog Dimensi pada butir pertama dimensi */}
        {adalahAwalDimensi && butirSaatIni.dimensi_prolog && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs leading-relaxed">
            <p className="font-semibold text-primary">
              {butirSaatIni.dimensi_kode} — {butirSaatIni.dimensi_nama}
            </p>
            <p className="mt-1 text-muted-foreground">
              {butirSaatIni.dimensi_prolog}
            </p>
          </div>
        )}

        {/* Kartu Butir */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline" className="font-mono text-[11px]">
                {butirSaatIni.kode} • {butirSaatIni.dimensi_nama}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {peserta.nama}
              </span>
            </div>
            <CardTitle className="pt-2 text-lg leading-snug sm:text-xl">
              <span className="text-primary">{subjek}</span> {butirSaatIni.teks}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Toggle "Saya ragu" DI ATAS pilihan angka */}
            {siklus.mode_jawaban === "wajib_dengan_ragu" && (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-50/70 p-3.5 dark:bg-amber-950/20">
                <Checkbox
                  checked={raguAktif}
                  onCheckedChange={(val) =>
                    handleToggleRagu(butirSaatIni.id, Boolean(val))
                  }
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="text-sm font-medium text-foreground">
                    Saya ragu dengan angka ini
                  </span>
                  <p className="text-xs text-muted-foreground">
                    Pengamatan saya terhadap hal ini terbatas. Angkanya tetap
                    dihitung.
                  </p>
                </div>
              </label>
            )}

            {/* Pilihan Angka Skala (skala_max turun ke skala_min) */}
            <div className="space-y-2">
              {opsiSkala.map((opsi) => {
                const aktif = nilaiTerpilih === opsi.nilai;
                return (
                  <button
                    key={opsi.nilai}
                    type="button"
                    onClick={() => handlePilihAngka(butirSaatIni.id, opsi.nilai)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                      aktif
                        ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
                    }`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-base font-bold ${
                        aktif
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      }`}
                    >
                      {opsi.nilai}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{opsi.label}</p>
                      {opsi.deskripsi && (
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {opsi.deskripsi}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}

              {siklus.mode_jawaban === "izinkan_no" && (
                <button
                  type="button"
                  onClick={() => handlePilihAngka(butirSaatIni.id, "NO")}
                  className={`flex w-full items-center gap-3 rounded-xl border border-dashed p-3.5 text-left transition-all ${
                    nilaiTerpilih === "NO"
                      ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                      : "border-border hover:bg-muted/40"
                  }`}
                >
                  <span className="flex h-8 shrink-0 items-center justify-center rounded-lg bg-muted px-2 font-mono text-xs font-bold">
                    N/O
                  </span>
                  <div>
                    <p className="text-sm font-semibold">
                      Tidak dapat mengamati
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Dikeluarkan dari perhitungan rata-rata (tidak dihitung 0).
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Navigasi Eksplisit (ANTI AUTO-ADVANCE) */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 px-4"
                onClick={() => {
                  if (indeksButir === 0) setTahap("briefing");
                  else setIndeksButir((i) => i - 1);
                }}
              >
                <ArrowLeft className="mr-1.5 size-4" />
                Kembali
              </Button>

              <Button
                type="button"
                className="h-11 px-5"
                onClick={() => {
                  if (indeksButir < totalButir - 1) {
                    setIndeksButir((i) => i + 1);
                  } else if (instrumen.terbuka.length > 0) {
                    setTahap("esai");
                  } else {
                    setTahap("review");
                  }
                }}
              >
                {indeksButir < totalButir - 1
                  ? "Lanjut"
                  : instrumen.terbuka.length > 0
                    ? "Ke Pertanyaan Uraian"
                    : "Periksa Kembali"}
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 6: PERTANYAAN TERBUKA (ESAI)
  // -------------------------------------------------------------------------
  if (tahap === "esai") {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Umpan Balik Uraian untuk {peserta.nama}
            </CardTitle>
            <CardDescription>
              Tulis uraian yang spesifik dan konstruktif. Jawaban uraian hanya
              dibaca tim Human Capital secara anonim.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {instrumen.terbuka.map((t) => (
              <div key={t.id} className="space-y-1.5">
                <Label htmlFor={`esai-${t.id}`} className="text-sm font-medium">
                  {t.judul}
                  {t.wajib && <span className="ml-1 text-destructive">*</span>}
                </Label>
                <Textarea
                  id={`esai-${t.id}`}
                  rows={4}
                  className="text-base sm:text-sm"
                  placeholder={t.placeholder}
                  value={terbuka[t.id] ?? ""}
                  onChange={(e) => ubahTerbuka(t.id, e.target.value)}
                />
              </div>
            ))}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => {
                  setIndeksButir(Math.max(0, totalButir - 1));
                  setTahap("butir");
                }}
              >
                <ArrowLeft className="mr-1.5 size-4" />
                Kembali ke Butir
              </Button>
              <Button
                type="button"
                className="h-11"
                onClick={() => setTahap("review")}
              >
                Periksa Kembali
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 7: REVIEW SEBELUM KIRIM PERMANEN
  // -------------------------------------------------------------------------
  if (tahap === "review") {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Periksa Kembali Sebelum Mengirim
            </CardTitle>
            <CardDescription>
              Penilaian untuk <strong>{peserta.nama}</strong> (
              {penugasan.label_kelompok}). Klik baris mana pun untuk mengubah
              jawaban.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {galatKirim && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {galatKirim}
              </div>
            )}

            {/* Ringkasan Angka */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border p-2.5 text-center">
                <p className="text-[11px] text-muted-foreground">Terjawab</p>
                <p className="text-lg font-bold tabular-nums">
                  {ringkasan.terjawab}/{totalButir}
                </p>
              </div>
              <div className="rounded-lg border p-2.5 text-center">
                <p className="text-[11px] text-muted-foreground">Belum Diisi</p>
                <p
                  className={`text-lg font-bold tabular-nums ${
                    ringkasan.kosong > 0 ? "text-destructive" : "text-emerald-600"
                  }`}
                >
                  {ringkasan.kosong}
                </p>
              </div>
              <div className="rounded-lg border p-2.5 text-center">
                <p className="text-[11px] text-muted-foreground">
                  {siklus.mode_jawaban === "izinkan_no" ? "N/O" : "Ditandai Ragu"}
                </p>
                <p className="text-lg font-bold tabular-nums text-amber-600">
                  {siklus.mode_jawaban === "izinkan_no"
                    ? ringkasan.jumlahNo
                    : ringkasan.jumlahRagu}
                </p>
              </div>
              <div className="rounded-lg border p-2.5 text-center">
                <p className="text-[11px] text-muted-foreground">
                  Rata-rata Anda
                </p>
                <p className="text-lg font-bold tabular-nums">
                  {ringkasan.rataRata !== null
                    ? ringkasan.rataRata.toFixed(2)
                    : "—"}
                </p>
              </div>
            </div>

            {/* Panel Khusus Butir Ditandai Ragu */}
            {ringkasan.butirRaguList.length > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-50/70 p-3.5 dark:bg-amber-950/20">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Flag className="size-3.5" />
                  Butir yang Anda Tandai Ragu ({ringkasan.butirRaguList.length})
                  — klik untuk tinjau ulang
                </p>
                <div className="space-y-1.5">
                  {ringkasan.butirRaguList.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIndeksButir(item.indeks);
                        setTahap("butir");
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-left text-xs hover:ring-1 hover:ring-primary"
                    >
                      <span className="truncate">
                        <strong className="font-mono">{item.kode}</strong>{" "}
                        {item.teks}
                      </span>
                      <Badge variant="outline" className="shrink-0 font-mono">
                        Skor {item.nilai}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Daftar Lengkap Jawaban */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">
                Daftar Lengkap Jawaban Butir
              </p>
              <div className="max-h-72 divide-y overflow-y-auto rounded-lg border">
                {instrumen.butir.map((b, idx) => {
                  const j = jawaban[b.id];
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setIndeksButir(idx);
                        setTahap("butir");
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-xs hover:bg-muted/40"
                    >
                      <span className="min-w-0 truncate">
                        <strong className="mr-1.5 font-mono text-primary">
                          {b.kode}
                        </strong>
                        {b.teks}
                      </span>
                      {!j ? (
                        <Badge variant="destructive" className="shrink-0 text-[10px]">
                          Kosong
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="shrink-0 font-mono">
                          {j.nilai}
                          {j.ragu ? " ?" : ""}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ringkasan Uraian */}
            {instrumen.terbuka.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Jawaban Uraian
                  </p>
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() => setTahap("esai")}
                  >
                    Ubah Uraian
                  </button>
                </div>
                <div className="space-y-2 rounded-lg border p-3 text-xs">
                  {instrumen.terbuka.map((t) => {
                    const isi = (terbuka[t.id] ?? "").trim();
                    return (
                      <div key={t.id}>
                        <p className="font-semibold">
                          {t.judul}
                          {t.wajib && !isi && (
                            <span className="ml-1.5 text-destructive">
                              (Wajib diisi)
                            </span>
                          )}
                        </p>
                        <p className="whitespace-pre-line text-muted-foreground">
                          {isi || "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() =>
                  setTahap(instrumen.terbuka.length > 0 ? "esai" : "butir")
                }
              >
                <ArrowLeft className="mr-1.5 size-4" />
                Kembali
              </Button>
              <Button
                type="button"
                className="h-11 px-6"
                disabled={!siklus.jendela_aktif || sedangKirim}
                onClick={() => setKonfirmasiKirim(true)}
              >
                <Send className="mr-1.5 size-4" />
                Kirim Penilaian
              </Button>
            </div>
          </CardContent>
        </Card>

        <AlertDialog open={konfirmasiKirim} onOpenChange={setKonfirmasiKirim}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Kirim Penilaian Permanen?</AlertDialogTitle>
              <AlertDialogDescription>
                Setelah dikirim, penilaian untuk <strong>{peserta.nama}</strong>{" "}
                dikunci dan tidak dapat diubah sendiri (hanya tim Human Capital
                yang dapat membuka kunci atas permintaan resmi).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={sedangKirim}>
                Periksa Lagi
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={sedangKirim}
                onClick={(e) => {
                  e.preventDefault();
                  handleKirimPermanen();
                }}
              >
                {sedangKirim ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  "Ya, Kirim Sekarang"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // LAYAR 8: SELESAI
  // -------------------------------------------------------------------------
  return (
    <Card className="text-center">
      <CardContent className="flex flex-col items-center gap-4 py-10">
        <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
          <CheckCircle2 className="size-8" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold">Penilaian Terkirim!</h2>
          <p className="text-sm text-muted-foreground">
            Terima kasih atas umpan balik objektif Anda untuk{" "}
            <strong className="text-foreground">{peserta.nama}</strong>.
          </p>
        </div>
        <Button
          type="button"
          className="h-11 px-6"
          onClick={onKembaliKeDaftar}
        >
          Nilai Orang Berikutnya
          <ArrowRight className="ml-1.5 size-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
