"use client";

/**
 * Daftar tindak lanjut isu.
 *
 * Isu dengan urgensi U1 diberi penanda. Status, penanggung jawab, dan
 * tenggat dapat diubah langsung dari halaman ini.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { updateIssueFollowUp } from "@/lib/actions/sesi-satu-satu";
import {
  LABEL_STATUS_TINDAK_LANJUT,
  OPSI_STATUS_TINDAK_LANJUT,
  labelSubIsu,
} from "@/lib/sesi-satu-satu";

export type IsuTindakLanjut = {
  id: number;
  sesi_id: number;
  klaster: string;
  sub_isu: string;
  urgensi: string;
  jalur: string;
  izin_eskalasi: string;
  ringkasan: string | null;
  status_tindak_lanjut: string;
  penanggung_jawab: string | null;
  tenggat: string | null;
  catatan_tindak_lanjut: string | null;
  kode_sesi: string;
  tanggal_sesi: string;
};

interface FollowUpListProps {
  isuAwal: IsuTindakLanjut[];
  profilAwal: { id: string; nama: string }[];
  total: number;
}

export function FollowUpList({
  isuAwal,
  profilAwal,
  total,
}: FollowUpListProps) {
  const router = useRouter();

  const [isu, setIsu] = useState(isuAwal);
  const [filterStatus, setFilterStatus] = useState("semua");
  const [filterUrgensi, setFilterUrgensi] = useState("semua");
  const [dipilih, setDipilih] = useState<IsuTindakLanjut | null>(null);
  const [status, setStatus] = useState("baru");
  const [penanggungJawab, setPenanggungJawab] = useState<string | null>(null);
  const [tenggat, setTenggat] = useState("");
  const [catatan, setCatatan] = useState("");
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    setIsu(isuAwal);
  }, [isuAwal]);

  function bukaDialog(item: IsuTindakLanjut) {
    setDipilih(item);
    setStatus(item.status_tindak_lanjut);
    setPenanggungJawab(item.penanggung_jawab);
    setTenggat(item.tenggat ?? "");
    setCatatan(item.catatan_tindak_lanjut ?? "");
  }

  async function simpan() {
    if (!dipilih) return;

    setSibuk(true);
    const hasil = await updateIssueFollowUp(dipilih.id, {
      status_tindak_lanjut: status,
      penanggung_jawab: penanggungJawab,
      tenggat: tenggat || null,
      catatan_tindak_lanjut: catatan,
    });
    setSibuk(false);

    if (!hasil.berhasil) {
      toast.error(hasil.galat);
      return;
    }

    toast.success("Tindak lanjut diperbarui");
    setDipilih(null);
    router.refresh();
  }

  const daftar = isu.filter((item) => {
    if (filterStatus !== "semua" && item.status_tindak_lanjut !== filterStatus)
      return false;
    if (filterUrgensi !== "semua" && item.urgensi !== filterUrgensi)
      return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-tl-status">
            Status
          </label>
          <Select
            value={filterStatus}
            onValueChange={(v) => setFilterStatus(v ?? "semua")}
          >
            <SelectTrigger id="filter-tl-status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua</SelectItem>
              {OPSI_STATUS_TINDAK_LANJUT.map((o) => (
                <SelectItem key={o.code} value={o.code}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="filter-tl-urgensi">
            Urgensi
          </label>
          <Select
            value={filterUrgensi}
            onValueChange={(v) => setFilterUrgensi(v ?? "semua")}
          >
            <SelectTrigger id="filter-tl-urgensi" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua</SelectItem>
              <SelectItem value="U1">U1 · Mendesak</SelectItem>
              <SelectItem value="U2">U2 · Perlu perhatian</SelectItem>
              <SelectItem value="U3">U3 · Pantau</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {daftar.some((item) => item.urgensi === "U1") && (
        <Alert>
          <AlertTitle>Ada isu dengan urgensi Mendesak (U1)</AlertTitle>
          <AlertDescription>
            Isu U1 memerlukan tindak lanjut segera.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Daftar isu</CardTitle>
          <CardDescription>{total} isu tercatat dari sesi Anda.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {daftar.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada isu yang cocok dengan filter.
            </p>
          ) : (
            daftar.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium">
                    {item.sub_isu} · {labelSubIsu(item.sub_isu)}
                    {item.urgensi === "U1" && (
                      <span className="ml-2 rounded-md bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                        U1
                      </span>
                    )}
                  </p>
                  {item.ringkasan && (
                    <p className="text-sm text-muted-foreground">{item.ringkasan}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {item.kode_sesi} · {item.tanggal_sesi} · Jalur {item.jalur} ·
                    Izin eskalasi {item.izin_eskalasi}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm">
                    {LABEL_STATUS_TINDAK_LANJUT[item.status_tindak_lanjut] ??
                      item.status_tindak_lanjut}
                  </span>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={`Ubah tindak lanjut isu ${item.id}`}
                    onClick={() => bukaDialog(item)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dipilih !== null}
        onOpenChange={(open) => !open && setDipilih(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tindak lanjut isu</DialogTitle>
            <DialogDescription>
              {dipilih
                ? `${dipilih.sub_isu} · ${labelSubIsu(dipilih.sub_isu)}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Field>
              <FieldLabel>Status tindak lanjut</FieldLabel>
              <Select value={status} onValueChange={(v) => setStatus(v ?? "baru")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPSI_STATUS_TINDAK_LANJUT.map((o) => (
                    <SelectItem key={o.code} value={o.code}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>Penanggung jawab</FieldLabel>
              <Select
                value={penanggungJawab}
                onValueChange={(v) => setPenanggungJawab(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Belum ditentukan" />
                </SelectTrigger>
                <SelectContent>
                  {profilAwal.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="tenggat">Tenggat</FieldLabel>
              <Input
                id="tenggat"
                type="date"
                value={tenggat}
                onChange={(e) => setTenggat(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="catatan">Catatan tindak lanjut</FieldLabel>
              <Textarea
                id="catatan"
                rows={4}
                maxLength={1000}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </Field>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDipilih(null)}>
              Batal
            </Button>
            <Button onClick={simpan} disabled={sibuk}>
              {sibuk ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
