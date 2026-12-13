"use client";

/**
 * Halaman Editor Catatan Follow Up
 * Mode editor untuk pemilik, mode baca untuk bukan pemilik
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SimpleEditor } from "@/components/tiptap-templates/simple/simple-editor";
import { ArrowLeft, Trash2, Lock, Globe, Loader2, Check, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import {
  simpanCatatan,
  simpanJudul,
  hapusCatatan,
  ubahVisibilitas,
} from "@/lib/actions/follow-up";

interface CatatanData {
  id: string;
  judul: string | null;
  isi_json: unknown;
  visibilitas: string;
  pemilik_id: string;
  dibuat_di: string;
  diperbarui_di: string;
  profil?: { nama: string };
}

interface HalamanEditorProps {
  catatan: CatatanData | null;
  adalahPemilik: boolean;
  profilId: string;
}

type StatusSimpan = "idle" | "saving" | "saved" | "error";

/** Delay autosave judul (ms) */
const DELAY_SIMPAN_JUDUL = 1000;

export function HalamanEditor({ catatan, adalahPemilik, profilId }: HalamanEditorProps) {
  const router = useRouter();

  // State
  const [judul, setJudul] = useState(catatan?.judul ?? "");
  const [visibilitas, setVisibilitas] = useState(catatan?.visibilitas ?? "pribadi");
  const [initialContent, setInitialContent] = useState(catatan?.isi_json);

  // Dialog states
  const [hapusDialogOpen, setHapusDialogOpen] = useState(false);
  const [visibilitasDialogOpen, setVisibilitasDialogOpen] = useState(false);

  // Loading states
  const [isDeleting, setIsDeleting] = useState(false);

  // Status simpan dipisah per sumber agar tidak saling menimpa
  const [statusEditor, setStatusEditor] = useState<StatusSimpan>("idle");
  const [statusJudul, setStatusJudul] = useState<StatusSimpan>("idle");

  // Ref: nilai terbaru yang selalu bisa dibaca dari callback tanpa closure basi
  const judulRef = useRef(catatan?.judul ?? "");
  const judulTersimpanRef = useRef(catatan?.judul ?? "");
  const catatanIdRef = useRef(catatan?.id);
  const adalahPemilikRef = useRef(adalahPemilik);

  catatanIdRef.current = catatan?.id;
  adalahPemilikRef.current = adalahPemilik;

  // Status gabungan untuk indikator
  const saveStatus: StatusSimpan =
    statusEditor === "saving" || statusJudul === "saving"
      ? "saving"
      : statusEditor === "error" || statusJudul === "error"
        ? "error"
        : statusEditor === "saved" || statusJudul === "saved"
          ? "saved"
          : "idle";

  // Inisialisasi hanya saat berganti catatan (bukan setiap prop berubah),
  // supaya judul yang sedang diketik tidak tertimpa data dari server
  useEffect(() => {
    if (!catatan) return;

    const judulAwal = catatan.judul ?? "";
    setJudul(judulAwal);
    judulRef.current = judulAwal;
    judulTersimpanRef.current = judulAwal;
    setVisibilitas(catatan.visibilitas);
    setInitialContent(catatan.isi_json);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catatan?.id]);

  // Simpan judul saat ini jika berbeda dari yang terakhir tersimpan
  const simpanJudulSekarang = useCallback(async () => {
    const id = catatanIdRef.current;
    if (!id || !adalahPemilikRef.current) return;

    const judulSekarang = judulRef.current;
    if (judulSekarang === judulTersimpanRef.current) return;

    setStatusJudul("saving");
    const hasil = await simpanJudul(id, judulSekarang.trim() || null);

    if (hasil.berhasil) {
      judulTersimpanRef.current = judulSekarang;
      setStatusJudul("saved");
    } else {
      setStatusJudul("error");
      toast.error(hasil.galat);
    }
  }, []);

  // Autosave judul dengan debounce
  useEffect(() => {
    if (!adalahPemilik || !catatan?.id) return;
    if (judul === judulTersimpanRef.current) return;

    setStatusJudul("saving");
    const timer = setTimeout(simpanJudulSekarang, DELAY_SIMPAN_JUDUL);

    return () => clearTimeout(timer);
  }, [judul, adalahPemilik, catatan?.id, simpanJudulSekarang]);

  // Simpan sisa perubahan judul saat komponen ditutup (misal klik tombol kembali)
  useEffect(() => {
    return () => {
      void simpanJudulSekarang();
    };
  }, [simpanJudulSekarang]);

  // Autosave handler editor: judul dibaca dari ref, bukan dari closure
  const handleSimpan = useCallback(
    async (json: unknown, teks: string) => {
      if (!catatan || !adalahPemilik) return;

      const judulSekarang = judulRef.current;
      const ringkasan = teks.substring(0, 200).trim();

      const hasil = await simpanCatatan(catatan.id, {
        judul: judulSekarang.trim() || null,
        isiJson: json,
        isiTeks: teks,
        ringkasan,
        visibilitas,
      });

      if (!hasil.berhasil) {
        throw new Error(hasil.galat);
      }

      // Judul ikut tersimpan bersama konten, tidak perlu simpan ulang
      judulTersimpanRef.current = judulSekarang;
    },
    [catatan, adalahPemilik, visibilitas]
  );

  // Handle ubah judul
  const handleUbahJudul = (e: React.ChangeEvent<HTMLInputElement>) => {
    setJudul(e.target.value);
    judulRef.current = e.target.value;
  };

  // Handle hapus
  const handleHapus = async () => {
    if (!catatan) return;

    setIsDeleting(true);
    const hasil = await hapusCatatan(catatan.id);
    setIsDeleting(false);

    if (hasil.berhasil) {
      toast.success("Catatan berhasil dihapus");
      router.push("/follow-up");
    } else {
      toast.error(hasil.galat);
    }
  };

  // Handle ubah visibilitas
  const handleUbahVisibilitas = async () => {
    if (!catatan) return;

    const visibilitasBaru = visibilitas === "pribadi" ? "publik" : "pribadi";

    const hasil = await ubahVisibilitas(catatan.id, visibilitasBaru);

    if (hasil.berhasil) {
      setVisibilitas(visibilitasBaru);
      toast.success(
        visibilitasBaru === "publik"
          ? "Catatan sekarang publik"
          : "Catatan sekarang pribadi"
      );
    } else {
      toast.error(hasil.galat);
    }

    setVisibilitasDialogOpen(false);
  };

  // Loading state
  if (!catatan) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isPrivate = visibilitas === "pribadi";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            nativeButton={false}
            render={<Link href="/follow-up" />}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Badge variant={isPrivate ? "secondary" : "outline"} className="gap-1">
              {isPrivate ? (
                <Lock className="size-3" />
              ) : (
                <Globe className="size-3" />
              )}
              {isPrivate ? "Pribadi" : "Publik"}
            </Badge>
            {!adalahPemilik && (
              <span className="text-sm text-muted-foreground">
                oleh {catatan.profil?.nama || "Unknown"}
              </span>
            )}
            {/* Indikator status simpan */}
            {adalahPemilik && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {saveStatus === "saving" && (
                  <>
                    <Loader2 className="size-3 animate-spin" />
                    Menyimpan...
                  </>
                )}
                {saveStatus === "saved" && (
                  <>
                    <Check className="size-3 text-green-500" />
                    Tersimpan
                  </>
                )}
                {saveStatus === "error" && (
                  <>
                    <AlertCircle className="size-3 text-destructive" />
                    Gagal menyimpan
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Aksi untuk pemilik */}
        {adalahPemilik && (
          <div className="flex items-center gap-2">
            {/* Tombol ubah visibilitas */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVisibilitasDialogOpen(true)}
            >
              {isPrivate ? (
                <>
                  <Globe className="size-4 mr-2" />
                  Jadikan Publik
                </>
              ) : (
                <>
                  <Lock className="size-4 mr-2" />
                  Jadikan Pribadi
                </>
              )}
            </Button>

            {/* Tombol hapus */}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setHapusDialogOpen(true)}
            >
              <Trash2 className="size-4 mr-2" />
              Hapus
            </Button>
          </div>
        )}
      </div>

      {/* Editor */}
      <div className="space-y-4">
        {/* Judul: autosave dengan debounce, dan langsung simpan saat kehilangan fokus */}
        <Input
          placeholder="Judul catatan..."
          value={judul}
          onChange={handleUbahJudul}
          onBlur={simpanJudulSekarang}
          disabled={!adalahPemilik}
          className="text-xl font-bold border-none shadow-none px-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/50"
        />

        {/* Konten editor dengan autosave */}
        <div className="w-full max-w-5xl overflow-auto">
          <SimpleEditor
            content={initialContent}
            editable={adalahPemilik}
            onSave={handleSimpan}
            onStatusChange={setStatusEditor}
            saveDelay={1500}
          />
        </div>
      </div>

      {/* Dialog Hapus */}
      <Dialog open={hapusDialogOpen} onOpenChange={setHapusDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hapus Catatan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus catatan ini? Tindakan ini tidak dapat
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHapusDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleHapus}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Hapus"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ubah Visibilitas */}
      <Dialog open={visibilitasDialogOpen} onOpenChange={setVisibilitasDialogOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>
              {visibilitas === "pribadi" ? "Jadikan Publik?" : "Jadikan Pribadi?"}
            </DialogTitle>
            <DialogDescription>
              {visibilitas === "pribadi"
                ? "Catatan ini akan bisa dilihat oleh semua pengguna yang login."
                : "Catatan ini hanya akan bisa dilihat oleh Anda."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVisibilitasDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleUbahVisibilitas}>
              {visibilitas === "pribadi" ? "Jadikan Publik" : "Jadikan Pribadi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}