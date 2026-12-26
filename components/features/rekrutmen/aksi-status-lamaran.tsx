"use client";

/**
 * Kontrol status proses rekrutmen 10 tahap HRMS untuk seorang pelamar.
 *
 * Fitur:
 * - Menyesuaikan tahapan aktif lowongan (tahap opsional yang tidak diaktifkan disembunyikan kecuali sedang aktif).
 * - Saat memilih `Tes Tertulis`, tampil opsi Mode (`Online` / `Offline`), Sub-Status (`Menunggu upload`, `Sedang direview`, `Lolos ke tahap wawancara`), dan Instruksi Tes Online.
 * - Saat memilih `Ditolak`, tampil pratinjau ucapan penolakan otomatis sesuai tahap terakhir kandidat.
 */

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Info, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  perbaruiDetailTesTertulis,
  ubahStatusLamaran,
} from "@/lib/actions/lamaran-hcm";
import { LABEL_STATUS_LAMARAN } from "@/lib/status";
import {
  buatPesanPenolakanOtomatis,
  DEFINISI_TAHAP_REKRUTMEN,
  LABEL_SUB_STATUS_TES,
  normalisasiStatusRekrutmen,
  STATUS_REKRUTMEN,
  SUB_STATUS_TES,
  type ModeTesTertulis,
  type StatusRekrutmen,
  type SubStatusTes,
} from "@/lib/rekrutmen/tahapan";

interface AksiStatusLamaranProps {
  id: number;
  statusAwal: string;
  judulLowongan?: string;
  tahapanLowongan?: StatusRekrutmen[];
  modeTesAwal?: ModeTesTertulis | null;
  subStatusTesAwal?: SubStatusTes | null;
  instruksiTesAwal?: string | null;
}

