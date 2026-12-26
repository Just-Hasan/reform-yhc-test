"use client";

/**
 * Halaman Detail To-Do ringan ala Notion (tanpa Tiptap / upload gambar).
 * Menyediakan edit judul, status, prioritas, jadwal + pengingat, tenggat,
 * multi-PIC, visibilitas, dan catatan teks bersih.
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Globe,
  Loader2,
  Lock,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PopoverTanggalReminder,
  type NilaiJadwalTodo,
} from "@/components/features/follow-up/popover-tanggal-reminder";
import { hapusCatatan, simpanMetadataTodo } from "@/lib/actions/follow-up";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  LABEL_STATUS_TODO,
  PRIORITAS_TODO,
  STATUS_TODO,
  type PrioritasTodo,
  type StatusTodo,
  type TodoItemDetail,
} from "@/lib/schemas/follow-up";

interface HalamanEditorProps {
  catatan: TodoItemDetail;
  adalahPemilik: boolean;
  daftarStaf: Array<{ id: string; nama: string }>;
  hariIniWita: string;
}

export function HalamanEditor({
  catatan,
  adalahPemilik,
  daftarStaf,
  hariIniWita,
}: HalamanEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [judul, setJudul] = useState(catatan.judul ?? "");
  const [ringkasan, setRingkasan] = useState(
    catatan.isi_teks || catatan.ringkasan || ""
  );
  const [visibilitas, setVisibilitas] = useState<"pribadi" | "publik">(
    catatan.visibilitas
  );
  const [statusTodo, setStatusTodo] = useState<StatusTodo>(catatan.status);
  const [prioritas, setPrioritas] = useState<PrioritasTodo>(catatan.prioritas);
  const [picIds, setPicIds] = useState<string[]>(catatan.pic_ids ?? []);
  const [tenggat, setTenggat] = useState<string>(catatan.tenggat ?? "");
  const [jadwal, setJadwal] = useState<NilaiJadwalTodo>({
    tanggalMulai: catatan.tanggal_mulai,
    tanggalAkhir: catatan.tanggal_akhir,
    sertakanWaktu: catatan.sertakan_waktu,
    waktuMulai: catatan.waktu_mulai,
    opsiReminder: catatan.opsi_reminder,
  });
  const [hapusOpen, setHapusOpen] = useState(false);

  const terlewat = apakahTodoTerlewat(tenggat || null, statusTodo, hariIniWita);

  const picNamaGabung = picIds
    .map((id) => daftarStaf.find((s) => s.id === id)?.nama)
    .filter((n): n is string => Boolean(n))
    .join(", ");

  const togglePic = (stafId: string) => {
    setPicIds((prev) =>
      prev.includes(stafId)
        ? prev.filter((id) => id !== stafId)
        : [...prev, stafId]
    );
  };

  const handleSimpan = () => {
    if (!adalahPemilik) return;
    startTransition(async () => {
      const res = await simpanMetadataTodo(catatan.id, {
        judul: judul.trim() || null,
        ringkasan: ringkasan.trim(),
        visibilitas,
        status: statusTodo,
        prioritas,
        picIds,
        picNama: picNamaGabung || null,
        tenggat: tenggat || null,
        tanggalMulai: jadwal.tanggalMulai,
        tanggalAkhir: jadwal.tanggalAkhir,
        sertakanWaktu: jadwal.sertakanWaktu,
        waktuMulai: jadwal.waktuMulai,
        opsiReminder: jadwal.opsiReminder,
      });

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }

      toast.success("Tugas disimpan & disinkronkan ke Kalender Kegiatan.");
      router.refresh();
    });
  };

  const handleHapus = () => {
    startTransition(async () => {
      const res = await hapusCatatan(catatan.id);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success("Tugas dihapus.");
      router.push("/follow-up");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/follow-up" />}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Kembali ke To-Do List
        </Button>

        {adalahPemilik && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setVisibilitas((v) => (v === "publik" ? "pribadi" : "publik"))
              }
            >
              {visibilitas === "publik" ? (
                <>
                  <Globe className="mr-1.5 size-3.5 text-emerald-600" />
                  Publik
                </>
              ) : (
                <>
                  <Lock className="mr-1.5 size-3.5" />
                  Pribadi
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSimpan}
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              Simpan
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setHapusOpen(true)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-6">
        <div className="space-y-1.5">
          <Input
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            disabled={!adalahPemilik}
            placeholder="Nama tugas..."
            className="h-auto border-0 px-0 text-2xl font-bold shadow-none focus-visible:ring-0"
          />
          {terlewat && (
            <Badge
              variant="outline"
              className="border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300"
            >
              <AlertTriangle className="mr-1 size-3" />
              Terlewat dari tenggat
            </Badge>
          )}
        </div>

        <div className="grid gap-4 border-y py-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select
              value={statusTodo}
              onValueChange={(v) => {
                if (v && (STATUS_TODO as readonly string[]).includes(v)) {
                  setStatusTodo(v as StatusTodo);
                }
              }}
              disabled={!adalahPemilik}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue>
                  {(v: string | null) =>
                    v ? (LABEL_STATUS_TODO[v as StatusTodo] ?? v) : "Status"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUS_TODO.map((kode) => (
                  <SelectItem key={kode} value={kode}>
                    {LABEL_STATUS_TODO[kode]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Prioritas</Label>
            <Select
              value={prioritas}
              onValueChange={(v) => {
                if (v && (PRIORITAS_TODO as readonly string[]).includes(v)) {
                  setPrioritas(v as PrioritasTodo);
                }
              }}
              disabled={!adalahPemilik}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue>
                  {(v: string | null) =>
                    v
                      ? (LABEL_PRIORITAS_TODO[v as PrioritasTodo] ?? v)
                      : "Prioritas"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PRIORITAS_TODO.map((kode) => (
                  <SelectItem key={kode} value={kode}>
                    {LABEL_PRIORITAS_TODO[kode]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Date & Remind
            </Label>
            <div>
              <PopoverTanggalReminder
                nilai={jadwal}
                hariIniWita={hariIniWita}
                disabled={!adalahPemilik}
                onSimpan={setJadwal}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Due Date</Label>
            <Input
              type="date"
              value={tenggat}
              onChange={(e) => setTenggat(e.target.value)}
              disabled={!adalahPemilik}
              className="h-8 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">PIC</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!adalahPemilik}
                  />
                }
              >
                <Users className="mr-1.5 size-3.5" />
                {picIds.length > 0 ? `${picIds.length} PIC terpilih` : "Pilih PIC"}
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 space-y-1 p-2">
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {daftarStaf.map((staf) => (
                    <label
                      key={staf.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted"
                    >
                      <Checkbox
                        checked={picIds.includes(staf.id)}
                        onCheckedChange={() => togglePic(staf.id)}
                      />
                      <span className="truncate">{staf.nama}</span>
                      {picIds.includes(staf.id) && (
                        <Check className="ml-auto size-3 text-primary" />
                      )}
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            {picNamaGabung && (
              <span className="text-xs text-muted-foreground">
                {picNamaGabung}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="catatan-detail">Catatan Tugas</Label>
          <Textarea
            id="catatan-detail"
            rows={10}
            value={ringkasan}
            onChange={(e) => setRingkasan(e.target.value)}
            disabled={!adalahPemilik}
            placeholder="Tulis rincian tugas atau poin tindak lanjut di sini..."
          />
        </div>
      </div>

      <Dialog open={hapusOpen} onOpenChange={setHapusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Tugas?</DialogTitle>
            <DialogDescription>
              Tugas ini akan dihapus permanen beserta jadwal terkait di Kalender
              Kegiatan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setHapusOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleHapus}
              disabled={isPending}
            >
              {isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
