"use client";

/**
 * Halaman Editor To-Do List bergaya Google Docs:
 * - Bar metadata To-Do (Status, Prioritas, PIC, Tenggat + badge Terlewat otomatis, Visibilitas)
 * - Judul dokumen besar + autosave
 * - Kertas dokumen Tiptap dengan paste/upload gambar & menu klik kanan (align/crop/replace)
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  ChevronsUpDown,
  Globe,
  Loader2,
  Lock,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { SimpleEditor } from "@/components/tiptap-templates/simple/simple-editor";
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
import {
  hapusCatatan,
  simpanCatatan,
  simpanJudul,
  simpanMetadataTodo,
  ubahVisibilitas,
} from "@/lib/actions/follow-up";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  LABEL_STATUS_TODO,
  pecahNamaPic,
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

type StatusSimpan = "idle" | "saving" | "saved" | "error";
const DELAY_SIMPAN_JUDUL = 800;

export function HalamanEditor({
  catatan,
  adalahPemilik,
  daftarStaf,
  hariIniWita,
}: HalamanEditorProps) {
  const router = useRouter();

  const [judul, setJudul] = useState(catatan.judul ?? "");
  const [visibilitas, setVisibilitas] = useState<"pribadi" | "publik">(
    catatan.visibilitas
  );
  const [statusTodo, setStatusTodo] = useState<StatusTodo>(catatan.status);
  const [prioritas, setPrioritas] = useState<PrioritasTodo>(catatan.prioritas);
  const [picIds, setPicIds] = useState<string[]>(() => {
    if (catatan.pic_ids && catatan.pic_ids.length > 0) {
      return Array.from(new Set(catatan.pic_ids));
    }
    const namaAwal = pecahNamaPic(catatan.pic_nama);
    if (namaAwal.length > 0) {
      const cocokIds: string[] = [];
      for (const nama of namaAwal) {
        const staf = daftarStaf.find(
          (s) => s.nama.trim().toLowerCase() === nama.toLowerCase()
        );
        if (staf && !cocokIds.includes(staf.id)) {
          cocokIds.push(staf.id);
        }
      }
      if (cocokIds.length > 0) return cocokIds;
    }
    return catatan.pic_id ? [catatan.pic_id] : [];
  });
  const [picNama, setPicNama] = useState<string>(catatan.pic_nama ?? "");
  const [picPopoverOpen, setPicPopoverOpen] = useState(false);
  const [cariPic, setCariPic] = useState("");
  const [tenggat, setTenggat] = useState<string>(catatan.tenggat ?? "");

  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [visibilitasDialogOpen, setVisibilitasDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [statusEditor, setStatusEditor] = useState<StatusSimpan>("idle");
  const [statusJudul, setStatusJudul] = useState<StatusSimpan>("idle");

  const judulRef = useRef(catatan.judul ?? "");
  const judulTersimpanRef = useRef(catatan.judul ?? "");

  const saveStatus: StatusSimpan =
    statusEditor === "saving" || statusJudul === "saving"
      ? "saving"
      : statusEditor === "error" || statusJudul === "error"
        ? "error"
        : statusEditor === "saved" || statusJudul === "saved"
          ? "saved"
          : "idle";

  const simpanJudulSekarang = useCallback(async () => {
    if (!adalahPemilik) return;
    const sekarang = judulRef.current;
    if (sekarang === judulTersimpanRef.current) return;

    setStatusJudul("saving");
    const hasil = await simpanJudul(catatan.id, sekarang.trim() || null);
    if (hasil.berhasil) {
      judulTersimpanRef.current = sekarang;
      setStatusJudul("saved");
    } else {
      setStatusJudul("error");
      toast.error(hasil.galat);
    }
  }, [adalahPemilik, catatan.id]);

  useEffect(() => {
    if (!adalahPemilik) return;
    if (judul === judulTersimpanRef.current) return;

    const timer = setTimeout(simpanJudulSekarang, DELAY_SIMPAN_JUDUL);
    return () => clearTimeout(timer);
  }, [judul, adalahPemilik, simpanJudulSekarang]);

  useEffect(() => {
    return () => {
      void simpanJudulSekarang();
    };
  }, [simpanJudulSekarang]);

  const handleSimpanKonten = useCallback(
    async (json: unknown, teks: string) => {
      if (!adalahPemilik) return;
      const judulSekarang = judulRef.current;
      const ringkasan = teks.substring(0, 200).trim();

      const hasil = await simpanCatatan(catatan.id, {
        judul: judulSekarang.trim() || null,
        isiJson: json,
        isiTeks: teks,
        ringkasan,
        visibilitas,
        status: statusTodo,
        prioritas,
        picId: picIds[0] ?? null,
        picIds,
        picNama: picNama.trim() || null,
        tenggat: tenggat || null,
      });

      if (!hasil.berhasil) {
        throw new Error(hasil.galat);
      }
      judulTersimpanRef.current = judulSekarang;
    },
    [
      adalahPemilik,
      catatan.id,
      visibilitas,
      statusTodo,
      prioritas,
      picIds,
      picNama,
      tenggat,
    ]
  );

  const updateMeta = async (patch: {
    status?: StatusTodo;
    prioritas?: PrioritasTodo;
    picId?: string | null;
    picIds?: string[];
    picNama?: string | null;
    tenggat?: string | null;
  }) => {
    if (!adalahPemilik) return;
    setStatusJudul("saving");
    const res = await simpanMetadataTodo(catatan.id, patch);
    if (res.berhasil) {
      setStatusJudul("saved");
    } else {
      setStatusJudul("error");
      toast.error(res.galat);
    }
  };

  const picTerpilih = useMemo(() => {
    const stafById = new Map(daftarStaf.map((s) => [s.id, s]));
    return picIds
      .map((id) => stafById.get(id))
      .filter((s): s is { id: string; nama: string } => Boolean(s));
  }, [picIds, daftarStaf]);

  const daftarStafTersaring = useMemo(() => {
    const q = cariPic.trim().toLowerCase();
    if (!q) return daftarStaf;
    return daftarStaf.filter((s) => s.nama.toLowerCase().includes(q));
  }, [daftarStaf, cariPic]);

  const simpanPilihanPic = (nextIds: string[]) => {
    const unik = Array.from(new Set(nextIds));
    const stafById = new Map(daftarStaf.map((s) => [s.id, s.nama]));
    const namaList = unik
      .map((id) => stafById.get(id))
      .filter((n): n is string => Boolean(n));
    const gabunganNama = namaList.join(", ");

    setPicIds(unik);
    setPicNama(gabunganNama);
    void updateMeta({
      picIds: unik,
      picId: unik[0] ?? null,
      picNama: gabunganNama || null,
    });
  };

  const togglePic = (stafId: string) => {
    if (!adalahPemilik) return;
    if (picIds.includes(stafId)) {
      simpanPilihanPic(picIds.filter((id) => id !== stafId));
    } else {
      simpanPilihanPic([...picIds, stafId]);
    }
  };

  const ringkasanPicTrigger = useMemo(() => {
    const daftarNama =
      picTerpilih.length > 0
        ? picTerpilih.map((p) => p.nama)
        : pecahNamaPic(picNama);
    if (daftarNama.length === 0) return "Pilih PIC...";
    if (daftarNama.length === 1) return daftarNama[0];
    if (daftarNama.length === 2) return `${daftarNama[0]}, ${daftarNama[1]}`;
    return `${daftarNama[0]}, ${daftarNama[1]} +${daftarNama.length - 2}`;
  }, [picTerpilih, picNama]);

  const handleUbahVisibilitas = async () => {
    const baru = visibilitas === "pribadi" ? "publik" : "pribadi";
    const hasil = await ubahVisibilitas(catatan.id, baru);
    if (hasil.berhasil) {
      setVisibilitas(baru);
      toast.success(
        baru === "publik" ? "To-Do sekarang publik" : "To-Do sekarang pribadi"
      );
    } else {
      toast.error(hasil.galat);
    }
    setVisibilitasDialogOpen(false);
  };

  const handleHapus = async () => {
    setIsDeleting(true);
    const hasil = await hapusCatatan(catatan.id);
    setIsDeleting(false);
    if (hasil.berhasil) {
      toast.success("To-Do berhasil dihapus");
      router.push("/follow-up");
    } else {
      toast.error(hasil.galat);
    }
  };

  const isPrivate = visibilitas === "pribadi";
  const terlewat = apakahTodoTerlewat(tenggat || null, statusTodo, hariIniWita);

  return (
    <div className="space-y-4">
      {/* Top Bar Dokumen */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/follow-up" />}
          >
            <ArrowLeft className="mr-1.5 size-4" />
            To-Do List
          </Button>

          <Badge variant={isPrivate ? "secondary" : "outline"} className="gap-1">
            {isPrivate ? (
              <Lock className="size-3" />
            ) : (
              <Globe className="size-3" />
            )}
            {isPrivate ? "Pribadi" : "Publik"}
          </Badge>

          {terlewat && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="size-3" />
              Terlewat
            </Badge>
          )}

          {!adalahPemilik && (
            <span className="text-xs text-muted-foreground">
              oleh {catatan.profil?.nama || "Tim"} (Hanya baca)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {adalahPemilik && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {saveStatus === "saving" && (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Menyimpan...
                </>
              )}
              {saveStatus === "saved" && (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  Tersimpan
                </>
              )}
              {saveStatus === "error" && (
                <>
                  <AlertCircle className="size-3.5 text-destructive" />
                  Gagal simpan
                </>
              )}
            </span>
          )}

          {adalahPemilik && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibilitasDialogOpen(true)}
              >
                {isPrivate ? (
                  <>
                    <Globe className="mr-1.5 size-3.5" />
                    Jadikan Publik
                  </>
                ) : (
                  <>
                    <Lock className="mr-1.5 size-3.5" />
                    Jadikan Pribadi
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setHapusDialogOpen(true)}
                title="Hapus To-Do"
              >
                <Trash2 className="size-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Bar Metadata To-Do (Status, Prioritas, PIC Multi, Tenggat) */}
      <div className="space-y-3 rounded-xl border bg-card p-3.5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground">Status</p>
            <Select
              value={statusTodo}
              disabled={!adalahPemilik}
              onValueChange={(v) => {
                if (!v) return;
                const next = v as StatusTodo;
                setStatusTodo(next);
                void updateMeta({ status: next });
              }}
            >
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue>
                  {(val: string | null) =>
                    val
                      ? (LABEL_STATUS_TODO[val as StatusTodo] ?? val)
                      : "Status"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUS_TODO.map((st) => (
                  <SelectItem key={st} value={st}>
                    {LABEL_STATUS_TODO[st]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              Prioritas
            </p>
            <Select
              value={prioritas}
              disabled={!adalahPemilik}
              onValueChange={(v) => {
                if (!v) return;
                const next = v as PrioritasTodo;
                setPrioritas(next);
                void updateMeta({ prioritas: next });
              }}
            >
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue>
                  {(val: string | null) =>
                    val
                      ? (LABEL_PRIORITAS_TODO[val as PrioritasTodo] ?? val)
                      : "Prioritas"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PRIORITAS_TODO.map((pr) => (
                  <SelectItem key={pr} value={pr}>
                    {LABEL_PRIORITAS_TODO[pr]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <Users className="size-3" />
              PIC (Bisa lebih dari 1)
            </p>
            <Popover
              open={picPopoverOpen}
              onOpenChange={(open) => {
                setPicPopoverOpen(open);
                if (!open) setCariPic("");
              }}
            >
              <PopoverTrigger
                disabled={!adalahPemilik}
                render={
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!adalahPemilik}
                    className="h-9 w-full justify-between px-3 text-xs font-normal"
                  />
                }
              >
                <span className="truncate">
                  {ringkasanPicTrigger}
                </span>
                <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-60" />
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={cariPic}
                    onChange={(e) => setCariPic(e.target.value)}
                    placeholder="Cari nama PIC..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>

                <div className="mt-2 max-h-52 space-y-0.5 overflow-y-auto pr-0.5">
                  {daftarStafTersaring.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      Tidak ada nama yang cocok
                    </p>
                  ) : (
                    daftarStafTersaring.map((staf) => {
                      const terpilih = picIds.includes(staf.id);
                      return (
                        <label
                          key={staf.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-accent ${
                            terpilih ? "bg-accent/60 font-medium" : ""
                          }`}
                        >
                          <Checkbox
                            checked={terpilih}
                            onCheckedChange={() => togglePic(staf.id)}
                          />
                          <span className="truncate">{staf.nama}</span>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                  <span>{picIds.length} PIC terpilih</span>
                  {picIds.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => simpanPilihanPic([])}
                    >
                      Kosongkan
                    </Button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1">
            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <Calendar className="size-3" />
              Tenggat Waktu
            </p>
            <Input
              type="date"
              value={tenggat}
              disabled={!adalahPemilik}
              onChange={(e) => {
                const val = e.target.value;
                setTenggat(val);
                void updateMeta({ tenggat: val || null });
              }}
              className={`h-9 text-xs ${terlewat ? "border-destructive text-destructive" : ""}`}
            />
          </div>
        </div>

        {(picTerpilih.length > 0 || pecahNamaPic(picNama).length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
            <span className="mr-1 text-[11px] font-medium text-muted-foreground">
              PIC Ditugaskan:
            </span>
            {picTerpilih.length > 0
              ? picTerpilih.map((staf) => (
                  <Badge
                    key={staf.id}
                    variant="secondary"
                    className="gap-1 pr-1 text-xs font-normal"
                  >
                    <span>{staf.nama}</span>
                    {adalahPemilik && (
                      <button
                        type="button"
                        onClick={() => togglePic(staf.id)}
                        className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground"
                        aria-label={`Hapus ${staf.nama} dari PIC`}
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </Badge>
                ))
              : pecahNamaPic(picNama).map((nama) => (
                  <Badge
                    key={nama}
                    variant="secondary"
                    className="text-xs font-normal"
                  >
                    {nama}
                  </Badge>
                ))}
          </div>
        )}
      </div>

      {/* Judul Dokumen Besar ala Google Docs */}
      <div className="px-1">
        {adalahPemilik ? (
          <Input
            value={judul}
            onChange={(e) => {
              setJudul(e.target.value);
              judulRef.current = e.target.value;
              setStatusJudul("saving");
            }}
            placeholder="Judul To-Do / Dokumen tanpa judul..."
            className="h-auto border-0 bg-transparent px-0 py-1 text-2xl font-bold shadow-none focus-visible:ring-0 sm:text-3xl"
          />
        ) : (
          <h1 className="text-2xl font-bold sm:text-3xl">
            {judul || "Tanpa judul"}
          </h1>
        )}
      </div>

      {/* Editor Google Docs-style */}
      <SimpleEditor
        key={catatan.id}
        content={catatan.isi_json}
        editable={adalahPemilik}
        onSave={handleSimpanKonten}
        onStatusChange={setStatusEditor}
        saveDelay={1200}
      />

      {/* Dialog Hapus */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus To-Do?</DialogTitle>
            <DialogDescription>
              To-Do ini akan dihapus permanen dan tidak dapat dikembalikan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setHapusDialogOpen(false)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleHapus}
              disabled={isDeleting}
            >
              {isDeleting ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Visibilitas */}
      <Dialog
        open={visibilitasDialogOpen}
        onOpenChange={setVisibilitasDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isPrivate ? "Jadikan To-Do Publik?" : "Jadikan To-Do Pribadi?"}
            </DialogTitle>
            <DialogDescription>
              {isPrivate
                ? "Semua anggota tim yang login akan dapat melihat To-Do ini."
                : "Hanya Anda yang dapat melihat dan mengedit To-Do ini."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVisibilitasDialogOpen(false)}
            >
              Batal
            </Button>
            <Button type="button" onClick={handleUbahVisibilitas}>
              Konfirmasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
