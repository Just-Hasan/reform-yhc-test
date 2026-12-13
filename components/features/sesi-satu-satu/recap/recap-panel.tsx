"use client";

/**
 * Panel rekap anonim sesi satu-satu.
 *
 * Tata letak: filter & sortir di atas, seluruh kartu/tabel data di atas
 * (termasuk pie chart distribusi eNPS dan klaster isu), dan narasi rekap
 * di bagian paling bawah.
 */

import { Cell, Pie, PieChart } from "recharts";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  BUTIR_SKOR,
  buildRecapNarrative,
  formatPersentase,
  formatRata,
  interpretasiEnps,
  labelKlaster,
  labelSubIsu,
  type RecapEnps,
  type RecapKlaster,
  type RecapResult,
  type UnitKerjaRow,
} from "@/lib/sesi-satu-satu";
import { WARNA_CHART } from "@/lib/warna-chart";

export type SortirUnitRekap =
  | "kelompok"
  | "unit"
  | "enps_desc"
  | "enps_asc"
  | "sesi_desc";

const LABEL_SORTIR_UNIT: Record<SortirUnitRekap, string> = {
  kelompok: "Kelompok unit (A–Z)",
  unit: "Nama unit (A–Z)",
  enps_desc: "Skor eNPS tertinggi",
  enps_asc: "Skor eNPS terendah",
  sesi_desc: "Jumlah sesi terbanyak",
};

interface RecapPanelProps {
  recap: RecapResult;
  periode?: string;
  cakupanLabel?: string;
  unitKerja?: UnitKerjaRow[];
  kelompok?: string;
  unitId?: string;
  sortirUnit?: SortirUnitRekap;
  sedangMemuat?: boolean;
  onUbahKelompok?: (kelompok: string) => void;
  onUbahUnit?: (unitId: string) => void;
  onUbahSortirUnit?: (sortir: SortirUnitRekap) => void;
}

function formatSkorEnps(skor: number | null | undefined): string {
  if (skor === null || skor === undefined) return "-";
  return skor > 0 ? `+${formatPersentase(skor)}` : formatPersentase(skor);
}

