"use client";

/**
 * Tombol-tombol aksi untuk pekerjaan
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  kirimPersetujuan,
  setujuiPekerjaan,
  kembalikanPekerjaan,
  hapusPekerjaan,
} from "@/lib/actions/pekerjaan";

interface ActionButtonsProps {
  pekerjaanId: number;
  statusPersetujuan: string;
  isOwner: boolean;
  isHcm: boolean;
  isAdmin: boolean;
}

export function ActionButtons({
  pekerjaanId,
  statusPersetujuan,
  isOwner,
  isHcm,
  isAdmin,
}: ActionButtonsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [catatan, setCatatan] = useState("");

  async function handleKirimPersetujuan() {
    setLoading("kirim");
    const hasil = await kirimPersetujuan(pekerjaanId);
    setLoading(null);
    if (hasil.berhasil) {
      router.refresh();
    }
  }

  async function handleSetujui() {
    setLoading("setuju");
    const hasil = await setujuiPekerjaan(pekerjaanId, catatan || undefined);
    setLoading(null);
    if (hasil.berhasil) {
      setApproveDialogOpen(false);
      setCatatan("");
      router.refresh();
    }
  }

  async function handleKembalikan() {
    if (!catatan.trim()) return;
    setLoading("kembalikan");
    const hasil = await kembalikanPekerjaan(pekerjaanId, catatan);
    setLoading(null);
    if (hasil.berhasil) {
      setRejectDialogOpen(false);
      setCatatan("");
      router.refresh();
    }
  }

  async function handleHapus() {
    setLoading("hapus");
    const hasil = await hapusPekerjaan(pekerjaanId);
    setLoading(null);
    if (hasil.berhasil) {
      setDeleteDialogOpen(false);
      router.push("/pekerjaan");
    }
  }

  const canKirim = isOwner && statusPersetujuan === "ditulis";
  const canApprove = (isHcm || isAdmin) && statusPersetujuan === "menunggu_persetujuan";
  const canDelete = isOwner || isAdmin;

  if (!canKirim && !canApprove && !canDelete) {
    return null;
  }

  return (
    <>
      <div className="flex gap-2">
        {canKirim && (
          <Button onClick={handleKirimPersetujuan} disabled={loading === "kirim"}>
            {loading === "kirim" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                Kirim Persetujuan
              </>
            )}
          </Button>
        )}

        {canApprove && (
          <>
            <Button onClick={() => setApproveDialogOpen(true)}>
              Setujui
            </Button>
            <Button variant="destructive" onClick={() => setRejectDialogOpen(true)}>
              Kembalikan
            </Button>
          </>
        )}

        {canDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline">
                  Lainnya
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => setDeleteDialogOpen(true)}
                className="text-destructive"
              >
                Hapus Pekerjaan
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Dialog Setujui */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Setujui Pekerjaan</DialogTitle>
            <DialogDescription>
              Pekerjaan ini akan disetujui dan dilanjutkan.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>Catatan (opsional)</FieldLabel>
            <Textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tambahkan catatan jika diperlukan"
              rows={3}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSetujui} disabled={loading === "setuju"}>
              {loading === "setuju" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Setujui"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Kembalikan */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kembalikan Pekerjaan</DialogTitle>
            <DialogDescription>
              Pekerjaan ini akan dikembalikan ke pembuat untuk direvisi.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>Catatan Revisi *</FieldLabel>
            <Textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Jelaskan bagian yang perlu direvisi"
              rows={3}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleKembalikan}
              disabled={loading === "kembalikan" || !catatan.trim()}
            >
              {loading === "kembalikan" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Kembalikan"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Hapus */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Pekerjaan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus pekerjaan ini? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleHapus} disabled={loading === "hapus"}>
              {loading === "hapus" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Hapus"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
