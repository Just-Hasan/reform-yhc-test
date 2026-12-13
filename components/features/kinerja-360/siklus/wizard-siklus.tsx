"use client";

/**
 * Wizard 4 Langkah Pembuatan & Deploy Siklus Penilaian 360°.
 * Menggunakan `components/reui/stepper.tsx`.
 */

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  Plus,
  Rocket,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperPanel,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/components/reui/stepper";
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
import {
  Dialog,
  DialogContent,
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
import {
  buatSiklus360Lengkap,
  kirimEmailSiklus360,
} from "@/lib/actions/kinerja-360-siklus";
import {
  DEFAULT_BOBOT_KELOMPOK,
  DEFAULT_KEBIJAKAN_360,
  KELOMPOK_ORANG_LAIN,
  type BobotKelompokMap,
  type Kebijakan360,
  type ModeJawaban360,
  type PenilaiTetap360Row,
} from "@/lib/360/types";
import {
  StepMatriksPenugasan,
  type DraftPenilai,
  type DraftPenugasan,
  type DraftPeserta,
} from "./step-matriks-penugasan";

interface WizardSiklus360Props {
  staf: Array<{ id: string; nama: string; email: string | null; peran: string }>;
  unitKerja: Array<{ id: number; nama: string; kelompok: string }>;
  penilaiTetap: PenilaiTetap360Row[];
  instrumen: Array<{
    id: string;
    nama: string;
    deskripsi: string | null;
    skala_min: number;
    skala_max: number;
  }>;
  hariIni: string;
  duaMingguLagi: string;
}

const LANGKAH = [
  { step: 1, judul: "Info & Peserta", deskripsi: "Periode & orang dinilai" },
  { step: 2, judul: "Bobot & Kebijakan", deskripsi: "Skema 100% & anonimitas" },
  { step: 3, judul: "Matriks Penilai", deskripsi: "Siapa menilai siapa" },
  { step: 4, judul: "Tinjau & Deploy", deskripsi: "Kunci snapshot & tautan" },
];

export function WizardSiklus360({
  staf,
  unitKerja,
  penilaiTetap,
  instrumen,
  hariIni,
  duaMingguLagi,
}: WizardSiklus360Props) {
  const router = useRouter();
  const [stepAktif, setStepAktif] = useState(1);
  const [sedangKirim, startTransition] = useTransition();

  // Step 1: Info & Peserta
  const [nama, setNama] = useState("");
  const [instrumenId, setInstrumenId] = useState(instrumen[0]?.id ?? "");
  const [periodeMulai, setPeriodeMulai] = useState(hariIni);
  const [periodeAkhir, setPeriodeAkhir] = useState(duaMingguLagi);
  const [tautanMulai, setTautanMulai] = useState(hariIni);
  const [tautanAkhir, setTautanAkhir] = useState(duaMingguLagi);

  const [cariStaf, setCariStaf] = useState("");
  const [peserta, setPeserta] = useState<DraftPeserta[]>([]);
  const [dialogManual, setDialogManual] = useState(false);
  const [manualNama, setManualNama] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualJabatan, setManualJabatan] = useState("");
  const [manualUnitId, setManualUnitId] = useState<string>("");
  const [manualUnitNama, setManualUnitNama] = useState("");

  // Step 2: Bobot & Kebijakan
  const [bobot, setBobot] = useState<BobotKelompokMap>(() =>
    structuredClone(DEFAULT_BOBOT_KELOMPOK)
  );
  const [kebijakan, setKebijakan] = useState<Kebijakan360>(() => ({
    ...DEFAULT_KEBIJAKAN_360,
  }));

  // Step 3: Matriks Penilai
  const [penilai, setPenilai] = useState<DraftPenilai[]>([]);
  const [penugasan, setPenugasan] = useState<DraftPenugasan[]>([]);

  // Step 4: Hasil Deploy
  const [hasilDeploy, setHasilDeploy] = useState<{
    id: string;
    token_publik: string;
    sudahDeploy: boolean;
  } | null>(null);

  const totalBobot = KELOMPOK_ORANG_LAIN.reduce(
    (sum, k) => sum + (Number(bobot[k].bobot) || 0),
    0
  );

  const stafTersaring = useMemo(() => {
    const q = cariStaf.trim().toLowerCase();
    if (!q) return staf;
    return staf.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        (s.email?.toLowerCase().includes(q) ?? false)
    );
  }, [staf, cariStaf]);

  const togglePesertaDariStaf = (s: {
    id: string;
    nama: string;
    email: string | null;
  }) => {
    const ada = peserta.find((p) => p.profil_id === s.id);
    if (ada) {
      setPeserta((prev) => prev.filter((p) => p.profil_id !== s.id));
      setPenugasan((prev) =>
        prev.filter((pg) => pg.pesertaTempId !== ada.tempId)
      );
    } else {
      const tempId = `ps-${s.id}`;
      setPeserta((prev) => [
        ...prev,
        {
          tempId,
          profil_id: s.id,
          nama: s.nama,
          email: s.email,
          jabatan: null,
          unit_id: null,
          unit_nama: null,
        },
      ]);
    }
  };

  const handleTambahPesertaManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualNama.trim().length < 2) {
      toast.error("Nama peserta minimal 2 karakter.");
      return;
    }
    const unitDipilih = unitKerja.find((u) => String(u.id) === manualUnitId);
    const tempId = `ps-m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setPeserta((prev) => [
      ...prev,
      {
        tempId,
        profil_id: null,
        nama: manualNama.trim(),
        email: manualEmail.trim().toLowerCase() || null,
        jabatan: manualJabatan.trim() || null,
        unit_id: unitDipilih?.id ?? null,
        unit_nama: unitDipilih?.nama ?? (manualUnitNama.trim() || null),
      },
    ]);
    setManualNama("");
    setManualEmail("");
    setManualJabatan("");
    setManualUnitId("");
    setManualUnitNama("");
    setDialogManual(false);
    toast.success("Peserta manual ditambahkan.");
  };

  // Sinkronkan penilaian diri otomatis ketika masuk ke Step 3 pertama kali
  const masukStep3 = () => {
    let nextPenilai = [...penilai];
    const nextPenugasan = [...penugasan];
    for (const p of peserta) {
      if (!p.email?.trim()) continue;
      const emailNorm = p.email.trim().toLowerCase();
      let r = nextPenilai.find((x) => x.email === emailNorm);
      if (!r) {
        r = {
          tempId: `r-self-${p.tempId}`,
          email: emailNorm,
          nama: p.nama,
          profil_id: p.profil_id ?? null,
          unit_nama: p.unit_nama ?? null,
        };
        nextPenilai = [...nextPenilai, r];
      }
      const sudah = nextPenugasan.some(
        (pg) => pg.pesertaTempId === p.tempId && pg.penilaiTempId === r!.tempId
      );
      if (!sudah) {
        nextPenugasan.push({
          pesertaTempId: p.tempId,
          penilaiTempId: r.tempId,
          kelompok: "diri",
        });
      }
    }
    setPenilai(nextPenilai);
    setPenugasan(nextPenugasan);
    setStepAktif(3);
  };

  const lanjutStep = () => {
    if (stepAktif === 1) {
      if (nama.trim().length < 3) {
        toast.error("Judul siklus minimal 3 karakter.");
        return;
      }
      if (!instrumenId) {
        toast.error("Pilih template instrumen terlebih dahulu.");
        return;
      }
      if (tautanMulai < periodeMulai || tautanAkhir > periodeAkhir) {
        toast.error(
          "Jendela tautan harus berada di dalam rentang periode siklus."
        );
        return;
      }
      if (peserta.length === 0) {
        toast.error("Pilih atau tambahkan minimal 1 peserta yang dinilai.");
        return;
      }
      setStepAktif(2);
      return;
    }

    if (stepAktif === 2) {
      if (Math.abs(totalBobot - 100) > 0.001) {
        toast.error(`Total bobot 5 kelompok harus tepat 100% (saat ini ${totalBobot}%).`);
        return;
      }
      masukStep3();
      return;
    }

    if (stepAktif === 3) {
      setStepAktif(4);
    }
  };

  const handleSimpan = (langsungDeploy: boolean) => {
    startTransition(async () => {
      const res = await buatSiklus360Lengkap({
        info: {
          nama,
          instrumen_id: instrumenId,
          periode_mulai: periodeMulai,
          periode_akhir: periodeAkhir,
          tautan_mulai: tautanMulai,
          tautan_akhir: tautanAkhir,
        },
        bobot,
        kebijakan,
        peserta,
        penilai,
        penugasan,
        langsungDeploy,
      });

      if (!res.berhasil || !res.data) {
        toast.error(!res.berhasil ? res.galat : "Gagal menyimpan siklus.");
        return;
      }

      toast.success(res.pesan);
      if (langsungDeploy) {
        setHasilDeploy({
          id: res.data.id,
          token_publik: res.data.token_publik,
          sudahDeploy: true,
        });
      } else {
        router.push(`/kinerja/360/siklus/${res.data.id}`);
      }
    });
  };

  const handleKirimUndanganSekarang = () => {
    if (!hasilDeploy) return;
    startTransition(async () => {
      const res = await kirimEmailSiklus360({
        siklusId: hasilDeploy.id,
        jenis: "undangan",
      });
      if (!res.berhasil) toast.error(res.galat);
      else toast.success(res.pesan);
    });
  };

  if (hasilDeploy) {
    const urlPublik =
      typeof window !== "undefined"
        ? `${window.location.origin}/360/${hasilDeploy.token_publik}`
        : `/360/${hasilDeploy.token_publik}`;

    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-6" />
            <CardTitle>Siklus 360° Berhasil Di-Deploy!</CardTitle>
          </div>
          <CardDescription>
            Snapshot instrumen telah dikunci secara permanen. Bagikan tautan
            publik di bawah ini atau kirim undangan otomatis lewat Brevo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3.5">
            <p className="text-xs font-medium text-muted-foreground">
              Tautan Publik Responden (1 tautan untuk semua penilai):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 break-all rounded bg-background px-2.5 py-1.5 text-xs ring-1 ring-border">
                {urlPublik}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(urlPublik);
                  toast.success("Tautan publik disalin.");
                }}
              >
                <Copy className="mr-1.5 size-4" />
                Salin
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={sedangKirim}
              onClick={handleKirimUndanganSekarang}
            >
              {sedangKirim ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Mail className="mr-1.5 size-4" />
              )}
              Kirim Undangan Email via Brevo ({penilai.length} Penilai)
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/kinerja/360/siklus/${hasilDeploy.id}`} />}
            >
              Buka Dashboard Siklus
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Stepper
      value={stepAktif}
      onValueChange={(v) => {
        if (v < stepAktif) setStepAktif(v);
      }}
      indicators={{ completed: <Check className="size-3.5" /> }}
      className="space-y-6"
    >
      <StepperNav className="rounded-xl border bg-card p-4">
        {LANGKAH.map((item, idx) => (
          <StepperItem
            key={item.step}
            step={item.step}
            completed={stepAktif > item.step}
            className="flex-1"
          >
            <StepperTrigger className="flex items-center gap-2.5 text-left">
              <StepperIndicator>{item.step}</StepperIndicator>
              <div className="hidden sm:block">
                <StepperTitle className="text-xs font-semibold">
                  {item.judul}
                </StepperTitle>
                <StepperDescription className="text-[11px]">
                  {item.deskripsi}
                </StepperDescription>
              </div>
            </StepperTrigger>
            {idx < LANGKAH.length - 1 && <StepperSeparator />}
          </StepperItem>
        ))}
      </StepperNav>

      <StepperPanel>
        {/* STEP 1: INFO & PESERTA */}
        <StepperContent value={1} className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Informasi Siklus & Jendela Pengisian
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="siklus-nama">Judul Siklus</Label>
                  <Input
                    id="siklus-nama"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Contoh: Penilaian 360° Semester II 2026"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Template Instrumen</Label>
                  <Select
                    value={instrumenId}
                    onValueChange={(v) => v && setInstrumenId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(val: string | null) =>
                          instrumen.find((i) => i.id === val)?.nama ??
                          "Pilih Instrumen"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {instrumen.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.nama} (Skala {i.skala_min}–{i.skala_max})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="p-mulai">Periode Mulai</Label>
                  <Input
                    id="p-mulai"
                    type="date"
                    value={periodeMulai}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPeriodeMulai(val);
                      if (tautanMulai < val) setTautanMulai(val);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-akhir">Periode Akhir</Label>
                  <Input
                    id="p-akhir"
                    type="date"
                    value={periodeAkhir}
                    min={periodeMulai}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPeriodeAkhir(val);
                      if (tautanAkhir > val) setTautanAkhir(val);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-mulai">Tautan Dibuka (WITA)</Label>
                  <Input
                    id="t-mulai"
                    type="date"
                    value={tautanMulai}
                    min={periodeMulai}
                    max={periodeAkhir}
                    onChange={(e) => setTautanMulai(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="t-akhir">Tautan Ditutup (WITA)</Label>
                  <Input
                    id="t-akhir"
                    type="date"
                    value={tautanAkhir}
                    min={tautanMulai}
                    max={periodeAkhir}
                    onChange={(e) => setTautanAkhir(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Peserta yang Dinilai ({peserta.length} terpilih)
                </CardTitle>
                <CardDescription>
                  Pilih dari staf terdaftar atau tambahkan peserta manual (untuk
                  karyawan/pimpinan unit yang belum memiliki akun aplikasi).
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogManual(true)}
              >
                <Plus className="mr-1.5 size-4" />
                Tambah Peserta Manual
              </Button>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              {/* Pemilih Staf */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari staf terdaftar..."
                    value={cariStaf}
                    onChange={(e) => setCariStaf(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="max-h-64 divide-y overflow-y-auto rounded-lg border">
                  {stafTersaring.map((s) => {
                    const terpilih = peserta.some((p) => p.profil_id === s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center justify-between gap-2 p-2.5 hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Checkbox
                            checked={terpilih}
                            onCheckedChange={() => togglePesertaDariStaf(s)}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {s.nama}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {s.email ?? "Tanpa email"}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {s.peran}
                        </Badge>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Ringkasan Terpilih */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Daftar Peserta Terpilih ({peserta.length})
                </p>
                {peserta.length === 0 ? (
                  <p className="rounded-lg border border-dashed py-14 text-center text-xs text-muted-foreground">
                    Belum ada peserta terpilih.
                  </p>
                ) : (
                  <div className="max-h-64 divide-y overflow-y-auto rounded-lg border">
                    {peserta.map((p) => (
                      <div
                        key={p.tempId}
                        className="flex items-center justify-between gap-2 p-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {p.nama}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.email ?? "Tanpa email"}
                            {p.jabatan ? ` • ${p.jabatan}` : ""}
                            {p.unit_nama ? ` • ${p.unit_nama}` : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="text-destructive"
                          onClick={() => {
                            setPeserta((prev) =>
                              prev.filter((x) => x.tempId !== p.tempId)
                            );
                            setPenugasan((prev) =>
                              prev.filter((pg) => pg.pesertaTempId !== p.tempId)
                            );
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </StepperContent>

        {/* STEP 2: BOBOT & KEBIJAKAN */}
        <StepperContent value={2} className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Bobot 5 Kelompok Penilai
                  </CardTitle>
                  <CardDescription>
                    Total bobot wajib 100%. Jika kelompok opsional/kosong tidak
                    terisi, bobot sisanya dinormalisasi otomatis oleh mesin
                    hitung.
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    Math.abs(totalBobot - 100) < 0.001
                      ? "default"
                      : "destructive"
                  }
                  className="text-sm tabular-nums"
                >
                  Total: {totalBobot}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {KELOMPOK_ORANG_LAIN.map((k) => (
                <div
                  key={k}
                  className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4">
                    <p className="text-sm font-medium">{bobot[k].label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {bobot[k].lebur_peserta
                        ? "Dilebur ke Atasan & Pengurus di Versi Peserta"
                        : "Ditampilkan terpisah (kena ambang anonimitas)"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-3">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={bobot[k].bobot}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setBobot((prev) => ({
                          ...prev,
                          [k]: { ...prev[k], bobot: Number.isNaN(val) ? 0 : val },
                        }));
                      }}
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-5">
                    <label className="flex items-center gap-2 text-xs">
                      <Switch
                        checked={bobot[k].opsional}
                        onCheckedChange={(v) =>
                          setBobot((prev) => ({
                            ...prev,
                            [k]: { ...prev[k], opsional: v },
                          }))
                        }
                      />
                      Opsional
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <Switch
                        checked={bobot[k].lebur_peserta}
                        onCheckedChange={(v) =>
                          setBobot((prev) => ({
                            ...prev,
                            [k]: { ...prev[k], lebur_peserta: v },
                          }))
                        }
                      />
                      Lebur di Peserta
                    </label>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between rounded-lg bg-muted/40 p-3 text-xs">
                <span className="font-medium">
                  Diri Sendiri (Pembanding Selisih / Gap)
                </span>
                <Badge variant="outline">Terkunci 0%</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Kebijakan Pengisian & Anonimitas
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mode Jawaban Responden</Label>
                <Select
                  value={kebijakan.mode_jawaban}
                  onValueChange={(v) =>
                    v &&
                    setKebijakan((prev) => ({
                      ...prev,
                      mode_jawaban: v as ModeJawaban360,
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(val: string | null) =>
                        val === "izinkan_no"
                          ? 'Izinkan "Tidak Dapat Mengamati (N/O)"'
                          : 'Wajib Isi + Tanda "Saya Ragu" (Rekomendasi)'
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wajib_dengan_ragu">
                      Wajib Isi + Tanda &ldquo;Saya Ragu&rdquo; (Rekomendasi)
                    </SelectItem>
                    <SelectItem value="izinkan_no">
                      Izinkan &ldquo;Tidak Dapat Mengamati (N/O)&rdquo;
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="min-anon">
                  Ambang Minimal Anonimitas Peserta (orang)
                </Label>
                <Input
                  id="min-anon"
                  type="number"
                  min={1}
                  max={10}
                  value={kebijakan.min_anonimitas}
                  onChange={(e) =>
                    setKebijakan((prev) => ({
                      ...prev,
                      min_anonimitas: Math.max(1, Number(e.target.value) || 3),
                    }))
                  }
                />
              </div>
            </CardContent>
          </Card>
        </StepperContent>

        {/* STEP 3: MATRIKS PENUGASAN */}
        <StepperContent value={3}>
          <StepMatriksPenugasan
            peserta={peserta}
            penilai={penilai}
            penugasan={penugasan}
            penilaiTetap={penilaiTetap}
            staf={staf}
            minAnonimitas={kebijakan.min_anonimitas}
            onChangePenilai={setPenilai}
            onChangePenugasan={setPenugasan}
          />
        </StepperContent>

        {/* STEP 4: TINJAU & DEPLOY */}
        <StepperContent value={4}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Ringkasan Pradeploy & Penguncian Snapshot
              </CardTitle>
              <CardDescription>
                Menekan &ldquo;Deploy Sekarang&rdquo; akan menyalin & mengunci
                instrumen saat ini secara permanen ke dalam siklus sehingga
                perubahan master di masa depan tidak merusak perhitungan siklus
                ini.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Peserta</p>
                  <p className="text-2xl font-bold">{peserta.length}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">
                    Email Penilai Unik
                  </p>
                  <p className="text-2xl font-bold">{penilai.length}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">
                    Total Penugasan
                  </p>
                  <p className="text-2xl font-bold">{penugasan.length}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">
                    Jendela Tautan
                  </p>
                  <p className="text-xs font-semibold pt-1">
                    {tautanMulai} s.d. {tautanAkhir}
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-muted/40 p-3.5 text-sm space-y-1">
                <p>
                  <span className="text-muted-foreground">Judul Siklus:</span>{" "}
                  <strong>{nama}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Instrumen:</span>{" "}
                  <strong>
                    {instrumen.find((i) => i.id === instrumenId)?.nama}
                  </strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Mode Jawaban:</span>{" "}
                  <strong>
                    {kebijakan.mode_jawaban === "izinkan_no"
                      ? 'Izinkan "N/O"'
                      : 'Wajib Isi + "Saya Ragu"'}
                  </strong>{" "}
                  • Anonimitas minimal{" "}
                  <strong>{kebijakan.min_anonimitas}</strong> penilai
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={sedangKirim}
                  onClick={() => handleSimpan(false)}
                >
                  <Save className="mr-1.5 size-4" />
                  Simpan sebagai Rancangan
                </Button>
                <Button
                  type="button"
                  disabled={sedangKirim || penugasan.length === 0}
                  onClick={() => handleSimpan(true)}
                >
                  {sedangKirim ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Rocket className="mr-1.5 size-4" />
                  )}
                  Deploy Sekarang (Kunci Snapshot)
                </Button>
              </div>
            </CardContent>
          </Card>
        </StepperContent>
      </StepperPanel>

      {/* Navigasi Bawah Wizard */}
      <div className="flex items-center justify-between border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={stepAktif === 1 || sedangKirim}
          onClick={() => setStepAktif((s) => Math.max(1, s - 1))}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Sebelumnya
        </Button>

        {stepAktif < 4 && (
          <Button type="button" onClick={lanjutStep}>
            Lanjut ke Langkah {stepAktif + 1}
            <ArrowRight className="ml-1.5 size-4" />
          </Button>
        )}
      </div>

      {/* Dialog Tambah Peserta Manual */}
      <Dialog open={dialogManual} onOpenChange={setDialogManual}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Peserta Manual</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTambahPesertaManual} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="pm-nama">Nama Lengkap</Label>
              <Input
                id="pm-nama"
                value={manualNama}
                onChange={(e) => setManualNama(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pm-email">
                Email (diperlukan untuk Penilaian Diri & akses hasil)
              </Label>
              <Input
                id="pm-email"
                type="email"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pm-jabatan">Jabatan</Label>
              <Input
                id="pm-jabatan"
                value={manualJabatan}
                onChange={(e) => setManualJabatan(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Unit Kerja</Label>
              <Select
                value={manualUnitId || "__manual__"}
                onValueChange={(v) =>
                  setManualUnitId(v && v !== "__manual__" ? v : "")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      unitKerja.find((u) => String(u.id) === val)?.nama ??
                      "Pilih unit atau ketik manual"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__manual__">Ketik Manual</SelectItem>
                  {unitKerja.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!manualUnitId && (
                <Input
                  placeholder="Nama unit manual (opsional)"
                  value={manualUnitNama}
                  onChange={(e) => setManualUnitNama(e.target.value)}
                />
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogManual(false)}
              >
                Batal
              </Button>
              <Button type="submit">Tambahkan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Stepper>
  );
}
