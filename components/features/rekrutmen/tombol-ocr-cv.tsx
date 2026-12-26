"use client";

/**
 * Tombol Scan OCR CV Non-ATS langsung di browser HR (100% gratis).
 *
 * Alur:
 * 1. Unduh PDF terautentikasi dari `/api/rekrutmen/pelamar/[id]/cv`.
 * 2. Render halaman 1–2 ke `<canvas>` browser via `unpdf` (`getDocumentProxy`).
 * 3. Jalankan `tesseract.js` (`ind+eng`, di-import dinamis agar bundle awal tetap ringan).
 * 4. Kirim teks hasil OCR ke server via `simpanTeksOcrCvLamaran` untuk langsung dihitung kecocokannya.
 */

import { useState } from "react";
import { Loader2, ScanText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { simpanTeksOcrCvLamaran } from "@/lib/actions/lamaran-hcm";

interface TombolOcrCvProps {
  lamaranId: number;
  ukuran?: "xs" | "sm";
  label?: string;
  onSelesai?: (hasil: { skor: number; kataKunciCocok: string[] }) => void;
}

export function TombolOcrCv({
  lamaranId,
  ukuran = "xs",
  label = "Scan OCR",
  onSelesai,
}: TombolOcrCvProps) {
  const [sedangScan, setSedangScan] = useState(false);
  const [progresTeks, setProgresTeks] = useState("");

  const handleScan = async () => {
    setSedangScan(true);
    setProgresTeks("Mengunduh PDF...");

    try {
      const res = await fetch(`/api/rekrutmen/pelamar/${lamaranId}/cv`, {
        cache: "no-store",
      });
      if (!res.ok) {
        toast.error("Gagal mengunduh berkas CV untuk OCR.");
        return;
      }

      const bytes = new Uint8Array(await res.arrayBuffer());
      setProgresTeks("Merender halaman...");

      const { getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const jumlahHalaman = Math.min(pdf.numPages, 2);

      const gambarHalaman: string[] = [];
      for (let hal = 1; hal <= jumlahHalaman; hal++) {
        const page = await pdf.getPage(hal);
        const viewport = page.getViewport({ scale: 1.75 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        await page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        } as Parameters<typeof page.render>[0]).promise;

        gambarHalaman.push(canvas.toDataURL("image/png"));
      }

      if (gambarHalaman.length === 0) {
        toast.error("Halaman PDF tidak dapat dirender untuk OCR.");
        return;
      }

      setProgresTeks("Membaca teks OCR...");
      const Tesseract = await import("tesseract.js");
      const worker = await Tesseract.createWorker("ind+eng");

      const potonganTeks: string[] = [];
      try {
        for (let i = 0; i < gambarHalaman.length; i++) {
          setProgresTeks(`OCR hal. ${i + 1}/${gambarHalaman.length}...`);
          const { data } = await worker.recognize(gambarHalaman[i]);
          if (data.text) potonganTeks.push(data.text);
        }
      } finally {
        await worker.terminate();
      }

      const teksGabungan = potonganTeks.join("\n").trim();
      if (teksGabungan.length < 15) {
        toast.error(
          "Teks pada gambar CV terlalu buram atau tidak terbaca oleh OCR."
        );
        return;
      }

      setProgresTeks("Menghitung skor...");
      const simpan = await simpanTeksOcrCvLamaran(lamaranId, teksGabungan);
      if (!simpan.berhasil) {
        toast.error(simpan.galat);
        return;
      }

      toast.success(simpan.pesan ?? "Scan OCR CV selesai.");
      if (simpan.data) {
        onSelesai?.(simpan.data);
      }
    } catch (err) {
      console.error("OCR browser gagal:", err);
      toast.error("Gagal memproses OCR CV di browser.");
    } finally {
      setSedangScan(false);
      setProgresTeks("");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={ukuran}
      disabled={sedangScan}
      onClick={(e) => {
        e.stopPropagation();
        void handleScan();
      }}
      className="gap-1 border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
      title="CV terdeteksi hasil scan/gambar (Non-ATS). Klik untuk membaca teks via OCR di browser."
    >
      {sedangScan ? (
        <>
          <Loader2 className="size-3 animate-spin" />
          <span>{progresTeks || "Memindai..."}</span>
        </>
      ) : (
        <>
          <ScanText className="size-3" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}
