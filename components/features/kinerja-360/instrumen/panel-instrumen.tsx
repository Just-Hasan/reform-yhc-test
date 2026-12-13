"use client";

/**
 * Panel utama halaman Konfigurasi Instrumen Dinamis 360°.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  buatInstrumen360,
  duplikasiInstrumen360,
} from "@/lib/actions/kinerja-360-instrumen";
import type { InstrumenLengkap, PenilaiTetap360Row } from "@/lib/360/types";
import { DialogPratinjauKuesioner } from "./dialog-pratinjau-kuesioner";
import { TabDimensiButir } from "./tab-dimensi-butir";
import {
  TabPenilaiTetap,
  TabPertanyaanEsai,
  TabSkalaJangkar,
} from "./tab-skala-esai-tetap";

interface PanelInstrumen360Props {
  instrumenList: InstrumenLengkap[];
  penilaiTetap: PenilaiTetap360Row[];
}

export function PanelInstrumen360({
  instrumenList,
  penilaiTetap,
}: PanelInstrumen360Props) {
  const router = useRouter();
  const [sedangProses, startTransition] = useTransition();
  const [terpilihId, setTerpilihId] = useState<string>(
    instrumenList[0]?.id ?? ""
  );
  const [pratinjauBuka, setPratinjauBuka] = useState(false);

  const [dialogBuat, setDialogBuat] = useState<"baru" | "duplikasi" | null>(
    null
  );
  const [namaBaru, setNamaBaru] = useState("");

  const instrumenAktif =
    instrumenList.find((i) => i.id === terpilihId) ?? instrumenList[0] ?? null;

  const handleBuatAtauDuplikasi = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res =
        dialogBuat === "duplikasi" && instrumenAktif
          ? await duplikasiInstrumen360(instrumenAktif.id, namaBaru)
          : await buatInstrumen360({ nama: namaBaru });

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      toast.success(res.pesan);
      if (res.data?.id) setTerpilihId(res.data.id);
      setDialogBuat(null);
      setNamaBaru("");
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar Template */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="min-w-[240px] flex-1 max-w-md">
            <Select
              value={instrumenAktif?.id ?? ""}
              onValueChange={(v) => v && setTerpilihId(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(val: string | null) =>
                    instrumenList.find((i) => i.id === val)?.nama ??
                    "Pilih Template Instrumen"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {instrumenList.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {instrumenAktif && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPratinjauBuka(true)}
              >
                <Eye className="mr-1.5 size-4" />
                Pratinjau
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setNamaBaru(`${instrumenAktif.nama} (Salinan)`);
                  setDialogBuat("duplikasi");
                }}
              >
                <Copy className="mr-1.5 size-4" />
                Duplikasi
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setNamaBaru("");
              setDialogBuat("baru");
            }}
          >
            <Plus className="mr-1.5 size-4" />
            Template Baru
          </Button>
        </div>
      </div>

      {/* Tabs */}
      {instrumenAktif ? (
        <Tabs defaultValue="dimensi" className="space-y-4">
          <TabsList className="flex-wrap">
            <TabsTrigger value="dimensi">
              Dimensi & Pertanyaan ({instrumenAktif.dimensi.length})
            </TabsTrigger>
            <TabsTrigger value="skala">
              Skala & Jangkar ({instrumenAktif.skala_min}–
              {instrumenAktif.skala_max})
            </TabsTrigger>
            <TabsTrigger value="esai">
              Pertanyaan Esai ({instrumenAktif.terbuka.length})
            </TabsTrigger>
            <TabsTrigger value="tetap">
              Master Penilai Tetap ({penilaiTetap.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dimensi">
            <TabDimensiButir
              key={instrumenAktif.id}
              instrumen={instrumenAktif}
            />
          </TabsContent>

          <TabsContent value="skala">
            <TabSkalaJangkar
              key={instrumenAktif.id}
              instrumen={instrumenAktif}
            />
          </TabsContent>

          <TabsContent value="esai">
            <TabPertanyaanEsai
              key={instrumenAktif.id}
              instrumen={instrumenAktif}
            />
          </TabsContent>

          <TabsContent value="tetap">
            <TabPenilaiTetap penilaiTetap={penilaiTetap} />
          </TabsContent>
        </Tabs>
      ) : (
        <div className="rounded-xl border border-dashed p-12 text-center text-sm text-muted-foreground">
          Belum ada template instrumen. Klik &ldquo;Template Baru&rdquo; untuk
          membuat instrumen 360° pertama Anda.
        </div>
      )}

      {/* Dialog Buat / Duplikasi Template */}
      <Dialog
        open={Boolean(dialogBuat)}
        onOpenChange={(b) => !b && setDialogBuat(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialogBuat === "duplikasi"
                ? "Duplikasi Template Instrumen"
                : "Buat Template Instrumen Baru"}
            </DialogTitle>
            <DialogDescription>
              {dialogBuat === "duplikasi"
                ? "Seluruh dimensi, butir, skala, dan esai akan disalin ke versi baru."
                : "Template baru dibuat dengan skala bawaan 1–6."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBuatAtauDuplikasi} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nama-template">Nama Template</Label>
              <Input
                id="nama-template"
                value={namaBaru}
                onChange={(e) => setNamaBaru(e.target.value)}
                placeholder="Contoh: Instrumen Kepemimpinan YHC 2027"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogBuat(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangProses}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {instrumenAktif && (
        <DialogPratinjauKuesioner
          open={pratinjauBuka}
          onOpenChange={setPratinjauBuka}
          instrumen={instrumenAktif}
        />
      )}
    </div>
  );
}
