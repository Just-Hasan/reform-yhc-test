"use client";

/**
 * Kontrol status proses rekrutmen untuk seorang pelamar.
 * Dilengkapi label Base UI Select rapi, catatan opsional, dan opsi kirim email notifikasi.
 */

import { useState, useTransition } from "react";
import { Loader2, Mail } from "lucide-react";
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
import { ubahStatusLamaran } from "@/lib/actions/lamaran-hcm";
import { LABEL_STATUS_LAMARAN } from "@/lib/status";

const STATUS_DEFAULT_EMAIL = new Set([
  "wawancara",
  "ditawarkan",
  "diterima",
  "ditolak",
]);

export function AksiStatusLamaran({
  id,
  statusAwal,
}: {
  id: number;
  statusAwal: string;
}) {
  const [statusTersimpan, setStatusTersimpan] = useState(statusAwal);
  const [status, setStatus] = useState(statusAwal);
  const [catatan, setCatatan] = useState("");
  const [kirimEmail, setKirimEmail] = useState(
    STATUS_DEFAULT_EMAIL.has(statusAwal)
  );
  const [isPending, startTransition] = useTransition();

  const adaPerubahan = status !== statusTersimpan || catatan.trim().length > 0;

  const handleSimpan = () => {
    startTransition(async () => {
      const hasil = await ubahStatusLamaran(id, status, {
        kirimEmail,
        catatan: catatan.trim() || null,
      });

      if (!hasil.berhasil) {
        toast.error(hasil.galat);
        return;
      }

      setStatusTersimpan(status);
      setCatatan("");
      toast.success(hasil.pesan ?? "Status pelamar diperbarui.");
    });
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`status-lamaran-${id}`}>Status Proses</Label>
        <Select
          value={status}
          onValueChange={(nilai) => {
            if (!nilai) return;
            setStatus(nilai);
            setKirimEmail(STATUS_DEFAULT_EMAIL.has(nilai));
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
            {Object.entries(LABEL_STATUS_LAMARAN).map(([nilai, label]) => (
              <SelectItem key={nilai} value={nilai}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`catatan-lamaran-${id}`} className="text-xs">
          Catatan untuk Kandidat (Opsional)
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
