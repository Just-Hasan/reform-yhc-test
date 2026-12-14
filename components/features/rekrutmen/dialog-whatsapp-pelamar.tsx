"use client";

/**
 * Dialog WhatsApp Outreach Rekrutmen (Pola Hybrid HRMS):
 * - Pustaka template pesan HR + simpan/hapus template kustom
 * - Variabel dinamis (merge tags): {nama}, {nama_depan}, {posisi}, {unit}, {tanggal}, {jam}, {lokasi}
 * - Pratinjau pesan personal secara real-time
 * - Mode 1 (Gratis): Antrean Kirim Cepat WA Web (1 klik per kandidat, status tracking + log DB)
 * - Mode 2 (Gateway): Broadcast Otomatis 1-Klik via Meta Cloud API / Fonnte (jika env aktif)
 */

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Textarea } from "@/components/ui/textarea";
import {
  ambilKonfigurasiWhatsapp,
  catatLogWhatsappWeb,
  hapusTemplateWhatsapp,
  kirimBroadcastWhatsappOtomatis,
  simpanTemplateWhatsapp,
} from "@/lib/actions/whatsapp";
import {
  bangunTautanWaMe,
  DAFTAR_MERGE_TAG,
  formatTampilanNomorWa,
  LABEL_KATEGORI_WA,
  normalisasiNomorWhatsapp,
  TEMPLATE_WA_BAWAAN,
  terapkanVariabelPesanWa,
  type KategoriTemplateWa,
  type TemplateWhatsapp,
} from "@/lib/whatsapp/format";
import type { ProviderWhatsappAktif } from "@/lib/whatsapp/pengirim";

export interface PenerimaWhatsappPelamar {
  id: number;
  nama: string;
  telepon: string;
  judulLowongan: string;
  unitLowongan?: string | null;
}

interface DialogWhatsappPelamarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pelamar: PenerimaWhatsappPelamar[];
  onSelesaiKirim?: () => void;
}

