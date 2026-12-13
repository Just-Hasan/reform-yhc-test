"use client";

/**
 * Step 3 Wizard Siklus 360°: Matriks Penugasan Penilai (Peserta × Penilai).
 * Mendukung penilaian diri otomatis, penilai tetap 1 klik, bulk paste Nama <email>,
 * auto-petakan rekan seunit, lintas unit semua peserta, dan validasi pradeploy.
 */

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Globe,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { Textarea } from "@/components/ui/textarea";
import {
  KELOMPOK_PENILAI,
  LABEL_KELOMPOK_SINGKAT,
  type KelompokPenilai,
  type PenilaiTetap360Row,
} from "@/lib/360/types";

export interface DraftPeserta {
  tempId: string;
  profil_id?: string | null;
  nama: string;
  email?: string | null;
  jabatan?: string | null;
  unit_id?: number | null;
  unit_nama?: string | null;
}

export interface DraftPenilai {
  tempId: string;
  email: string;
  nama: string;
  profil_id?: string | null;
  unit_nama?: string | null;
}

export interface DraftPenugasan {
  pesertaTempId: string;
  penilaiTempId: string;
  kelompok: KelompokPenilai;
}

interface StepMatriksPenugasanProps {
  peserta: DraftPeserta[];
  penilai: DraftPenilai[];
  penugasan: DraftPenugasan[];
  penilaiTetap: PenilaiTetap360Row[];
  staf: Array<{ id: string; nama: string; email: string | null }>;
  minAnonimitas: number;
  onChangePenilai: (next: DraftPenilai[]) => void;
  onChangePenugasan: (next: DraftPenugasan[]) => void;
}

