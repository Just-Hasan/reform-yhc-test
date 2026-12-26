"use client";

/**
 * To-Do List & Schedule bergaya Notion:
 * - Dua Tab Utama: `To-Do List` (sub-tab: Todo / Completed / All) & `Schedule` (sub-tab: Today / Tomorrow / This week)
 * - Tabel inline cepat: Checkbox, Task (edit langsung), Date + End Date + Time + Remind Popover, Due Date (+ badge Terlewat), Priority eksisting, Multi-PIC (+ status Web Push), & catatan singkat di side-sheet
 * - Otomatis sinkron ke Kalender Kegiatan (`/kegiatan`) untuk setiap tugas bertanggal
 * - Pengingat dikirim via In-App Notification + Web Push ke PIC yang mengaktifkan notifikasi browser
 */

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  FileText,
  Globe,
  ListTodo,
  Loader2,
  Lock,
  Plus,
  Search,
  Trash2,
  Users,
  X,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  PopoverTanggalReminder,
  formatTanggalNotion,
  type NilaiJadwalTodo,
} from "./popover-tanggal-reminder";
import {
  buatTodoCepat,
  hapusBanyakCatatan,
  hapusCatatan,
  simpanMetadataTodo,
} from "@/lib/actions/follow-up";
import {
  tambahHariIso,
  termasukJadwal,
  type OpsiReminderTodo,
} from "@/lib/follow-up/reminder";
import {
  apakahTodoTerlewat,
  LABEL_PRIORITAS_TODO,
  pecahNamaPic,
  PRIORITAS_TODO,
  type PrioritasTodo,
  type StatusTodo,
  type TodoItemRingkas,
} from "@/lib/schemas/follow-up";

interface NotionTodoBoardProps {
  catatanAwal: TodoItemRingkas[];
  profilId: string;
  hariIniWita: string;
  daftarStaf: Array<{ id: string; nama: string }>;
  userIdsPushAktif: string[];
}

const KELAS_PRIORITAS: Record<PrioritasTodo, string> = {
  high: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  medium: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  low: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  perlu_follow_up:
    "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
};