export function DialogWhatsappPelamar({
  open,
  onOpenChange,
  pelamar,
  onSelesaiKirim,
}: DialogWhatsappPelamarProps) {
  const [sedangProses, startTransition] = useTransition();
  const [provider, setProvider] = useState<ProviderWhatsappAktif>("wa_web");
  const [templates, setTemplates] =
    useState<TemplateWhatsapp[]>(TEMPLATE_WA_BAWAAN);
  const [tabelTersedia, setTabelTersedia] = useState(false);

  const [templateAktifId, setTemplateAktifId] = useState<string>(
    TEMPLATE_WA_BAWAAN[0].id
  );
  const [isiPesan, setIsiPesan] = useState<string>(TEMPLATE_WA_BAWAAN[0].isi);

  // Variabel jadwal bersama (diisi sekali untuk seluruh kandidat terpilih)
  const [tanggal, setTanggal] = useState("");
  const [jam, setJam] = useState("");
  const [lokasi, setLokasi] = useState("");

  // Simpan template baru inline
  const [modeSimpanTemplate, setModeSimpanTemplate] = useState(false);
  const [namaTemplateBaru, setNamaTemplateBaru] = useState("");
  const [kategoriTemplateBaru, setKategoriTemplateBaru] =
    useState<KategoriTemplateWa>("wawancara");

  // Status antrean & pratinjau
  const [pratinjauId, setPratinjauId] = useState<number | null>(null);
  const [terkirimIds, setTerkirimIds] = useState<Set<number>>(new Set());
  const [gagalMap, setGagalMap] = useState<Map<number, string>>(new Map());
  const [tersalinId, setTersalinId] = useState<number | null>(null);

  // Muat konfigurasi provider & template dari DB setiap kali dialog dibuka
  useEffect(() => {
    if (!open) return;
    let dibatalkan = false;
    (async () => {
      const cfg = await ambilKonfigurasiWhatsapp();
      if (dibatalkan) return;
      setProvider(cfg.provider);
      setTemplates(cfg.templates);
      setTabelTersedia(cfg.tabelTersedia);
      if (cfg.templates.length > 0) {
        setTemplateAktifId(cfg.templates[0].id);
        setIsiPesan(cfg.templates[0].isi);
      }
    })();
    return () => {
      dibatalkan = true;
    };
  }, [open]);

  // Reset status antrean saat daftar pelamar berubah
  const daftarPenerima = useMemo(() => {
    return pelamar.map((p) => {
      const nomorNormal = normalisasiNomorWhatsapp(p.telepon);
      const pesanPersonal = terapkanVariabelPesanWa(isiPesan, {
        nama: p.nama,
        posisi: p.judulLowongan,
        unit: p.unitLowongan,
        tanggal,
        jam,
        lokasi,
      });
      return {
        ...p,
        nomorNormal,
        pesanPersonal,
      };
    });
  }, [pelamar, isiPesan, tanggal, jam, lokasi]);

  const penerimaValid = useMemo(
    () => daftarPenerima.filter((p) => Boolean(p.nomorNormal)),
    [daftarPenerima]
  );

  const penerimaBerikutnya = useMemo(
    () => penerimaValid.find((p) => !terkirimIds.has(p.id)) ?? null,
    [penerimaValid, terkirimIds]
  );

  const penerimaPratinjau = useMemo(() => {
    if (pratinjauId !== null) {
      const cocok = daftarPenerima.find((p) => p.id === pratinjauId);
      if (cocok) return cocok;
    }
    return penerimaBerikutnya ?? daftarPenerima[0] ?? null;
  }, [daftarPenerima, pratinjauId, penerimaBerikutnya]);

  const templateAktif = templates.find((t) => t.id === templateAktifId);
  const bisaHapusTemplate =
    tabelTersedia && templateAktif && !templateAktif.bawaan;

  const handlePilihTemplate = (id: string | null) => {
    if (!id) return;
    const found = templates.find((t) => t.id === id);
    if (!found) return;
    setTemplateAktifId(found.id);
    setIsiPesan(found.isi);
  };

  const sisipkanTag = (tag: string) => {
    setIsiPesan((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}${tag}`);
  };

  const handleSimpanTemplateBaru = () => {
    startTransition(async () => {
      const res = await simpanTemplateWhatsapp({
        nama: namaTemplateBaru,
        kategori: kategoriTemplateBaru,
        isi: isiPesan,
      });
      if (!res.berhasil || !res.data) {
        toast.error(!res.berhasil ? res.galat : "Gagal menyimpan template.");
        return;
      }
      const baru = res.data;
      setTemplates((prev) => [...prev, baru]);
      setTemplateAktifId(baru.id);
      setNamaTemplateBaru("");
      setModeSimpanTemplate(false);
      toast.success(res.pesan ?? "Template baru disimpan.");
    });
  };

  const handleHapusTemplateAktif = () => {
    if (!templateAktif || templateAktif.bawaan) return;
    startTransition(async () => {
      const res = await hapusTemplateWhatsapp(templateAktif.id);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      const sisa = templates.filter((t) => t.id !== templateAktif.id);
      const nextList = sisa.length > 0 ? sisa : TEMPLATE_WA_BAWAAN;
      setTemplates(nextList);
      setTemplateAktifId(nextList[0].id);
      setIsiPesan(nextList[0].isi);
      toast.success("Template dihapus.");
    });
  };

  const handleKirimWaWebSatuan = (p: (typeof daftarPenerima)[number]) => {
    if (!p.nomorNormal) {
      toast.error(`Nomor telepon ${p.nama} tidak valid.`);
      return;
    }
    const url = bangunTautanWaMe(p.nomorNormal, p.pesanPersonal);
    window.open(url, "_blank", "noopener,noreferrer");

    setTerkirimIds((prev) => {
      const next = new Set(prev);
      next.add(p.id);
      return next;
    });

    // Catat log secara non-blocking di server
    void catatLogWhatsappWeb({
      lamaranId: p.id,
      namaPenerima: p.nama,
      nomorTujuan: p.nomorNormal,
      isiPesan: p.pesanPersonal,
    });

    // Otomatis geser pratinjau ke kandidat berikutnya yang belum terkirim
    const nextBelum = penerimaValid.find(
      (item) => item.id !== p.id && !terkirimIds.has(item.id)
    );
    if (nextBelum) {
      setPratinjauId(nextBelum.id);
    } else {
      toast.success(
        `Seluruh ${penerimaValid.length} kandidat valid telah dibuka di WhatsApp!`
      );
      onSelesaiKirim?.();
    }
  };

  const handleSalinPesan = async (p: (typeof daftarPenerima)[number]) => {
    try {
      await navigator.clipboard.writeText(p.pesanPersonal);
      setTersalinId(p.id);
      toast.success(`Pesan untuk ${p.nama} disalin.`);
      setTimeout(() => setTersalinId(null), 2000);
    } catch {
      toast.error("Gagal menyalin pesan.");
    }
  };

  const handleBroadcastOtomatis = () => {
    if (penerimaValid.length === 0) {
      toast.error("Tidak ada kandidat dengan nomor WhatsApp valid.");
      return;
    }
    startTransition(async () => {
      const res = await kirimBroadcastWhatsappOtomatis({
        templateIsi: isiPesan,
        tanggal,
        jam,
        lokasi,
        penerima: pelamar.map((p) => ({
          lamaranId: p.id,
          nama: p.nama,
          telepon: p.telepon,
          posisi: p.judulLowongan,
          unit: p.unitLowongan,
        })),
      });

      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }

      const gagalBaru = new Map<number, string>();
      for (const g of res.data?.detailGagal ?? []) {
        gagalBaru.set(g.lamaranId, g.alasan);
      }
      setGagalMap(gagalBaru);

      const berhasilSet = new Set<number>();
      for (const p of penerimaValid) {
        if (!gagalBaru.has(p.id)) berhasilSet.add(p.id);
      }
      setTerkirimIds(berhasilSet);

      toast.success(res.pesan ?? "Broadcast WhatsApp selesai.");
      onSelesaiKirim?.();
    });
  };

  const handleClose = (buka: boolean) => {
    if (!buka) {
      setTerkirimIds(new Set());
      setGagalMap(new Map());
      setPratinjauId(null);
      setModeSimpanTemplate(false);
    }
    onOpenChange(buka);
  };

  const jumlahTerkirim = penerimaValid.filter((p) =>
    terkirimIds.has(p.id)
  ).length;
  const jumlahNomorInvalid = daftarPenerima.length - penerimaValid.length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="size-5 text-emerald-600 dark:text-emerald-400" />
              Hubungi via WhatsApp ({pelamar.length} Pelamar)
            </DialogTitle>
            <Badge
              variant={provider === "wa_web" ? "secondary" : "default"}
              className="text-[11px]"
            >
              {provider === "meta_cloud"
                ? "Gateway Aktif: Meta Cloud API"
                : provider === "fonnte"
                  ? "Gateway Aktif: Fonnte 1-Klik"
                  : "Mode Antrean WA Web (Gratis)"}
            </Badge>
          </div>
          <DialogDescription>
            Tulis satu template pesan dengan variabel dinamis; nama &amp; posisi
            tiap kandidat terisi otomatis.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* KOLOM KIRI: TEMPLATE & EDITOR PESAN */}
          <div className="space-y-4 lg:col-span-7">
            {/* Pilih & Kelola Template */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Template Pesan HR</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setModeSimpanTemplate((v) => !v)}
                  >
                    <BookmarkPlus className="mr-1 size-3.5" />
                    Simpan Template
                  </Button>
                  {bisaHapusTemplate && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="text-destructive"
                      disabled={sedangProses}
                      onClick={handleHapusTemplateAktif}
                      title="Hapus template ini"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <Select
                value={templateAktifId}
                onValueChange={handlePilihTemplate}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      templates.find((t) => t.id === val)?.nama ??
                      "Pilih Template Pesan"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      [{LABEL_KATEGORI_WA[t.kategori]}] {t.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Form simpan template baru inline */}
              {modeSimpanTemplate && (
                <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row">
                  <Input
                    placeholder="Nama template baru..."
                    value={namaTemplateBaru}
                    onChange={(e) => setNamaTemplateBaru(e.target.value)}
                    className="flex-1"
                  />
                  <Select
                    value={kategoriTemplateBaru}
                    onValueChange={(v) =>
                      v && setKategoriTemplateBaru(v as KategoriTemplateWa)
                    }
                  >
                    <SelectTrigger className="w-full sm:w-[140px]">
                      <SelectValue>
                        {(val: string | null) =>
                          val
                            ? (LABEL_KATEGORI_WA[val as KategoriTemplateWa] ??
                              val)
                            : "Kategori"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(LABEL_KATEGORI_WA).map(([k, lbl]) => (
                        <SelectItem key={k} value={k}>
                          {lbl}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={sedangProses || namaTemplateBaru.trim().length < 3}
                    onClick={handleSimpanTemplateBaru}
                  >
                    Simpan
                  </Button>
                </div>
              )}
            </div>

            {/* Isian Jadwal Bersama (mengisi {tanggal}, {jam}, {lokasi}) */}
            <div className="grid gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="wa-tgl" className="text-xs">
                  {"{tanggal}"}
                </Label>
                <Input
                  id="wa-tgl"
                  placeholder="Senin, 16 Des 2026"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="wa-jam" className="text-xs">
                  {"{jam}"}
                </Label>
                <Input
                  id="wa-jam"
                  placeholder="10:00"
                  value={jam}
                  onChange={(e) => setJam(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="wa-lok" className="text-xs">
                  {"{lokasi}"} (Zoom / Ruangan)
                </Label>
                <Input
                  id="wa-lok"
                  placeholder="https://zoom.us/j/..."
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Editor Isi Pesan + Tombol Sisip Merge Tags */}
            <div className="space-y-2">
              <Label htmlFor="wa-isi">Isi Pesan</Label>
              <Textarea
                id="wa-isi"
                rows={8}
                value={isiPesan}
                onChange={(e) => setIsiPesan(e.target.value)}
                placeholder="Tulis pesan WhatsApp..."
                className="font-sans text-sm leading-relaxed"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">
                  Sisipkan variabel:
                </span>
                {DAFTAR_MERGE_TAG.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    title={item.keterangan}
                    onClick={() => sisipkanTag(item.tag)}
                    className="rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-[11px] hover:border-primary hover:bg-primary/10 hover:text-primary"
                  >
                    {item.tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: PRATINJAU & ANTREAN KIRIM */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {/* Pratinjau WhatsApp Bubble */}
            {penerimaPratinjau && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Pratinjau untuk{" "}
                  <strong className="text-foreground">
                    {penerimaPratinjau.nama}
                  </strong>
                </p>
                <div className="max-h-44 overflow-y-auto rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs leading-relaxed text-slate-800 whitespace-pre-line dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-50">
                  {penerimaPratinjau.pesanPersonal}
                </div>
              </div>
            )}

            {/* Antrean Penerima */}
            <div className="flex flex-1 flex-col space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  Antrean Penerima ({jumlahTerkirim}/{penerimaValid.length}{" "}
                  terkirim)
                </span>
                {jumlahNomorInvalid > 0 && (
                  <span className="text-destructive">
                    {jumlahNomorInvalid} nomor invalid
                  </span>
                )}
              </div>

              <div className="max-h-60 divide-y overflow-y-auto rounded-lg border">
                {daftarPenerima.map((p) => {
                  const terkirim = terkirimIds.has(p.id);
                  const galat = gagalMap.get(p.id);
                  const sedangDisorot = penerimaPratinjau?.id === p.id;

                  return (
                    <div
                      key={p.id}
                      onClick={() => setPratinjauId(p.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 p-2.5 text-xs transition-colors ${
                        sedangDisorot ? "bg-primary/5" : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium">{p.nama}</span>
                          {terkirim && (
                            <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.nomorNormal ? (
                            formatTampilanNomorWa(p.nomorNormal)
                          ) : (
                            <span className="inline-flex items-center gap-1 text-destructive">
                              <AlertCircle className="size-3" />
                              Nomor tidak valid ({p.telepon || "kosong"})
                            </span>
                          )}
                        </p>
                        {galat && (
                          <p className="truncate text-[10px] text-destructive">
                            {galat}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          title="Salin pesan personal"
                          onClick={() => handleSalinPesan(p)}
                        >
                          {tersalinId === p.id ? (
                            <Check className="size-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant={terkirim ? "outline" : "secondary"}
                          size="xs"
                          disabled={!p.nomorNormal}
                          onClick={() => handleKirimWaWebSatuan(p)}
                        >
                          <ExternalLink className="mr-1 size-3" />
                          {terkirim ? "Ulang" : "WA"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Aksi Utama */}
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-muted-foreground">
            {provider === "wa_web"
              ? "Tip: Mode Antrean membuka WhatsApp Web/Desktop dengan pesan sudah terisi otomatis. Untuk kirim otomatis 1-klik tanpa buka tab, set FONNTE_TOKEN atau WHATSAPP_CLOUD_API_TOKEN."
              : "Gateway otomatis aktif. Pesan dikirim berurutan dengan jeda aman dan tercatat di riwayat kandidat."}
          </p>

          <div className="flex shrink-0 items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              disabled={sedangProses}
            >
              Tutup
            </Button>

            {provider !== "wa_web" ? (
              <Button
                type="button"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={
                  sedangProses ||
                  penerimaValid.length === 0 ||
                  isiPesan.trim().length < 5
                }
                onClick={handleBroadcastOtomatis}
              >
                {sedangProses ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <Zap className="mr-1.5 size-4" />
                    Kirim Otomatis ({penerimaValid.length})
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={!penerimaBerikutnya || isiPesan.trim().length < 5}
                onClick={() => {
                  if (penerimaBerikutnya) {
                    handleKirimWaWebSatuan(penerimaBerikutnya);
                  }
                }}
              >
                <Send className="mr-1.5 size-4" />
                {penerimaBerikutnya
                  ? `Kirim Berikutnya (${jumlahTerkirim + 1}/${penerimaValid.length})`
                  : "Semua Terkirim ✓"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