export function StepMatriksPenugasan({
  peserta,
  penilai,
  penugasan,
  penilaiTetap,
  staf,
  minAnonimitas,
  onChangePenilai,
  onChangePenugasan,
}: StepMatriksPenugasanProps) {
  const [namaPenilai, setNamaPenilai] = useState("");
  const [emailPenilai, setEmailPenilai] = useState("");
  const [unitPenilai, setUnitPenilai] = useState("");
  const [dialogBulk, setDialogBulk] = useState(false);
  const [teksBulk, setTeksBulk] = useState("");
  const [kelompokBulk, setKelompokBulk] = useState<KelompokPenilai>("peer");
  const [terapkanSemuaBulk, setTerapkanSemuaBulk] = useState(false);

  const penugasanMap = useMemo(() => {
    const m = new Map<string, KelompokPenilai>();
    for (const pg of penugasan) {
      m.set(`${pg.pesertaTempId}:${pg.penilaiTempId}`, pg.kelompok);
    }
    return m;
  }, [penugasan]);

  const pastikanPenilai = (
    daftarSaatIni: DraftPenilai[],
    kandidat: {
      nama: string;
      email: string;
      profil_id?: string | null;
      unit_nama?: string | null;
    }
  ): { penilaiList: DraftPenilai[]; tempId: string } => {
    const emailNorm = kandidat.email.trim().toLowerCase();
    const ada = daftarSaatIni.find((r) => r.email === emailNorm);
    if (ada) return { penilaiList: daftarSaatIni, tempId: ada.tempId };
    const tempId = `r-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    return {
      penilaiList: [
        ...daftarSaatIni,
        {
          tempId,
          email: emailNorm,
          nama: kandidat.nama.trim(),
          profil_id: kandidat.profil_id ?? null,
          unit_nama: kandidat.unit_nama?.trim() || null,
        },
      ],
      tempId,
    };
  };

  const setPasangan = (
    pesertaTempId: string,
    penilaiTempId: string,
    kelompok: KelompokPenilai | "hapus"
  ) => {
    const bersih = penugasan.filter(
      (p) =>
        !(
          p.pesertaTempId === pesertaTempId && p.penilaiTempId === penilaiTempId
        )
    );
    if (kelompok === "hapus") {
      onChangePenugasan(bersih);
    } else {
      onChangePenugasan([...bersih, { pesertaTempId, penilaiTempId, kelompok }]);
    }
  };

  // 1. Auto Penilaian Diri
  const handleSinkronPenilaianDiri = () => {
    let nextPenilai = [...penilai];
    const nextPenugasan = [...penugasan];
    let ditambahkan = 0;

    for (const p of peserta) {
      if (!p.email?.trim()) continue;
      const res = pastikanPenilai(nextPenilai, {
        nama: p.nama,
        email: p.email,
        profil_id: p.profil_id,
        unit_nama: p.unit_nama,
      });
      nextPenilai = res.penilaiList;
      const ada = nextPenugasan.some(
        (pg) =>
          pg.pesertaTempId === p.tempId && pg.penilaiTempId === res.tempId
      );
      if (!ada) {
        nextPenugasan.push({
          pesertaTempId: p.tempId,
          penilaiTempId: res.tempId,
          kelompok: "diri",
        });
        ditambahkan += 1;
      }
    }

    onChangePenilai(nextPenilai);
    onChangePenugasan(nextPenugasan);
    toast.success(`${ditambahkan} penugasan Penilaian Diri ditambahkan.`);
  };

  // 2. Masukkan Penilai Tetap ke semua peserta
  const handleMasukkanPenilaiTetap = () => {
    if (penilaiTetap.length === 0) {
      toast.info(
        "Belum ada penilai tetap di Master Instrumen 360°. Tambahkan di tab Master Penilai Tetap."
      );
      return;
    }

    let nextPenilai = [...penilai];
    const nextPenugasan = [...penugasan];
    let ditambahkan = 0;

    for (const pt of penilaiTetap) {
      const res = pastikanPenilai(nextPenilai, {
        nama: pt.nama,
        email: pt.email,
        unit_nama: pt.jabatan,
      });
      nextPenilai = res.penilaiList;

      for (const p of peserta) {
        if (p.email?.toLowerCase() === pt.email.toLowerCase()) continue;
        const ada = nextPenugasan.some(
          (pg) =>
            pg.pesertaTempId === p.tempId && pg.penilaiTempId === res.tempId
        );
        if (!ada) {
          nextPenugasan.push({
            pesertaTempId: p.tempId,
            penilaiTempId: res.tempId,
            kelompok: pt.kelompok_default,
          });
          ditambahkan += 1;
        }
      }
    }

    onChangePenilai(nextPenilai);
    onChangePenugasan(nextPenugasan);
    toast.success(
      `${penilaiTetap.length} penilai tetap dimasukkan (${ditambahkan} penugasan baru).`
    );
  };

  // 3. Auto-petakan Rekan Seunit sebagai Peer
  const handleAutoSeunit = () => {
    let nextPenilai = [...penilai];
    const nextPenugasan = [...penugasan];
    let ditambahkan = 0;

    for (const p of peserta) {
      if (!p.unit_nama) continue;
      for (const r of nextPenilai) {
        if (!r.unit_nama || r.unit_nama.toLowerCase() !== p.unit_nama.toLowerCase()) {
          continue;
        }
        if (p.email?.toLowerCase() === r.email.toLowerCase()) continue;
        const ada = nextPenugasan.some(
          (pg) => pg.pesertaTempId === p.tempId && pg.penilaiTempId === r.tempId
        );
        if (!ada) {
          nextPenugasan.push({
            pesertaTempId: p.tempId,
            penilaiTempId: r.tempId,
            kelompok: "peer",
          });
          ditambahkan += 1;
        }
      }
    }

    // Juga antar sesama peserta seunit yang punya email
    for (const p1 of peserta) {
      if (!p1.unit_nama) continue;
      for (const p2 of peserta) {
        if (p1.tempId === p2.tempId || !p2.email?.trim() || !p2.unit_nama) continue;
        if (p1.unit_nama.toLowerCase() !== p2.unit_nama.toLowerCase()) continue;
        const res = pastikanPenilai(nextPenilai, {
          nama: p2.nama,
          email: p2.email,
          profil_id: p2.profil_id,
          unit_nama: p2.unit_nama,
        });
        nextPenilai = res.penilaiList;
        const ada = nextPenugasan.some(
          (pg) =>
            pg.pesertaTempId === p1.tempId && pg.penilaiTempId === res.tempId
        );
        if (!ada) {
          nextPenugasan.push({
            pesertaTempId: p1.tempId,
            penilaiTempId: res.tempId,
            kelompok: "peer",
          });
          ditambahkan += 1;
        }
      }
    }

    onChangePenilai(nextPenilai);
    onChangePenugasan(nextPenugasan);
    toast.success(`${ditambahkan} pasangan rekan seunit (Peer) dipetakan.`);
  };

  // 4. Tambah 1 penilai manual
  const handleTambahPenilaiManual = (e: React.FormEvent) => {
    e.preventDefault();
    const emailNorm = emailPenilai.trim().toLowerCase();
    if (!namaPenilai.trim() || !emailNorm.includes("@")) {
      toast.error("Masukkan nama dan email penilai yang valid.");
      return;
    }
    const res = pastikanPenilai(penilai, {
      nama: namaPenilai,
      email: emailNorm,
      unit_nama: unitPenilai || null,
    });
    onChangePenilai(res.penilaiList);
    setNamaPenilai("");
    setEmailPenilai("");
    setUnitPenilai("");
    toast.success("Penilai ditambahkan ke matriks.");
  };

  // 5. Bulk Paste "Nama <email@domain.com>"
  const handleProsesBulk = () => {
    const baris = teksBulk
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let nextPenilai = [...penilai];
    const nextPenugasan = [...penugasan];
    let validCount = 0;

    for (const line of baris) {
      let nama = "";
      let email = "";
      const matchAngle = line.match(/^(.+?)\s*<([^>]+)>$/);
      if (matchAngle) {
        nama = matchAngle[1].trim();
        email = matchAngle[2].trim().toLowerCase();
      } else {
        const parts = line.split(/[,;\t]/).map((s) => s.trim());
        if (parts.length >= 2 && parts[1].includes("@")) {
          nama = parts[0];
          email = parts[1].toLowerCase();
        } else if (line.includes("@")) {
          email = line.toLowerCase();
          nama = email.split("@")[0].replace(/[._-]/g, " ");
        }
      }
      if (!email || !email.includes("@")) continue;

      const res = pastikanPenilai(nextPenilai, {
        nama: nama || email,
        email,
      });
      nextPenilai = res.penilaiList;
      validCount += 1;

      if (terapkanSemuaBulk) {
        for (const p of peserta) {
          if (p.email?.toLowerCase() === email) continue;
          const ada = nextPenugasan.some(
            (pg) =>
              pg.pesertaTempId === p.tempId && pg.penilaiTempId === res.tempId
          );
          if (!ada) {
            nextPenugasan.push({
              pesertaTempId: p.tempId,
              penilaiTempId: res.tempId,
              kelompok: kelompokBulk,
            });
          }
        }
      }
    }

    onChangePenilai(nextPenilai);
    onChangePenugasan(nextPenugasan);
    setDialogBulk(false);
    setTeksBulk("");
    toast.success(`${validCount} penilai berhasil diimpor dari teks.`);
  };

  // Jadikan 1 penilai menilai semua peserta (lintas unit)
  const handleLintasUnitPenilai = (
    r: DraftPenilai,
    kelompok: KelompokPenilai
  ) => {
    const next = [...penugasan];
    for (const p of peserta) {
      if (p.email?.toLowerCase() === r.email.toLowerCase()) continue;
      const idx = next.findIndex(
        (pg) => pg.pesertaTempId === p.tempId && pg.penilaiTempId === r.tempId
      );
      if (idx >= 0) next[idx] = { ...next[idx], kelompok };
      else next.push({ pesertaTempId: p.tempId, penilaiTempId: r.tempId, kelompok });
    }
    onChangePenugasan(next);
    toast.success(
      `${r.nama} dipetakan sebagai ${LABEL_KELOMPOK_SINGKAT[kelompok]} untuk semua peserta.`
    );
  };

  const handleHapusPenilai = (tempId: string) => {
    onChangePenilai(penilai.filter((r) => r.tempId !== tempId));
    onChangePenugasan(penugasan.filter((pg) => pg.penilaiTempId !== tempId));
  };

  // Validasi Pradeploy
  const pesertaTanpaEmail = peserta.filter((p) => !p.email?.trim());
  const peringatanPradeploy: string[] = [];
  for (const p of peserta) {
    const pgP = penugasan.filter((x) => x.pesertaTempId === p.tempId);
    const orangLain = pgP.filter((x) => x.kelompok !== "diri");
    const bawahan = pgP.filter((x) => x.kelompok === "bawahan");
    if (orangLain.length === 0) {
      peringatanPradeploy.push(`"${p.nama}" belum memiliki penilai orang lain.`);
    } else if (bawahan.length > 0 && bawahan.length < minAnonimitas) {
      peringatanPradeploy.push(
        `"${p.nama}" hanya memiliki ${bawahan.length} Bawahan (< ambang anonimitas ${minAnonimitas}; skor Bawahan akan disamarkan di Versi Peserta).`
      );
    }
  }

  return (
    <div className="space-y-4">
      {/* Peringatan Peserta Tanpa Email & Pradeploy */}
      {pesertaTanpaEmail.length > 0 && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Peserta Tanpa Email ({pesertaTanpaEmail.length})</AlertTitle>
          <AlertDescription>
            Peserta berikut tidak memiliki email sehingga Penilaian Diri tidak
            dapat dibuat otomatis:{" "}
            {pesertaTanpaEmail.map((p) => p.nama).join(", ")}.
          </AlertDescription>
        </Alert>
      )}

      {peringatanPradeploy.length > 0 && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Catatan Pradeploy ({peringatanPradeploy.length})</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 text-xs space-y-0.5">
              {peringatanPradeploy.slice(0, 5).map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Aksi Cepat Pemetaan */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Alat Bantu Pemetaan Penilai</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={handleSinkronPenilaianDiri}
            >
              <UserCheck className="mr-1.5 size-3.5" />
              Auto Penilaian Diri
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={handleMasukkanPenilaiTetap}
            >
              <Sparkles className="mr-1.5 size-3.5" />
              Masukkan Penilai Tetap ({penilaiTetap.length})
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleAutoSeunit}
            >
              <Users className="mr-1.5 size-3.5" />
              Auto-petakan Rekan Seunit (Peer)
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setDialogBulk(true)}
            >
              <Upload className="mr-1.5 size-3.5" />
              Bulk Paste Nama &lt;email&gt;
            </Button>
          </div>

          {/* Tambah 1 penilai manual atau pilih dari staf */}
          <form
            onSubmit={handleTambahPenilaiManual}
            className="grid gap-2 border-t pt-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <Select
                value=""
                onValueChange={(stafId) => {
                  const found = staf.find((s) => s.id === stafId);
                  if (!found || !found.email) return;
                  const res = pastikanPenilai(penilai, {
                    nama: found.nama,
                    email: found.email,
                    profil_id: found.id,
                  });
                  onChangePenilai(res.penilaiList);
                  toast.success(`${found.nama} ditambahkan sebagai penilai.`);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {() => "Pilih dari Staf Terdaftar..."}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {staf
                    .filter((s) => Boolean(s.email))
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.nama} ({s.email})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <Input
              className="sm:col-span-3"
              placeholder="Nama penilai baru"
              value={namaPenilai}
              onChange={(e) => setNamaPenilai(e.target.value)}
            />
            <Input
              className="sm:col-span-3"
              type="email"
              placeholder="email@domain.com"
              value={emailPenilai}
              onChange={(e) => setEmailPenilai(e.target.value)}
            />
            <Input
              className="sm:col-span-2"
              placeholder="Unit (opsional)"
              value={unitPenilai}
              onChange={(e) => setUnitPenilai(e.target.value)}
            />
            <Button type="submit" size="sm" className="sm:col-span-1">
              <Plus className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Matriks Interaktif Peserta × Penilai */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm">
              Matriks Penugasan ({peserta.length} Peserta × {penilai.length}{" "}
              Penilai = {penugasan.length} Penugasan)
            </CardTitle>
            <Badge variant="outline" className="text-[11px]">
              Kedudukan terkunci oleh HR — responden tidak bisa mengubahnya
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {penilai.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Belum ada penilai. Gunakan tombol &ldquo;Auto Penilaian Diri&rdquo;,
              &ldquo;Masukkan Penilai Tetap&rdquo;, atau tambahkan penilai di atas.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[210px]">
                      Penilai (Email)
                    </TableHead>
                    {peserta.map((p) => (
                      <TableHead key={p.tempId} className="min-w-[140px]">
                        <div className="font-medium text-foreground">
                          {p.nama}
                        </div>
                        {p.unit_nama && (
                          <div className="text-[10px] font-normal text-muted-foreground">
                            {p.unit_nama}
                          </div>
                        )}
                      </TableHead>
                    ))}
                    <TableHead className="w-[110px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {penilai.map((r) => (
                    <TableRow key={r.tempId}>
                      <TableCell>
                        <div className="font-medium text-xs sm:text-sm">
                          {r.nama}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {r.email}
                        </div>
                      </TableCell>
                      {peserta.map((p) => {
                        const val =
                          penugasanMap.get(`${p.tempId}:${r.tempId}`) ?? "";
                        return (
                          <TableCell key={p.tempId} className="p-2">
                            <Select
                              value={val || "__kosong__"}
                              onValueChange={(v) => {
                                if (!v || v === "__kosong__") {
                                  setPasangan(p.tempId, r.tempId, "hapus");
                                } else {
                                  setPasangan(
                                    p.tempId,
                                    r.tempId,
                                    v as KelompokPenilai
                                  );
                                }
                              }}
                            >
                              <SelectTrigger className="h-8 w-[125px] text-xs">
                                <SelectValue>
                                  {(selected: string | null) =>
                                    selected && selected !== "__kosong__"
                                      ? (LABEL_KELOMPOK_SINGKAT[
                                          selected as KelompokPenilai
                                        ] ?? selected)
                                      : "— Tidak —"
                                  }
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__kosong__">
                                  — Tidak —
                                </SelectItem>
                                {KELOMPOK_PENILAI.map((k) => (
                                  <SelectItem key={k} value={k}>
                                    {LABEL_KELOMPOK_SINGKAT[k]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            title="Jadikan Penilai Lintas Unit (Semua Peserta sebagai Peer)"
                            onClick={() => handleLintasUnitPenilai(r, "peer")}
                          >
                            <Globe className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            className="text-destructive hover:text-destructive"
                            title="Hapus penilai dari matriks"
                            onClick={() => handleHapusPenilai(r.tempId)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Bulk Paste */}
      <Dialog open={dialogBulk} onOpenChange={setDialogBulk}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Bulk Paste Daftar Penilai</DialogTitle>
            <DialogDescription>
              Tempel satu penilai per baris dengan format{" "}
              <code>Nama Lengkap &lt;email@domain.com&gt;</code> atau{" "}
              <code>Nama, email@domain.com</code>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              rows={6}
              value={teksBulk}
              onChange={(e) => setTeksBulk(e.target.value)}
              placeholder={`Budi Santoso <budi@hasnurcentre.org>\nSiti Rahma <siti@hasnurcentre.org>`}
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={terapkanSemuaBulk}
                  onChange={(e) => setTerapkanSemuaBulk(e.target.checked)}
                />
                Langsung petakan ke semua peserta sebagai:
              </label>
              {terapkanSemuaBulk && (
                <Select
                  value={kelompokBulk}
                  onValueChange={(v) =>
                    v && setKelompokBulk(v as KelompokPenilai)
                  }
                >
                  <SelectTrigger className="h-8 w-[140px] text-xs">
                    <SelectValue>
                      {(val: string | null) =>
                        val
                          ? (LABEL_KELOMPOK_SINGKAT[val as KelompokPenilai] ??
                            val)
                          : "Peer"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {KELOMPOK_PENILAI.filter((k) => k !== "diri").map((k) => (
                      <SelectItem key={k} value={k}>
                        {LABEL_KELOMPOK_SINGKAT[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogBulk(false)}
            >
              Batal
            </Button>
            <Button type="button" onClick={handleProsesBulk}>
              Impor Penilai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
