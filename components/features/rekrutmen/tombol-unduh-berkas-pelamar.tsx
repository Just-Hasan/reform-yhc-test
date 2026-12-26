"use client";

/**
 * Tombol unduh semua berkas milik satu kandidat (CV + Cover Letter + Dokumen Tambahan + Hasil Tes)
 * dalam satu arsip ZIP berfolder rapi.
 */

import { useState } from "react";
import { FolderArchive, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function TombolUnduhBerkasPelamar({
  lamaranId,
  namaPelamar,
}: {
  lamaranId: number;
  namaPelamar: string;
}) {
  const [sedangUnduh, setSedangUnduh] = useState(false);

  const handleUnduh = async () => {
    setSedangUnduh(true);
    try {
      const res = await fetch("/api/rekrutmen/pelamar/unduh-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [lamaranId] }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          galat?: string;
        } | null;
        toast.error(err?.galat ?? "Gagal mengemas berkas pelamar.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const namaAman = namaPelamar
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);
      a.href = url;
      a.download = `berkas-${namaAman || lamaranId}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Semua berkas kandidat berhasil diunduh (.zip).");
    } catch {
      toast.error("Gagal menghubungi server saat mengunduh arsip.");
    } finally {
      setSedangUnduh(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleUnduh}
      disabled={sedangUnduh}
    >
      {sedangUnduh ? (
        <Loader2 className="mr-1.5 size-4 animate-spin" />
      ) : (
        <FolderArchive className="mr-1.5 size-4" />
      )}
      Unduh Semua Berkas (.zip)
    </Button>
  );
}
