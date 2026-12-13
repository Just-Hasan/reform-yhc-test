"use client";

/**
 * Form untuk tambah/edit kegiatan dengan opsi berulang
 */

import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { tambahKegiatan, updateKegiatan } from "@/lib/actions/kegiatan";
import type {
  Kegiatan,
  JenisKegiatan,
  FrekuensiUlang,
  ScopeEdit,
} from "@/lib/schemas/kegiatan";
import {
  PRESET_OPTIONS,
  FREKUENSI_OPTIONS,
  HARI_MINGGU,
} from "@/lib/schemas/kegiatan";
import { MapPin, Video, Calendar, Clock, Repeat, AlertCircle } from "lucide-react";

interface FormKegiatanProps {
  kegiatan?: Kegiatan;
  isEdit: boolean;
  tanggalAwal?: string;
  onCancel: () => void;
  onSuccess: () => void;
  onPilihScope?: (
    kegiatan: Kegiatan,
    callback: (scope: ScopeEdit) => void
  ) => void;
}

export function FormKegiatan({
  kegiatan,
  isEdit,
  tanggalAwal,
  onCancel,
  onSuccess,
  onPilihScope,
}: FormKegiatanProps) {
  const namaId = useId();
  const deskripsiId = useId();
  const tanggalId = useId();
  const jamMulaiId = useId();
  const jamSelesaiId = useId();
  const jenisId = useId();
  const lokasiId = useId();
  const linkId = useId();
  const intervalId = useId();
  const frekuensiId = useId();
  const berakhirId = useId();
  const jumlahId = useId();

  // State form
  const [nama, setNama] = useState(kegiatan?.nama ?? "");
  const [deskripsi, setDeskripsi] = useState(kegiatan?.deskripsi ?? "");
  const [tanggal, setTanggal] = useState(
    kegiatan?.tanggal ??
    tanggalAwal ??
    new Date().toLocaleDateString("sv-SE")
  );
  const [jamMulai, setJamMulai] = useState(kegiatan?.jam_mulai ?? "09:00");
  const [jamSelesai, setJamSelesai] = useState(kegiatan?.jam_selesai ?? "10:00");
  const [jenis, setJenis] = useState<JenisKegiatan>(kegiatan?.jenis ?? "offline");
  const [lokasi, setLokasi] = useState(kegiatan?.lokasi ?? "");
  const [linkOnline, setLinkOnline] = useState(kegiatan?.link_online ?? "");

  // State berulang
  const [berulang, setBerulang] = useState(kegiatan?.berulang ?? false);
  const [frekuensi, setFrekuensi] = useState<FrekuensiUlang | "">(
    kegiatan?.frekuensi ?? ""
  );
  const [interval, setInterval] = useState(kegiatan?.interval_ulang ?? 1);
  const [hariTerpilih, setHariTerpilih] = useState<string[]>(
    kegiatan?.hari_minggu ?? []
  );
  const [jenisAkhir, setJenisAkhir] = useState<"tidak" | "tanggal" | "jumlah">("tidak");
  const [berakhirPada, setBerakhirPada] = useState(kegiatan?.berakhir_pada ?? "");
  const [jumlahKejadian, setJumlahKejadian] = useState<number>(
    kegiatan?.jumlah_kejadian ?? 10
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handle preset selection
  const handlePreset = (preset: (typeof PRESET_OPTIONS)[number]) => {
    if (preset.frekuensi) {
      setFrekuensi(preset.frekuensi);
      setInterval(preset.interval);
    }
  };

  // Toggle hari mingguan
  const toggleHari = (hari: string) => {
    setHariTerpilih((prev) =>
      prev.includes(hari) ? prev.filter((h) => h !== hari) : [...prev, hari]
    );
  };

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nama.trim()) {
      setError("Nama kegiatan tidak boleh kosong");
      return;
    }

    if (!tanggal) {
      setError("Tanggal kegiatan tidak boleh kosong");
      return;
    }

    if (!jamMulai || !jamSelesai) {
      setError("Jam mulai dan selesai harus diisi");
      return;
    }

    if (jamMulai >= jamSelesai) {
      setError("Jam selesai harus setelah jam mulai");
      return;
    }

    if (jenis === "offline" && !lokasi.trim()) {
      setError("Lokasi harus diisi untuk kegiatan offline");
      return;
    }

    if (berulang && !frekuensi) {
      setError("Frekuensi harus dipilih untuk kegiatan berulang");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const input = {
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || null,
        tanggal,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        jenis,
        lokasi: jenis === "offline" ? lokasi.trim() : null,
        link_online: jenis === "online" ? (linkOnline.trim() || null) : null,
        berulang,
        frekuensi: berulang ? frekuensi : null,
        interval_ulang: berulang ? interval : null,
        hari_minggu: berulang && frekuensi === "mingguan" ? hariTerpilih : null,
        berakhir_pada: berulang && jenisAkhir === "tanggal" ? berakhirPada : null,
        jumlah_kejadian: berulang && jenisAkhir === "jumlah" ? jumlahKejadian : null,
      };

      let hasil;

      if (isEdit && kegiatan) {
        // Jika kegiatan berulang, minta pilihan scope
        if (kegiatan.berulang && onPilihScope) {
          onPilihScope(kegiatan, async (scope) => {
            hasil = await updateKegiatan(kegiatan.id, input, scope);
            prosesHasil(hasil);
          });
          setLoading(false);
          return;
        } else {
          hasil = await updateKegiatan(kegiatan.id, input);
        }
      } else {
        hasil = await tambahKegiatan(input);
      }

      if (hasil) {
        prosesHasil(hasil);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
      setLoading(false);
    }
  };

  const prosesHasil = (hasil: { berhasil: boolean; pesan?: string; galat?: string }) => {
    if (hasil.berhasil) {
      toast.success(hasil.pesan ?? "Berhasil!");
      onSuccess();
    } else {
      setError(hasil.galat ?? "Terjadi kesalahan");
    }
    setLoading(false);
  };

  // Catatan untuk bulanan pada tanggal > 28
  const tanggalInt = parseInt(tanggal.split("-")[2]);
  const showCatatanBulanan =
    berulang && frekuensi === "bulanan" && tanggalInt > 28;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
          {error}
        </div>
      )}

      {/* Nama Kegiatan */}
      <div className="space-y-2">
        <Label htmlFor={namaId}>
          Nama Kegiatan <span className="text-destructive">*</span>
        </Label>
        <Input
          id={namaId}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Meeting Tim HC"
          autoComplete="off"
        />
      </div>

      {/* Deskripsi */}
      <div className="space-y-2">
        <Label htmlFor={deskripsiId}>Deskripsi</Label>
        <Textarea
          id={deskripsiId}
          value={deskripsi}
          onChange={(e) => setDeskripsi(e.target.value)}
          placeholder="Deskripsi kegiatan..."
          rows={2}
        />
      </div>

      {/* Tanggal */}
      <div className="space-y-2">
        <Label htmlFor={tanggalId}>
          Tanggal <span className="text-destructive">*</span>
        </Label>
        <Input
          id={tanggalId}
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
        />
      </div>

      {/* Jam */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={jamMulaiId}>
            Jam Mulai <span className="text-destructive">*</span>
          </Label>
          <Input id={jamMulaiId} type="time" value={jamMulai} onChange={(e) => setJamMulai(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={jamSelesaiId}>
            Jam Selesai <span className="text-destructive">*</span>
          </Label>
          <Input id={jamSelesaiId} type="time" value={jamSelesai} onChange={(e) => setJamSelesai(e.target.value)} />
        </div>
      </div>

      {/* Jenis */}
      <div className="space-y-2">
        <Label htmlFor={jenisId}>
          Jenis Kegiatan <span className="text-destructive">*</span>
        </Label>
        <Select
          value={jenis}
          onValueChange={(v) => {
            const val = v as JenisKegiatan;
            setJenis(val);
            if (val === "offline") setLinkOnline("");
            else setLokasi("");
          }}
        >
          <SelectTrigger id={jenisId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="offline">
              <div className="flex items-center gap-2">
                <MapPin className="size-4" />
                <span>Offline</span>
              </div>
            </SelectItem>
            <SelectItem value="online">
              <div className="flex items-center gap-2">
                <Video className="size-4" />
                <span>Online</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Lokasi/Link */}
      {jenis === "offline" ? (
        <div className="space-y-2">
          <Label htmlFor={lokasiId}>
            Lokasi <span className="text-destructive">*</span>
          </Label>
          <Input
            id={lokasiId}
            value={lokasi}
            onChange={(e) => setLokasi(e.target.value)}
            placeholder="Contoh: Ruang Meeting Lt. 2"
            autoComplete="off"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor={linkId}>
            Link Pertemuan <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <Input
            id={linkId}
            type="url"
            value={linkOnline}
            onChange={(e) => setLinkOnline(e.target.value)}
            placeholder="https://zoom.us/j/..."
            autoComplete="off"
          />
        </div>
      )}

      {/* Section Berulang */}
      <div className="border-t pt-4 space-y-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id="berulang"
            checked={berulang}
            onCheckedChange={(checked) => {
              setBerulang(checked as boolean);
              if (!checked) {
                setFrekuensi("");
                setInterval(1);
                setHariTerpilih([]);
              }
            }}
          />
          <Label htmlFor="berulang" className="flex items-center gap-2 cursor-pointer">
            <Repeat className="size-4" />
            Berulang
          </Label>
        </div>

        {berulang && (
          <div className="pl-6 space-y-4 border-l-2 border-muted">
            {/* Preset */}
            <div className="space-y-2">
              <Label>Preset</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_OPTIONS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreset(preset)}
                    className={
                      preset.frekuensi === frekuensi && preset.interval === interval
                        ? "bg-primary text-primary-foreground"
                        : ""
                    }
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Frekuensi & Interval */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={frekuensiId}>Frekuensi</Label>
                <Select
                  value={frekuensi}
                  onValueChange={(v) => setFrekuensi(v as FrekuensiUlang)}
                >
                  <SelectTrigger id={frekuensiId}>
                    <SelectValue placeholder="Pilih frekuensi" />
                  </SelectTrigger>
                  <SelectContent>
                    {FREKUENSI_OPTIONS.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f === "harian" && "Harian"}
                        {f === "mingguan" && "Mingguan"}
                        {f === "bulanan" && "Bulanan"}
                        {f === "tahunan" && "Tahunan"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor={intervalId}>Setiap</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id={intervalId}
                    type="number"
                    min={1}
                    max={365}
                    value={interval}
                    onChange={(e) => setInterval(parseInt(e.target.value) || 1)}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">
                    {frekuensi === "harian" && "hari"}
                    {frekuensi === "mingguan" && "minggu"}
                    {frekuensi === "bulanan" && "bulan"}
                    {frekuensi === "tahunan" && "tahun"}
                    {!frekuensi && "..."}
                  </span>
                </div>
              </div>
            </div>

            {/* Hari untuk mingguan */}
            {frekuensi === "mingguan" && (
              <div className="space-y-2">
                <Label>Pada hari</Label>
                <div className="flex flex-wrap gap-2">
                  {HARI_MINGGU.map((hari) => (
                    <Button
                      key={hari.value}
                      type="button"
                      variant={hariTerpilih.includes(hari.value) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleHari(hari.value)}
                    >
                      {hari.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Akhir pengulangan */}
            <div className="space-y-2">
              <Label>Berakhir</Label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="akhir-tidak"
                    checked={jenisAkhir === "tidak"}
                    onCheckedChange={() => setJenisAkhir("tidak")}
                  />
                  <Label htmlFor="akhir-tidak" className="cursor-pointer">
                    Tidak pernah
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="akhir-tanggal"
                    checked={jenisAkhir === "tanggal"}
                    onCheckedChange={() => setJenisAkhir("tanggal")}
                  />
                  <Label htmlFor="akhir-tanggal" className="cursor-pointer">
                    Sampai tanggal
                  </Label>
                  {jenisAkhir === "tanggal" && (
                    <Input
                      type="date"
                      value={berakhirPada}
                      onChange={(e) => setBerakhirPada(e.target.value)}
                      className="w-40"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="akhir-jumlah"
                    checked={jenisAkhir === "jumlah"}
                    onCheckedChange={() => setJenisAkhir("jumlah")}
                  />
                  <Label htmlFor="akhir-jumlah" className="cursor-pointer">
                    Setelah
                  </Label>
                  {jenisAkhir === "jumlah" && (
                    <Input
                      type="number"
                      min={1}
                      max={1000}
                      value={jumlahKejadian}
                      onChange={(e) => setJumlahKejadian(parseInt(e.target.value) || 1)}
                      className="w-20"
                    />
                  )}
                  {jenisAkhir === "jumlah" && (
                    <span className="text-sm text-muted-foreground">kejadian</span>
                  )}
                </div>
              </div>
            </div>

            {/* Catatan bulanan */}
            {showCatatanBulanan && (
              <div className="flex items-start gap-2 p-2 bg-amber-50 text-amber-800 rounded-md text-sm">
                <AlertCircle className="size-4 mt-0.5 shrink-0" />
                <span>
                  Tanggal {tanggalInt} tidak ada di beberapa bulan. Kejadian akan dipindahkan
                  ke hari terakhir bulan tersebut.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button
          type="submit"
          disabled={
            loading ||
            !nama.trim() ||
            !tanggal ||
            !jamMulai ||
            !jamSelesai ||
            (jenis === "offline" && !lokasi.trim()) ||
            (berulang && !frekuensi)
          }
        >
          {loading ? "Menyimpan..." : isEdit ? "Simpan" : "Tambah"}
        </Button>
      </DialogFooter>
    </form>
  );
}