export function NotionTodoBoard({
  catatanAwal,
  profilId,
  hariIniWita,
  daftarStaf,
  userIdsPushAktif,
}: NotionTodoBoardProps) {
  const [items, setItems] = useState<TodoItemRingkas[]>(catatanAwal);
  const [tabUtama, setTabUtama] = useState<"todo" | "schedule">("todo");
  const [subTabTodo, setSubTabTodo] = useState<"todo" | "completed" | "all">(
    "todo"
  );
  const [subTabSchedule, setSubTabSchedule] = useState<
    "today" | "tomorrow" | "this_week"
  >("today");

  const [filterVisibilitas, setFilterVisibilitas] = useState<
    "semua" | "punya_saya" | "publik"
  >("semua");
  const [filterPrioritas, setFilterPrioritas] = useState<string>("semua");
  const [pencarian, setPencarian] = useState("");

  // Inline tambah baris baru
  const [judulBaru, setJudulBaru] = useState("");
  const [sedangTambah, setSedangTambah] = useState(false);

  // Edit judul inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingJudul, setEditingJudul] = useState("");

  // Side-sheet catatan singkat (tanpa Tiptap / upload gambar)
  const [sheetItem, setSheetItem] = useState<TodoItemRingkas | null>(null);
  const [catatanSheet, setCatatanSheet] = useState("");
  const [isPending, startTransition] = useTransition();

  // Dialog konfirmasi hapus satuan & massal
  const [hapusTarget, setHapusTarget] = useState<TodoItemRingkas | null>(null);
  const [modePilih, setModePilih] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkHapusOpen, setBulkHapusOpen] = useState(false);

  // Trigger manual pemeriksaan reminder jatuh tempo
  const [sedangCekReminder, setSedangCekReminder] = useState(false);

  const pushAktifSet = useMemo(
    () => new Set(userIdsPushAktif),
    [userIdsPushAktif]
  );

  const sayaAktifPush = pushAktifSet.has(profilId);

  const petaStaf = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of daftarStaf) m.set(s.id, s.nama);
    return m;
  }, [daftarStaf]);

  // Filter dasar (visibilitas, prioritas, pencarian)
  const itemsDasar = useMemo(() => {
    const q = pencarian.trim().toLowerCase();
    return items.filter((item) => {
      if (filterVisibilitas === "punya_saya" && item.pemilik_id !== profilId) {
        return false;
      }
      if (filterVisibilitas === "publik" && item.visibilitas !== "publik") {
        return false;
      }
      if (filterPrioritas !== "semua" && item.prioritas !== filterPrioritas) {
        return false;
      }
      if (q) {
        const teks =
          `${item.judul ?? ""} ${item.ringkasan ?? ""} ${item.pic_nama ?? ""}`.toLowerCase();
        if (!teks.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterVisibilitas, filterPrioritas, pencarian, profilId]);

  // Filter berdasarkan tab & sub-tab aktif
  const itemsTampil = useMemo(() => {
    if (tabUtama === "todo") {
      return itemsDasar.filter((item) => {
        if (subTabTodo === "todo") return item.status !== "selesai";
        if (subTabTodo === "completed") return item.status === "selesai";
        return true;
      });
    }

    return itemsDasar
      .filter((item) => termasukJadwal(item, subTabSchedule, hariIniWita))
      .sort((a, b) => {
        const ta = `${a.tanggal_mulai ?? a.tenggat ?? "9999"} ${a.waktu_mulai ?? "99:99"}`;
        const tb = `${b.tanggal_mulai ?? b.tenggat ?? "9999"} ${b.waktu_mulai ?? "99:99"}`;
        return ta.localeCompare(tb);
      });
  }, [itemsDasar, tabUtama, subTabTodo, subTabSchedule, hariIniWita]);

  const hitungan = useMemo(() => {
    let aktif = 0;
    let selesai = 0;
    let hariIni = 0;
    let besok = 0;
    let mingguIni = 0;
    let terlewat = 0;

    for (const item of itemsDasar) {
      if (item.status === "selesai") selesai += 1;
      else aktif += 1;
      if (termasukJadwal(item, "today", hariIniWita)) hariIni += 1;
      if (termasukJadwal(item, "tomorrow", hariIniWita)) besok += 1;
      if (termasukJadwal(item, "this_week", hariIniWita)) mingguIni += 1;
      if (apakahTodoTerlewat(item.tenggat, item.status, hariIniWita)) {
        terlewat += 1;
      }
    }
    return { aktif, selesai, semua: itemsDasar.length, hariIni, besok, mingguIni, terlewat };
  }, [itemsDasar, hariIniWita]);

  // Tambah tugas baru inline
  const handleTambahInline = async (judulInput?: string) => {
    const teks = (judulInput ?? judulBaru).trim();
    if (!teks) return;

    const tanggalDefault =
      tabUtama === "schedule"
        ? subTabSchedule === "tomorrow"
          ? tambahHariIso(hariIniWita, 1)
          : hariIniWita
        : null;

    setSedangTambah(true);
    try {
      const res = await buatTodoCepat({
        judul: teks,
        status: "belum_mulai",
        prioritas: "perlu_follow_up",
        tanggalMulai: tanggalDefault,
        visibilitas: filterVisibilitas === "publik" ? "publik" : "pribadi",
      });

      if (!res.berhasil || !res.data) {
        toast.error(res.berhasil ? "Gagal menambahkan tugas." : res.galat);
        return;
      }

      setItems((prev) => [res.data!, ...prev]);
      setJudulBaru("");
      toast.success(
        tanggalDefault
          ? "Tugas ditambahkan & disinkronkan ke Kalender Kegiatan."
          : "Tugas ditambahkan."
      );
    } finally {
      setSedangTambah(false);
    }
  };

  // Update field inline optimistik
  const handlePatchInline = (
    id: string,
    patchUi: Partial<TodoItemRingkas>,
    patchServer: Record<string, unknown>,
    pesanSukses?: string
  ) => {
    const sebelum = items.find((i) => i.id === id);
    if (!sebelum) return;

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patchUi } : item))
    );

    startTransition(async () => {
      const res = await simpanMetadataTodo(id, patchServer);
      if (!res.berhasil) {
        setItems((prev) =>
          prev.map((item) => (item.id === id ? sebelum : item))
        );
        toast.error(res.galat);
        return;
      }
      if (res.data) {
        setItems((prev) =>
          prev.map((item) => (item.id === id ? res.data! : item))
        );
      }
      if (pesanSukses) toast.success(pesanSukses);
    });
  };

  const handleToggleSelesai = (item: TodoItemRingkas) => {
    if (item.pemilik_id !== profilId) return;
    const statusBaru: StatusTodo =
      item.status === "selesai" ? "belum_mulai" : "selesai";
    handlePatchInline(item.id, { status: statusBaru }, { status: statusBaru });
  };

  const handleSimpanJudulInline = (item: TodoItemRingkas) => {
    const bersih = editingJudul.trim();
    setEditingId(null);
    if (bersih === (item.judul ?? "")) return;
    handlePatchInline(item.id, { judul: bersih || null }, { judul: bersih || null });
  };

  const handleSimpanJadwal = (
    item: TodoItemRingkas,
    jadwal: NilaiJadwalTodo
  ) => {
    handlePatchInline(
      item.id,
      {
        tanggal_mulai: jadwal.tanggalMulai,
        tanggal_akhir: jadwal.tanggalAkhir,
        sertakan_waktu: jadwal.sertakanWaktu,
        waktu_mulai: jadwal.waktuMulai,
        opsi_reminder: jadwal.opsiReminder,
      },
      {
        tanggalMulai: jadwal.tanggalMulai,
        tanggalAkhir: jadwal.tanggalAkhir,
        sertakanWaktu: jadwal.sertakanWaktu,
        waktuMulai: jadwal.waktuMulai,
        opsiReminder: jadwal.opsiReminder as OpsiReminderTodo,
      },
      jadwal.tanggalMulai
        ? "Jadwal diperbarui & otomatis masuk ke Kalender Kegiatan."
        : "Jadwal dikosongkan dari kalender."
    );
  };

  const handleTogglePic = (item: TodoItemRingkas, stafId: string) => {
    const sekarang = new Set(item.pic_ids);
    if (sekarang.has(stafId)) sekarang.delete(stafId);
    else sekarang.add(stafId);

    const picIdsBaru = Array.from(sekarang);
    const namaBaru = picIdsBaru
      .map((id) => petaStaf.get(id))
      .filter((n): n is string => Boolean(n))
      .join(", ");

    handlePatchInline(
      item.id,
      {
        pic_ids: picIdsBaru,
        pic_id: picIdsBaru[0] ?? null,
        pic_nama: namaBaru || null,
      },
      {
        picIds: picIdsBaru,
        picNama: namaBaru || null,
      }
    );
  };

  const itemsMilikSayaTampil = useMemo(
    () => itemsTampil.filter((i) => i.pemilik_id === profilId),
    [itemsTampil, profilId]
  );

  const semuaMilikSayaTerpilih =
    itemsMilikSayaTampil.length > 0 &&
    itemsMilikSayaTampil.every((i) => selectedIds.has(i.id));

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePilihSemuaTampil = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (semuaMilikSayaTerpilih) {
        for (const item of itemsMilikSayaTampil) next.delete(item.id);
      } else {
        for (const item of itemsMilikSayaTampil) next.add(item.id);
      }
      return next;
    });
  };

  const handleHapus = () => {
    if (!hapusTarget) return;
    const targetId = hapusTarget.id;
    startTransition(async () => {
      const res = await hapusCatatan(targetId);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== targetId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
      setHapusTarget(null);
      if (sheetItem?.id === targetId) setSheetItem(null);
      toast.success("Tugas dihapus beserta jadwal kalendernya.");
    });
  };

  const handleHapusMassal = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const res = await hapusBanyakCatatan(ids);
      if (!res.berhasil) {
        toast.error(res.galat);
        return;
      }
      const hapusSet = new Set(ids);
      setItems((prev) => prev.filter((i) => !hapusSet.has(i.id)));
      setSelectedIds(new Set());
      setBulkHapusOpen(false);
      setModePilih(false);
      if (sheetItem && hapusSet.has(sheetItem.id)) setSheetItem(null);
      toast.success(
        res.pesan ?? `${ids.length} tugas dihapus beserta jadwal kalendernya.`
      );
    });
  };

  const handleSimpanCatatanSheet = () => {
    if (!sheetItem) return;
    const teks = catatanSheet.trim();
    handlePatchInline(
      sheetItem.id,
      { ringkasan: teks.slice(0, 200) },
      { ringkasan: teks },
      "Catatan tugas disimpan."
    );
    setSheetItem((prev) =>
      prev ? { ...prev, ringkasan: teks.slice(0, 200) } : null
    );
  };

  const handleKirimPengingatJatuhTempo = async () => {
    setSedangCekReminder(true);
    try {
      const res = await fetch("/api/cron/todo-reminder", { method: "POST" });
      const data = (await res.json()) as {
        berhasil?: boolean;
        diproses?: number;
        webPushTerkirim?: number;
        galat?: string;
      };
      if (!res.ok || !data.berhasil) {
        toast.error(data.galat ?? "Gagal memeriksa pengingat.");
        return;
      }
      if ((data.diproses ?? 0) === 0) {
        toast.info("Belum ada pengingat To-Do yang jatuh tempo saat ini.");
      } else {
        toast.success(
          `${data.diproses} pengingat diproses (${data.webPushTerkirim ?? 0} Web Push terkirim ke PIC).`
        );
      }
    } catch {
      toast.error("Gagal menghubungi server pengingat.");
    } finally {
      setSedangCekReminder(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Tab Utama: To-Do List | Schedule + Aksi Kanan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tabUtama}
          onValueChange={(v) => setTabUtama(v === "schedule" ? "schedule" : "todo")}
        >
          <TabsList>
            <TabsTrigger value="todo" className="gap-1.5">
              <ListTodo className="size-4" />
              To-Do List
              <Badge variant="secondary" className="ml-0.5 text-[10px]">
                {hitungan.aktif}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="schedule" className="gap-1.5">
              <CalendarDays className="size-4" />
              Schedule
              <Badge variant="secondary" className="ml-0.5 text-[10px]">
                {hitungan.mingguIni}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleKirimPengingatJatuhTempo}
            disabled={sedangCekReminder}
            title="Periksa dan kirim pengingat To-Do yang sudah jatuh tempo ke PIC sekarang"
          >
            {sedangCekReminder ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <BellRing className="mr-1.5 size-3.5 text-sky-600" />
            )}
            Cek Pengingat
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/kegiatan" />}
          >
            <Calendar className="mr-1.5 size-3.5" />
            Kalender Kegiatan
          </Button>
          <Button
            type="button"
            variant={modePilih ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              setModePilih((prev) => {
                if (prev) setSelectedIds(new Set());
                return !prev;
              });
            }}
          >
            <CheckSquare className="mr-1.5 size-3.5" />
            {modePilih ? "Selesai Pilih" : "Pilih"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const inputEl = document.getElementById("input-tambah-todo-inline");
              if (inputEl) {
                inputEl.focus();
                inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
              }
            }}
          >
            <Plus className="mr-1.5 size-4" />
            Baru
          </Button>
        </div>
      </div>

      {/* Peringatan Web Push jika pengguna sendiri belum mengaktifkan notifikasi browser */}
      {!sayaAktifPush && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-3.5 py-2 text-xs">
          <p className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <BellOff className="size-3.5 shrink-0" />
            <span>
              Web Push browser Anda belum aktif. Aktifkan notifikasi lewat ikon{" "}
              <strong>Lonceng</strong> di pojok kanan atas agar pengingat To-Do
              & Schedule masuk otomatis saat Anda ditugaskan sebagai PIC.
            </span>
          </p>
        </div>
      )}

      {/* Sub-Tab & Bar Filter ala Notion */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
        {/* Sub-Tabs */}
        {tabUtama === "todo" ? (
          <div className="flex items-center gap-1">
            {(
              [
                { id: "todo", label: "Todo", count: hitungan.aktif },
                { id: "completed", label: "Completed", count: hitungan.selesai },
                { id: "all", label: "All", count: hitungan.semua },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubTabTodo(sub.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  subTabTodo === sub.id
                    ? "bg-primary/12 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {sub.id === "completed" && <CheckCircle2 className="size-3.5" />}
                {sub.label}
                <span className="text-[10px] opacity-75 tabular-nums">
                  {sub.count}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {(
              [
                { id: "today", label: "Today", count: hitungan.hariIni },
                { id: "tomorrow", label: "Tomorrow", count: hitungan.besok },
                {
                  id: "this_week",
                  label: "This week",
                  count: hitungan.mingguIni,
                },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubTabSchedule(sub.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  subTabSchedule === sub.id
                    ? "bg-primary/12 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Calendar className="size-3.5" />
                {sub.label}
                <span className="text-[10px] opacity-75 tabular-nums">
                  {sub.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={pencarian}
              onChange={(e) => setPencarian(e.target.value)}
              placeholder="Cari tugas atau PIC..."
              className="h-8 pl-8 pr-7 text-xs"
            />
            {pencarian && (
              <button
                type="button"
                onClick={() => setPencarian("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          <Select
            value={filterVisibilitas}
            onValueChange={(v) => {
              if (v === "semua" || v === "punya_saya" || v === "publik") {
                setFilterVisibilitas(v);
              }
            }}
          >
            <SelectTrigger className="h-8 w-[125px] text-xs">
              <SelectValue>
                {(v: string | null) =>
                  v === "punya_saya"
                    ? "Punya Saya"
                    : v === "publik"
                      ? "Publik"
                      : "Semua Akses"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Akses</SelectItem>
              <SelectItem value="punya_saya">Punya Saya</SelectItem>
              <SelectItem value="publik">Publik</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filterPrioritas}
            onValueChange={(v) => {
              if (v) setFilterPrioritas(v);
            }}
          >
            <SelectTrigger className="h-8 w-[140px] text-xs">
              <SelectValue>
                {(v: string | null) =>
                  !v || v === "semua"
                    ? "Semua Prioritas"
                    : (LABEL_PRIORITAS_TODO[v as PrioritasTodo] ?? v)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua Prioritas</SelectItem>
              {PRIORITAS_TODO.map((kode) => (
                <SelectItem key={kode} value={kode}>
                  {LABEL_PRIORITAS_TODO[kode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bulk Action Bar saat Mode Pilih aktif */}
      {modePilih && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/[0.04] px-3.5 py-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <Checkbox
              checked={semuaMilikSayaTerpilih}
              disabled={itemsMilikSayaTampil.length === 0}
              onCheckedChange={togglePilihSemuaTampil}
              aria-label="Pilih semua tugas milik saya"
            />
            <span className="text-xs font-medium">
              {selectedIds.size > 0
                ? `${selectedIds.size} tugas dipilih`
                : `Pilih semua milik saya (${itemsMilikSayaTampil.length})`}
            </span>
          </label>

          <div className="flex items-center gap-2">
            {selectedIds.size > 0 && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isPending}
                onClick={() => setBulkHapusOpen(true)}
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Hapus ({selectedIds.size})
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedIds(new Set());
                setModePilih(false);
              }}
            >
              Batal
            </Button>
          </div>
        </div>
      )}

      {/* Tabel Database Inline ala Notion */}
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {modePilih && (
                <TableHead className="w-10 text-center">
                  <Checkbox
                    checked={semuaMilikSayaTerpilih}
                    disabled={itemsMilikSayaTampil.length === 0}
                    onCheckedChange={togglePilihSemuaTampil}
                    aria-label="Pilih semua tugas milik saya"
                  />
                </TableHead>
              )}
              <TableHead className="w-10 text-center" title="Selesai">
                <CheckCircle2 className="mx-auto size-3.5 text-muted-foreground" />
              </TableHead>
              <TableHead className="min-w-[240px]">Task</TableHead>
              <TableHead className="min-w-[165px]">Date</TableHead>
              <TableHead className="min-w-[140px]">Due Date</TableHead>
              <TableHead className="min-w-[145px]">Priority</TableHead>
              <TableHead className="min-w-[175px]">PIC</TableHead>
              <TableHead className="w-[100px] text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {itemsTampil.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={modePilih ? 8 : 7}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  {tabUtama === "schedule"
                    ? "Belum ada tugas yang dijadwalkan pada rentang ini. Tambahkan tugas di baris bawah untuk otomatis menjadwalkannya."
                    : "Belum ada tugas di daftar ini."}
                </TableCell>
              </TableRow>
            ) : (
              itemsTampil.map((item) => {
                const adalahPemilik = item.pemilik_id === profilId;
                const dipilih = selectedIds.has(item.id);
                const selesai = item.status === "selesai";
                const terlewat = apakahTodoTerlewat(
                  item.tenggat,
                  item.status,
                  hariIniWita
                );
                const namaPicList = pecahNamaPic(item.pic_nama);
                const adaPicTanpaPush =
                  item.opsi_reminder !== "none" &&
                  item.pic_ids.length > 0 &&
                  item.pic_ids.some((uid) => !pushAktifSet.has(uid));

                return (
                  <TableRow
                    key={item.id}
                    className={`group ${dipilih ? "bg-primary/[0.04]" : ""}`}
                  >
                    {modePilih && (
                      <TableCell className="text-center">
                        <Checkbox
                          checked={dipilih}
                          disabled={!adalahPemilik}
                          onCheckedChange={() => toggleSelectItem(item.id)}
                          aria-label={`Pilih ${item.judul ?? "tugas"} untuk dihapus`}
                        />
                      </TableCell>
                    )}
                    {/* Checkbox Selesai */}
                    <TableCell className="text-center">
                      <Checkbox
                        checked={selesai}
                        disabled={!adalahPemilik}
                        onCheckedChange={() => handleToggleSelesai(item)}
                        aria-label={`Tandai ${item.judul ?? "tugas"} selesai`}
                      />
                    </TableCell>

                    {/* Task (inline edit) */}
                    <TableCell className="max-w-[340px]">
                      {editingId === item.id ? (
                        <Input
                          autoFocus
                          value={editingJudul}
                          onChange={(e) => setEditingJudul(e.target.value)}
                          onBlur={() => handleSimpanJudulInline(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              handleSimpanJudulInline(item);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          className="h-7 text-sm"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!adalahPemilik}
                            onClick={() => {
                              if (!adalahPemilik) return;
                              setEditingId(item.id);
                              setEditingJudul(item.judul ?? "");
                            }}
                            className={`flex-1 truncate text-left text-sm font-medium ${
                              selesai
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            } ${adalahPemilik ? "hover:text-primary" : "cursor-default"}`}
                            title={
                              adalahPemilik
                                ? "Klik untuk ubah nama tugas"
                                : item.judul ?? "Tanpa judul"
                            }
                          >
                            {item.judul?.trim() || (
                              <span className="italic text-muted-foreground">
                                Tanpa judul
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSheetItem(item);
                              setCatatanSheet(item.ringkasan ?? "");
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-opacity ${
                              item.ringkasan
                                ? "bg-muted text-muted-foreground opacity-100 hover:text-foreground"
                                : "text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted"
                            }`}
                            title="Buka catatan tugas"
                          >
                            <FileText className="size-3" />
                            {item.ringkasan ? "Catatan" : ""}
                          </button>
                        </div>
                      )}
                    </TableCell>

                    {/* Date + End Date + Time + Remind Popover */}
                    <TableCell>
                      <PopoverTanggalReminder
                        nilai={{
                          tanggalMulai: item.tanggal_mulai,
                          tanggalAkhir: item.tanggal_akhir,
                          sertakanWaktu: item.sertakan_waktu,
                          waktuMulai: item.waktu_mulai,
                          opsiReminder: item.opsi_reminder,
                        }}
                        hariIniWita={hariIniWita}
                        disabled={!adalahPemilik}
                        onSimpan={(jadwalBaru) =>
                          handleSimpanJadwal(item, jadwalBaru)
                        }
                      />
                    </TableCell>

                    {/* Due Date (+ badge Terlewat) */}
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        {adalahPemilik ? (
                          <Popover>
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  className={`inline-flex min-h-7 items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors hover:bg-muted/80 ${
                                    terlewat
                                      ? "font-medium text-rose-600 dark:text-rose-400"
                                      : item.tenggat
                                        ? "text-foreground"
                                        : "text-muted-foreground/60 hover:text-muted-foreground"
                                  }`}
                                />
                              }
                            >
                              {item.tenggat
                                ? formatTanggalNotion(item.tenggat)
                                : "—"}
                            </PopoverTrigger>
                            <PopoverContent align="start" className="w-60 space-y-2 p-3">
                              <Label className="text-xs font-medium">
                                Due Date (Tenggat)
                              </Label>
                              <Input
                                type="date"
                                value={item.tenggat ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value || null;
                                  handlePatchInline(
                                    item.id,
                                    { tenggat: val },
                                    { tenggat: val }
                                  );
                                }}
                                className="h-8 text-xs"
                              />
                              {item.tenggat && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="xs"
                                  className="w-full text-muted-foreground"
                                  onClick={() =>
                                    handlePatchInline(
                                      item.id,
                                      { tenggat: null },
                                      { tenggat: null }
                                    )
                                  }
                                >
                                  Hapus Tenggat
                                </Button>
                              )}
                            </PopoverContent>
                          </Popover>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {item.tenggat
                              ? formatTanggalNotion(item.tenggat)
                              : "—"}
                          </span>
                        )}

                        {terlewat && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:text-rose-300">
                            <AlertTriangle className="size-2.5" />
                            Terlewat
                          </span>
                        )}
                      </div>
                    </TableCell>

                    {/* Priority (gunakan prioritas eksisting) */}
                    <TableCell>
                      {adalahPemilik ? (
                        <Select
                          value={item.prioritas}
                          onValueChange={(v) => {
                            if (
                              v &&
                              (PRIORITAS_TODO as readonly string[]).includes(v)
                            ) {
                              const p = v as PrioritasTodo;
                              handlePatchInline(
                                item.id,
                                { prioritas: p },
                                { prioritas: p }
                              );
                            }
                          }}
                        >
                          <SelectTrigger
                            className={`h-7 w-fit border px-2 text-xs font-medium ${KELAS_PRIORITAS[item.prioritas]}`}
                          >
                            <SelectValue>
                              {(v: string | null) =>
                                v
                                  ? (LABEL_PRIORITAS_TODO[v as PrioritasTodo] ??
                                    v)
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
                      ) : (
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${KELAS_PRIORITAS[item.prioritas]}`}
                        >
                          {LABEL_PRIORITAS_TODO[item.prioritas]}
                        </Badge>
                      )}
                    </TableCell>

                    {/* Multi-PIC + status Web Push */}
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {adalahPemilik ? (
                          <Popover>
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  className="inline-flex min-h-7 max-w-[190px] flex-wrap items-center gap-1 rounded-md px-1.5 py-1 text-left text-xs transition-colors hover:bg-muted/80"
                                />
                              }
                            >
                              {namaPicList.length > 0 ? (
                                namaPicList.slice(0, 2).map((nama) => (
                                  <span
                                    key={nama}
                                    className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium"
                                  >
                                    {nama}
                                  </span>
                                ))
                              ) : (
                                <span className="inline-flex items-center gap-1 text-muted-foreground/60">
                                  <Users className="size-3" />
                                  Pilih PIC
                                </span>
                              )}
                              {namaPicList.length > 2 && (
                                <span className="text-[10px] text-muted-foreground">
                                  +{namaPicList.length - 2}
                                </span>
                              )}
                            </PopoverTrigger>
                            <PopoverContent align="start" className="w-64 space-y-2 p-2.5">
                              <p className="text-xs font-semibold">
                                Pilih PIC (bisa lebih dari 1)
                              </p>
                              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                                {daftarStaf.map((staf) => {
                                  const dipilih = item.pic_ids.includes(staf.id);
                                  const pushAktif = pushAktifSet.has(staf.id);
                                  return (
                                    <label
                                      key={staf.id}
                                      className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted"
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <Checkbox
                                          checked={dipilih}
                                          onCheckedChange={() =>
                                            handleTogglePic(item, staf.id)
                                          }
                                        />
                                        <span className="truncate">
                                          {staf.nama}
                                        </span>
                                      </span>
                                      {pushAktif ? (
                                        <span
                                          title="Web Push aktif — akan menerima notifikasi pengingat"
                                          className="inline-flex shrink-0 items-center text-emerald-600"
                                        >
                                          <Bell className="size-3" />
                                        </span>
                                      ) : (
                                        <span
                                          title="Web Push belum aktif di perangkat PIC ini"
                                          className="inline-flex shrink-0 items-center text-muted-foreground/45"
                                        >
                                          <BellOff className="size-3" />
                                        </span>
                                      )}
                                    </label>
                                  );
                                })}
                              </div>
                            </PopoverContent>
                          </Popover>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {namaPicList.join(", ") || "—"}
                          </span>
                        )}

                        {adaPicTanpaPush && (
                          <span
                            title="Sebagian PIC belum mengaktifkan Web Push — pengingat tetap masuk ke Lonceng In-App."
                            className="inline-flex text-amber-500"
                          >
                            <BellOff className="size-3" />
                          </span>
                        )}
                      </div>
                    </TableCell>

                    {/* Aksi: Visibilitas + Hapus */}
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {adalahPemilik && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const baru =
                                  item.visibilitas === "publik"
                                    ? "pribadi"
                                    : "publik";
                                handlePatchInline(
                                  item.id,
                                  { visibilitas: baru },
                                  { visibilitas: baru },
                                  baru === "publik"
                                    ? "Tugas diubah menjadi Publik."
                                    : "Tugas diubah menjadi Pribadi."
                                );
                              }}
                              title={
                                item.visibilitas === "publik"
                                  ? "Publik (klik untuk jadikan Pribadi)"
                                  : "Pribadi (klik untuk bagikan ke tim)"
                              }
                              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              {item.visibilitas === "publik" ? (
                                <Globe className="size-3.5 text-emerald-600" />
                              ) : (
                                <Lock className="size-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setHapusTarget(item)}
                              title="Hapus tugas"
                              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-60 transition-colors hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}

            {/* Baris "+ Tambah tugas baru..." inline ala Notion */}
            <TableRow className="hover:bg-muted/20">
              {modePilih && <TableCell />}
              <TableCell className="text-center text-muted-foreground">
                {sedangTambah ? (
                  <Loader2 className="mx-auto size-4 animate-spin" />
                ) : (
                  <Plus className="mx-auto size-4" />
                )}
              </TableCell>
              <TableCell colSpan={6}>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleTambahInline();
                  }}
                  className="flex items-center gap-2"
                >
                  <Input
                    id="input-tambah-todo-inline"
                    value={judulBaru}
                    onChange={(e) => setJudulBaru(e.target.value)}
                    disabled={sedangTambah}
                    placeholder={
                      tabUtama === "schedule"
                        ? `+ Tambah jadwal untuk ${
                            subTabSchedule === "tomorrow"
                              ? "besok"
                              : "hari ini"
                          }... (tekan Enter)`
                        : "+ Tambah tugas baru... (tekan Enter)"
                    }
                    className="h-8 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
                  />
                  {judulBaru.trim().length > 0 && (
                    <Button type="submit" size="xs" disabled={sedangTambah}>
                      Tambah
                    </Button>
                  )}
                </form>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      {/* Side-Sheet Catatan Singkat (pengganti editor dokumen berat) */}
      <Sheet
        open={Boolean(sheetItem)}
        onOpenChange={(open) => {
          if (!open) setSheetItem(null);
        }}
      >
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{sheetItem?.judul || "Catatan Tugas"}</SheetTitle>
            <SheetDescription>
              Tambahkan rincian singkat atau tindak lanjut untuk tugas ini.
            </SheetDescription>
          </SheetHeader>

          {sheetItem && (
            <div className="mt-4 space-y-4 px-4">
              <div className="space-y-1.5">
                <Label htmlFor="catatan-tugas-sheet">Catatan</Label>
                <Textarea
                  id="catatan-tugas-sheet"
                  rows={8}
                  value={catatanSheet}
                  onChange={(e) => setCatatanSheet(e.target.value)}
                  disabled={sheetItem.pemilik_id !== profilId || isPending}
                  placeholder="Tulis catatan singkat, agenda diskusi, atau poin tindak lanjut..."
                />
              </div>

              {sheetItem.pemilik_id === profilId && (
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSimpanCatatanSheet}
                    disabled={isPending}
                  >
                    Simpan Catatan
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    nativeButton={false}
                    render={<Link href={`/follow-up/${sheetItem.id}`} />}
                  >
                    Buka Halaman Detail
                  </Button>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Dialog Konfirmasi Hapus Massal */}
      <Dialog open={bulkHapusOpen} onOpenChange={setBulkHapusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus {selectedIds.size} Tugas Terpilih?</DialogTitle>
            <DialogDescription>
              Seluruh {selectedIds.size} tugas terpilih akan dihapus permanen
              beserta jadwal terkait di Kalender Kegiatan. Tindakan ini tidak
              dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setBulkHapusOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleHapusMassal}
              disabled={isPending}
            >
              {isPending ? "Menghapus..." : `Hapus ${selectedIds.size} Tugas`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <Dialog
        open={Boolean(hapusTarget)}
        onOpenChange={(open) => {
          if (!open) setHapusTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Tugas?</DialogTitle>
            <DialogDescription>
              Tugas{" "}
              <span className="font-medium text-foreground">
                &ldquo;{hapusTarget?.judul || "Tanpa judul"}&rdquo;
              </span>{" "}
              akan dihapus permanen beserta jadwal terkait di Kalender Kegiatan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setHapusTarget(null)}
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