export function RecapPanel({
  recap,
  periode,
  cakupanLabel,
  unitKerja = [],
  kelompok = "semua",
  unitId = "semua",
  sortirUnit = "kelompok",
  sedangMemuat = false,
  onUbahKelompok,
  onUbahUnit,
  onUbahSortirUnit,
}: RecapPanelProps) {
  const narasi = buildRecapNarrative(recap, periode, cakupanLabel);

  const daftarKelompok = Array.from(
    new Set(unitKerja.map((u) => u.kelompok))
  ).map((k) => ({ value: k, label: k }));

  const daftarUnit = (
    kelompok === "semua"
      ? unitKerja
      : unitKerja.filter((u) => u.kelompok === kelompok)
  ).map((u) => ({ value: String(u.id), label: u.nama }));

  const adaFilterCakupan = kelompok !== "semua" || unitId !== "semua";

  const unitTerurut = [...(recap.unit_kerja ?? [])].sort((a, b) => {
    if (sortirUnit === "unit") {
      return a.unit.localeCompare(b.unit, "id");
    }
    if (sortirUnit === "enps_desc") {
      const ea = a.enps?.skor_enps ?? -999;
      const eb = b.enps?.skor_enps ?? -999;
      return eb !== ea ? eb - ea : a.unit.localeCompare(b.unit, "id");
    }
    if (sortirUnit === "enps_asc") {
      const ea = a.enps?.skor_enps ?? 999;
      const eb = b.enps?.skor_enps ?? 999;
      return ea !== eb ? ea - eb : a.unit.localeCompare(b.unit, "id");
    }
    if (sortirUnit === "sesi_desc") {
      return b.jumlah_sesi !== a.jumlah_sesi
        ? b.jumlah_sesi - a.jumlah_sesi
        : a.unit.localeCompare(b.unit, "id");
    }
    const cmpK = a.kelompok.localeCompare(b.kelompok, "id");
    return cmpK !== 0 ? cmpK : a.unit.localeCompare(b.unit, "id");
  });

  const kelompokTerurut = [...(recap.kelompok_unit ?? [])].sort((a, b) => {
    if (sortirUnit === "enps_desc") {
      const ea = a.enps?.skor_enps ?? -999;
      const eb = b.enps?.skor_enps ?? -999;
      return eb !== ea ? eb - ea : a.kelompok.localeCompare(b.kelompok, "id");
    }
    if (sortirUnit === "enps_asc") {
      const ea = a.enps?.skor_enps ?? 999;
      const eb = b.enps?.skor_enps ?? 999;
      return ea !== eb ? ea - eb : a.kelompok.localeCompare(b.kelompok, "id");
    }
    if (sortirUnit === "sesi_desc") {
      return (b.jumlah_sesi ?? 0) - (a.jumlah_sesi ?? 0);
    }
    return a.kelompok.localeCompare(b.kelompok, "id");
  });

  const ringkasan = recap.ringkasan ?? {};
  const enps = recap.enps;

  return (
    <div className="space-y-4">
      {/* Kontrol filter & sortir */}
      {unitKerja.length > 0 && onUbahKelompok && onUbahUnit && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label
              className="text-sm font-medium"
              htmlFor="rekap-filter-kelompok"
            >
              Kelompok unit
            </label>
            <Select
              value={kelompok}
              onValueChange={(v) => onUbahKelompok(v ?? "semua")}
              items={{
                semua: "Semua kelompok",
                ...Object.fromEntries(
                  daftarKelompok.map((k) => [k.value, k.label])
                ),
              }}
            >
              <SelectTrigger id="rekap-filter-kelompok" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua kelompok</SelectItem>
                {daftarKelompok.map((k) => (
                  <SelectItem key={k.value} value={k.value}>
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="rekap-filter-unit">
              Unit kerja
            </label>
            <Select
              value={unitId}
              onValueChange={(v) => onUbahUnit(v ?? "semua")}
              items={{
                semua: "Semua unit",
                ...Object.fromEntries(daftarUnit.map((u) => [u.value, u.label])),
              }}
            >
              <SelectTrigger id="rekap-filter-unit" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua unit</SelectItem>
                {daftarUnit.map((u) => (
                  <SelectItem key={u.value} value={u.value}>
                    {u.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {onUbahSortirUnit && (
            <div className="space-y-1">
              <label
                className="text-sm font-medium"
                htmlFor="rekap-sortir-unit"
              >
                Urutkan rincian unit
              </label>
              <Select
                value={sortirUnit}
                onValueChange={(v) =>
                  onUbahSortirUnit((v as SortirUnitRekap) ?? "kelompok")
                }
                items={LABEL_SORTIR_UNIT}
              >
                <SelectTrigger id="rekap-sortir-unit" className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(LABEL_SORTIR_UNIT) as SortirUnitRekap[]).map(
                    (k) => (
                      <SelectItem key={k} value={k}>
                        {LABEL_SORTIR_UNIT[k]}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
          )}

          {adaFilterCakupan && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onUbahKelompok("semua");
                onUbahUnit("semua");
              }}
            >
              Reset ke semua unit
            </Button>
          )}
        </div>
      )}

      {!recap.tersedia || recap.total_sesi === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum ada data rekap</CardTitle>
            <CardDescription>
              {cakupanLabel
                ? `Belum ada sesi selesai untuk cakupan ${cakupanLabel}.`
                : "Belum ada sesi selesai untuk ditampilkan."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Selesaikan sesi satu-satu terlebih dahulu atau pilih unit kerja
              lain.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div
          className={`space-y-4 transition-opacity ${sedangMemuat ? "opacity-60" : ""}`}
        >
          {/* DATA DI ATAS */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Statistik
              judul="Jumlah sesi"
              nilai={String(recap.total_sesi)}
              keterangan="Sesi selesai"
            />
            <Statistik
              judul="Unit berpartisipasi"
              nilai={String(
                recap.total_unit_berpartisipasi ?? unitTerurut.length
              )}
              keterangan="Unit kerja aktif"
            />
            <Statistik
              judul="Skor eNPS"
              nilai={formatSkorEnps(enps?.skor_enps)}
              keterangan={interpretasiEnps(enps?.skor_enps)}
            />
            <Statistik
              judul="Rata-rata kepuasan"
              nilai={formatRata(ringkasan.rata_kepuasan)}
              keterangan="Butir S1–S4"
            />
            <Statistik
              judul="Rata-rata keterlibatan"
              nilai={formatRata(ringkasan.rata_keterlibatan)}
              keterangan="Butir E1–E2"
            />
            <Statistik
              judul="Aspek kerja & U1"
              nilai={formatRata(ringkasan.rata_aspek_kerja)}
              keterangan={`${ringkasan.jumlah_isu_u1 ?? 0} isu U1`}
            />
          </div>

          {/* Rincian eNPS: Promotor, Pasif, Detraktor */}
          <KartuEnps enps={enps} cakupanLabel={cakupanLabel} />

          {/* Rincian per Unit Kerja */}
          {unitTerurut.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rekap per unit kerja</CardTitle>
                <CardDescription>
                  Distribusi Promotor (9–10), Pasif (7–8), Detraktor (0–6), dan
                  skor eNPS tiap unit. Klik baris unit untuk mengerucutkan
                  rekap.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Unit kerja</TableHead>
                      <TableHead>Kelompok</TableHead>
                      <TableHead className="text-right">Sesi</TableHead>
                      <TableHead className="text-right">Promotor</TableHead>
                      <TableHead className="text-right">Pasif</TableHead>
                      <TableHead className="text-right">Detraktor</TableHead>
                      <TableHead className="text-right">Skor eNPS</TableHead>
                      <TableHead className="text-right">Kepuasan</TableHead>
                      <TableHead className="text-right">Keterlibatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unitTerurut.map((item) => {
                      const aktif = unitId === String(item.unit_id);
                      return (
                        <TableRow
                          key={item.unit_id}
                          onClick={() => {
                            if (!onUbahUnit) return;
                            onUbahUnit(aktif ? "semua" : String(item.unit_id));
                          }}
                          className={`${onUbahUnit ? "cursor-pointer" : ""} ${aktif ? "bg-muted/60" : ""}`}
                        >
                          <TableCell className="font-medium">
                            {item.unit}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.kelompok}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.jumlah_sesi}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-emerald-700">
                            {item.enps?.promotor ?? 0}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-amber-700">
                            {item.enps?.pasif ?? 0}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-rose-700">
                            {item.enps?.detraktor ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatSkorEnps(item.enps?.skor_enps)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatRata(item.rata_kepuasan)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatRata(item.rata_keterlibatan)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Rincian per Kelompok Unit */}
          {kelompokTerurut.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rekap per kelompok unit</CardTitle>
                <CardDescription>
                  Ringkasan eNPS dan skor berdasarkan kelompok unit pelaporan.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kelompok</TableHead>
                      <TableHead className="text-right">Sesi</TableHead>
                      <TableHead className="text-right">Promotor</TableHead>
                      <TableHead className="text-right">Pasif</TableHead>
                      <TableHead className="text-right">Detraktor</TableHead>
                      <TableHead className="text-right">Skor eNPS</TableHead>
                      <TableHead className="text-right">Kepuasan</TableHead>
                      <TableHead className="text-right">Keterlibatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {kelompokTerurut.map((item) => (
                      <TableRow key={item.kelompok}>
                        <TableCell className="font-medium">
                          {item.kelompok}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.jumlah_sesi ?? "-"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-emerald-700">
                          {item.enps?.promotor ?? 0}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-amber-700">
                          {item.enps?.pasif ?? 0}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-rose-700">
                          {item.enps?.detraktor ?? 0}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatSkorEnps(item.enps?.skor_enps)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRata(item.rata_kepuasan)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRata(item.rata_keterlibatan)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {(recap.skor ?? []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rata-rata skor per butir</CardTitle>
                <CardDescription>
                  Rata-rata jawaban dan persentase skor pada ambang rendah (≤ 6).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Butir</TableHead>
                      <TableHead>Uraian</TableHead>
                      <TableHead className="text-right">Responden</TableHead>
                      <TableHead className="text-right">Rata-rata</TableHead>
                      <TableHead className="text-right">
                        Di bawah ambang
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(recap.skor ?? []).map((item) => {
                      const butir = BUTIR_SKOR.find(
                        (b) => b.code === item.butir
                      );
                      return (
                        <TableRow key={item.butir}>
                          <TableCell className="font-medium">
                            {item.butir}
                          </TableCell>
                          <TableCell>{butir?.label ?? "-"}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.jumlah_jawab ?? "-"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatRata(item.rata)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.persen_di_bawah_ambang !== undefined
                              ? `${formatPersentase(item.persen_di_bawah_ambang)}%`
                              : "-"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {(recap.klaster_isu ?? []).length > 0 && (
            <KartuKlasterIsu
              klasterIsu={recap.klaster_isu ?? []}
              subIsu={recap.sub_isu ?? []}
            />
          )}

          {(recap.nilai_yhc ?? []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Nilai YHC</CardTitle>
                <CardDescription>
                  Distribusi nilai YHC yang dipilih responden.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Slot</TableHead>
                      <TableHead>Nilai</TableHead>
                      <TableHead className="text-right">Jumlah sesi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(recap.nilai_yhc ?? []).map((item) => (
                      <TableRow key={`${item.slot}-${item.nilai}`}>
                        <TableCell>{item.slot.toUpperCase()}</TableCell>
                        <TableCell>{item.nilai}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.jumlah}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* NARASI DI BAWAH */}
          <Card>
            <CardHeader>
              <CardTitle>Narasi rekap</CardTitle>
              <CardDescription>
                Ringkasan otomatis dari {recap.total_sesi} sesi selesai
                {cakupanLabel ? ` (${cakupanLabel})` : ""}. Nama dan kode sesi
                tidak ditampilkan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {narasi}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

const KONFIGURASI_PIE_ENPS = {
  promotor: {
    label: "Promotor (9–10)",
    theme: WARNA_CHART.emerald,
  },
  pasif: {
    label: "Pasif (7–8)",
    theme: WARNA_CHART.amber,
  },
  detraktor: {
    label: "Detraktor (0–6)",
    theme: WARNA_CHART.rose,
  },
} satisfies ChartConfig;

const PALET_KLASTER = [
  WARNA_CHART.indigo,
  WARNA_CHART.sky,
  WARNA_CHART.teal,
  WARNA_CHART.amber,
  WARNA_CHART.rose,
  WARNA_CHART.emerald,
];

function KartuEnps({
  enps,
  cakupanLabel,
}: {
  enps?: RecapEnps;
  cakupanLabel?: string;
}) {
  const total = enps?.total_responden ?? 0;
  const pPromotor = enps?.persen_promotor ?? 0;
  const pPasif = enps?.persen_pasif ?? 0;
  const pDetraktor = enps?.persen_detraktor ?? 0;

  const dataPie = [
    {
      key: "promotor",
      label: "Promotor (9–10)",
      jumlah: enps?.promotor ?? 0,
      persen: pPromotor,
    },
    {
      key: "pasif",
      label: "Pasif (7–8)",
      jumlah: enps?.pasif ?? 0,
      persen: pPasif,
    },
    {
      key: "detraktor",
      label: "Detraktor (0–6)",
      jumlah: enps?.detraktor ?? 0,
      persen: pDetraktor,
    },
  ].filter((d) => d.jumlah > 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <CardTitle>
              Employee Net Promoter Score (eNPS)
              {cakupanLabel ? ` — ${cakupanLabel}` : ""}
            </CardTitle>
            <CardDescription>
              Dihitung dari butir E5 (skala 0–10): Skor eNPS = % Promotor − %
              Detraktor.
            </CardDescription>
          </div>
          {total > 0 && (
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums">
                {formatSkorEnps(enps?.skor_enps)}
              </p>
              <p className="text-xs text-muted-foreground">
                {interpretasiEnps(enps?.skor_enps)} · {total} responden
              </p>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada responden pada cakupan ini yang mengisi butir E5.
          </p>
        ) : (
          <div className="grid items-center gap-6 md:grid-cols-[240px_1fr]">
            <div className="relative mx-auto h-52 w-52">
              <ChartContainer
                config={KONFIGURASI_PIE_ENPS}
                className="aspect-square h-full w-full"
              >
                <PieChart>
                  <ChartTooltip
                    content={<ChartTooltipContent hideLabel nameKey="key" />}
                  />
                  <Pie
                    data={dataPie}
                    dataKey="jumlah"
                    nameKey="key"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={dataPie.length > 1 ? 3 : 0}
                    strokeWidth={0}
                  >
                    {dataPie.map((item) => (
                      <Cell key={item.key} fill={`var(--color-${item.key})`} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs text-muted-foreground">Skor eNPS</span>
                <span className="text-2xl font-bold tabular-nums">
                  {formatSkorEnps(enps?.skor_enps)}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
                aria-label="Proporsi Promotor, Pasif, dan Detraktor"
              >
                {pPromotor > 0 && (
                  <div
                    className="bg-emerald-500"
                    style={{ width: `${pPromotor}%` }}
                    title={`Promotor ${formatPersentase(pPromotor)}%`}
                  />
                )}
                {pPasif > 0 && (
                  <div
                    className="bg-amber-400"
                    style={{ width: `${pPasif}%` }}
                    title={`Pasif ${formatPersentase(pPasif)}%`}
                  />
                )}
                {pDetraktor > 0 && (
                  <div
                    className="bg-rose-500"
                    style={{ width: `${pDetraktor}%` }}
                    title={`Detraktor ${formatPersentase(pDetraktor)}%`}
                  />
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="text-xs font-medium text-emerald-800">
                    Promotor (Skor 9–10)
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-900">
                    {enps?.promotor ?? 0}{" "}
                    <span className="text-sm font-normal">
                      ({formatPersentase(pPromotor)}%)
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800/80">
                    Sangat puas & bersedia merekomendasikan
                  </p>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                  <p className="text-xs font-medium text-amber-800">
                    Pasif (Skor 7–8)
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-amber-900">
                    {enps?.pasif ?? 0}{" "}
                    <span className="text-sm font-normal">
                      ({formatPersentase(pPasif)}%)
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800/80">
                    Netral, tidak mengurangi atau menambah skor eNPS
                  </p>
                </div>

                <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
                  <p className="text-xs font-medium text-rose-800">
                    Detraktor (Skor 0–6)
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-rose-900">
                    {enps?.detraktor ?? 0}{" "}
                    <span className="text-sm font-normal">
                      ({formatPersentase(pDetraktor)}%)
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-rose-800/80">
                    Kurang puas & perlu tindak lanjut perbaikan
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function KartuKlasterIsu({
  klasterIsu,
  subIsu,
}: {
  klasterIsu: RecapKlaster[];
  subIsu: NonNullable<RecapResult["sub_isu"]>;
}) {
  const dataPie = klasterIsu.map((item) => ({
    key: item.klaster,
    label: `${item.klaster} · ${labelKlaster(item.klaster)}`,
    jumlah: item.jumlah_sesi ?? 0,
  }));

  const konfigurasiPie: ChartConfig = Object.fromEntries(
    dataPie.map((item, index) => [
      item.key,
      {
        label: item.label,
        theme: PALET_KLASTER[index % PALET_KLASTER.length],
      },
    ])
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Klaster isu</CardTitle>
        <CardDescription>
          Proporsi dan rincian isu yang muncul pada cakupan ini (tanpa nama dan
          kode sesi).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid items-center gap-6 md:grid-cols-[240px_1fr]">
          <div className="mx-auto h-48 w-48">
            <ChartContainer
              config={konfigurasiPie}
              className="aspect-square h-full w-full"
            >
              <PieChart>
                <ChartTooltip
                  content={<ChartTooltipContent hideLabel nameKey="key" />}
                />
                <Pie
                  data={dataPie}
                  dataKey="jumlah"
                  nameKey="key"
                  innerRadius={44}
                  outerRadius={80}
                  paddingAngle={dataPie.length > 1 ? 3 : 0}
                  strokeWidth={0}
                >
                  {dataPie.map((item) => (
                    <Cell key={item.key} fill={`var(--color-${item.key})`} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          </div>

          <div>
            <ul className="space-y-2 text-sm">
              {klasterIsu.map((item, index) => {
                const warna = PALET_KLASTER[index % PALET_KLASTER.length];
                return (
                  <li key={item.klaster} className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: warna.light }}
                    />
                    <Badge label={item.klaster} />
                    <span>{labelKlaster(item.klaster)}</span>
                    <span className="text-muted-foreground">
                      ({item.jumlah_sesi} sesi)
                    </span>
                  </li>
                );
              })}
            </ul>

            {subIsu.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {subIsu.map((item) => (
                  <li key={item.sub_isu}>
                    {item.sub_isu} · {labelSubIsu(item.sub_isu)} (
                    {item.jumlah_sesi} sesi)
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Statistik({
  judul,
  nilai,
  keterangan,
}: {
  judul: string;
  nilai: string;
  keterangan?: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <p className="text-sm text-muted-foreground">{judul}</p>
        <p className="text-2xl font-semibold tabular-nums">{nilai}</p>
        {keterangan && (
          <p className="text-xs text-muted-foreground">{keterangan}</p>
        )}
      </CardContent>
    </Card>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
      {label}
    </span>
  );
}