export function AksiStatusLamaran({
  id,
  statusAwal,
  judulLowongan = "posisi yang dilamar",
  tahapanLowongan,
  modeTesAwal = null,
  subStatusTesAwal = null,
  instruksiTesAwal = null,
}: AksiStatusLamaranProps) {
  const router = useRouter();
  const statusNormAwal = normalisasiStatusRekrutmen(statusAwal);

  const [statusTersimpan, setStatusTersimpan] =
    useState<StatusRekrutmen>(statusNormAwal);
  const [status, setStatus] = useState<StatusRekrutmen>(statusNormAwal);
  const [modeTes, setModeTes] = useState<ModeTesTertulis>(
    modeTesAwal ?? "online"
  );
  const [subStatusTes, setSubStatusTes] = useState<SubStatusTes>(
    subStatusTesAwal ?? "menunggu_upload"
  );
  const [instruksiTes, setInstruksiTes] = useState(instruksiTesAwal ?? "");
  const [catatan, setCatatan] = useState("");
  const [kirimEmail, setKirimEmail] = useState(
    DEFINISI_TAHAP_REKRUTMEN[statusNormAwal].emailDefaultAktif
  );
  const [isPending, startTransition] = useTransition();

  // Filter daftar tahapan sesuai konfigurasi lowongan, tapi selalu sertakan status saat ini
  const daftarTahapTampil = useMemo(() => {
    const aktifSet = new Set<StatusRekrutmen>(
      tahapanLowongan && tahapanLowongan.length > 0
        ? tahapanLowongan
        : STATUS_REKRUTMEN
    );
    aktifSet.add(statusTersimpan);
    return STATUS_REKRUTMEN.filter((kode) => aktifSet.has(kode));
  }, [tahapanLowongan, statusTersimpan]);

  const adaPerubahanTes =
    status === "tes_tertulis" &&
    (modeTes !== (modeTesAwal ?? "online") ||
      subStatusTes !== (subStatusTesAwal ?? "menunggu_upload") ||
      instruksiTes.trim() !== (instruksiTesAwal ?? "").trim());

  const adaPerubahan =
    status !== statusTersimpan || catatan.trim().length > 0 || adaPerubahanTes;

  const pratinjauPenolakan = useMemo(() => {
    if (status !== "ditolak") return null;
    const tahapSebelum =
      statusTersimpan !== "ditolak" ? statusTersimpan : "ditinjau";
    return buatPesanPenolakanOtomatis(tahapSebelum, judulLowongan);
  }, [status, statusTersimpan, judulLowongan]);

  const handleSimpan = () => {
    startTransition(async () => {
      const hasil = await ubahStatusLamaran(id, status, {
        kirimEmail,
        catatan: catatan.trim() || null,
        modeTesTertulis: status === "tes_tertulis" ? modeTes : null,
        subStatusTes: status === "tes_tertulis" ? subStatusTes : null,
        instruksiTes:
          status === "tes_tertulis" ? instruksiTes.trim() || null : null,
      });

      if (!hasil.berhasil) {
        toast.error(hasil.galat);
        return;
      }

      setStatusTersimpan(status);
      setCatatan("");
      toast.success(hasil.pesan ?? "Status pelamar diperbarui.");
      router.refresh();
    });
  };

  const handleLolosKeWawancara = () => {
    startTransition(async () => {
      const hasil = await perbaruiDetailTesTertulis(id, {
        modeTesTertulis: modeTes,
        subStatusTes: "lolos_wawancara",
        instruksiTes: instruksiTes.trim() || null,
        lanjutKeWawancara: true,
      });

      if (!hasil.berhasil) {
        toast.error(hasil.galat);
        return;
      }

      setStatusTersimpan("wawancara_1");
      setStatus("wawancara_1");
      setSubStatusTes("lolos_wawancara");
      toast.success(hasil.pesan ?? "Dipindahkan ke Wawancara Tahap 1.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`status-lamaran-${id}`}>Tahap Proses (HRMS)</Label>
        <Select
          value={status}
          onValueChange={(nilai) => {
            if (!nilai) return;
            const norm = normalisasiStatusRekrutmen(nilai);
            setStatus(norm);
            setKirimEmail(DEFINISI_TAHAP_REKRUTMEN[norm].emailDefaultAktif);
          }}
          disabled={isPending}
        >
          <SelectTrigger id={`status-lamaran-${id}`} className="w-full">
            <SelectValue>
              {(val: string | null) =>
                val ? (LABEL_STATUS_LAMARAN[val] ?? val) : "Pilih status"
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {daftarTahapTampil.map((kode) => {
              const def = DEFINISI_TAHAP_REKRUTMEN[kode];
              return (
                <SelectItem key={kode} value={kode}>
                  {def.namaInternal}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground">
          Tampil di portal publik sebagai:{" "}
          <span className="font-medium text-foreground">
            {DEFINISI_TAHAP_REKRUTMEN[status].parentLabel}
          </span>
        </p>
      </div>

      {/* Pengaturan khusus tahap Tes Tertulis */}
      {status === "tes_tertulis" && (
        <div className="space-y-2.5 rounded-lg border border-indigo-500/25 bg-indigo-500/[0.04] p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Mode Tes</Label>
              <Select
                value={modeTes}
                onValueChange={(v) => {
                  if (v === "online" || v === "offline") setModeTes(v);
                }}
                disabled={isPending}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue>
                    {(v: string | null) =>
                      v === "offline" ? "Offline" : "Online"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Online (Upload Portal)</SelectItem>
                  <SelectItem value="offline">Offline (Tatap Muka)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Sub-Status Tes</Label>
              <Select
                value={subStatusTes}
                onValueChange={(v) => {
                  if (v && (SUB_STATUS_TES as readonly string[]).includes(v)) {
                    setSubStatusTes(v as SubStatusTes);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue>
                    {(v: string | null) =>
                      v
                        ? (LABEL_SUB_STATUS_TES[v as SubStatusTes] ?? v)
                        : "Sub-status"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SUB_STATUS_TES.map((kode) => (
                    <SelectItem key={kode} value={kode}>
                      {LABEL_SUB_STATUS_TES[kode]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {modeTes === "online" && (
            <div className="space-y-1">
              <Label htmlFor={`instruksi-tes-${id}`} className="text-xs">
                Instruksi / Tautan Soal Tes Online (Opsional)
              </Label>
              <Textarea
                id={`instruksi-tes-${id}`}
                rows={2}
                maxLength={800}
                value={instruksiTes}
                onChange={(e) => setInstruksiTes(e.target.value)}
                placeholder="Contoh: Unduh soal di link berikut lalu unggah jawaban PDF sebelum Jumat pukul 17.00 WITA."
                disabled={isPending}
                className="text-xs"
              />
            </div>
          )}

          {statusTersimpan === "tes_tertulis" && (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              className="w-full justify-center gap-1.5 text-xs"
              disabled={isPending}
              onClick={handleLolosKeWawancara}
            >
              Lolos Tes → Pindah ke Wawancara Tahap 1
              <ArrowRight className="size-3" />
            </Button>
          )}
        </div>
      )}

      {/* Pratinjau ucapan penolakan otomatis kontekstual */}
      {pratinjauPenolakan && (
        <div className="space-y-1 rounded-lg border border-rose-500/25 bg-rose-500/[0.04] p-3 text-xs">
          <p className="flex items-center gap-1.5 font-medium text-rose-700 dark:text-rose-300">
            <Info className="size-3.5 shrink-0" />
            Ucapan Penolakan Otomatis (dari tahap{" "}
            {DEFINISI_TAHAP_REKRUTMEN[
              statusTersimpan !== "ditolak" ? statusTersimpan : "ditinjau"
            ].namaInternal}
            )
          </p>
          <p className="leading-relaxed text-muted-foreground">
            {pratinjauPenolakan}
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`catatan-lamaran-${id}`} className="text-xs">
          Catatan Tambahan untuk Kandidat (Opsional)
        </Label>
        <Textarea
          id={`catatan-lamaran-${id}`}
          rows={2}
          maxLength={500}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Tampil di halaman pelacakan & email kandidat..."
          disabled={isPending}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
        <Checkbox
          checked={kirimEmail}
          onCheckedChange={(v) => setKirimEmail(Boolean(v))}
          disabled={isPending}
        />
        <Mail className="size-3.5 text-primary" />
        <span>Kirim notifikasi email ke kandidat</span>
      </label>

      <Button
        type="button"
        size="sm"
        className="w-full"
        onClick={handleSimpan}
        disabled={isPending || !adaPerubahan}
      >
        {isPending ? (
          <>
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            Menyimpan...
          </>
        ) : (
          "Simpan Status"
        )}
      </Button>
    </div>
  );
}
