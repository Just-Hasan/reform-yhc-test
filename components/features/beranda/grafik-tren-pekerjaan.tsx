"use client";

/**
 * Grafik tren pekerjaan.
 *
 * Dua kontrol, keduanya hanya mengubah state di browser:
 * - periode    : hari ini, minggu ini, bulan ini, bulan tertentu, 6 bulan
 * - jenis grafik: area, batang, pie
 *
 * Perhitungan tren dijalankan di klien (`lib/periode-tren.ts`) memakai data
 * mentah pekerjaan yang sudah difilter RLS di server.
 */

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  AreaChart as AreaChartIcon,
  BarChart3,
  PieChart as PieChartIcon,
} from "lucide-react";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import {
  hitungTren,
  kunciBulanSekarang,
  LABEL_PERIODE_TREN,
  type BarisTren,
  type PeriodeTren,
} from "@/lib/periode-tren";
import { WARNA_CHART } from "@/lib/warna-chart";
import { PemilihPeriode } from "@/components/features/beranda/pemilih-periode";

const konfigurasi = {
  total: {
    label: "Pekerjaan Baru",
    theme: {
      light: WARNA_CHART.indigo.light,
      dark: WARNA_CHART.indigo.dark,
    },
  },
  selesai: {
    label: "Selesai",
    theme: {
      light: WARNA_CHART.emerald.light,
      dark: WARNA_CHART.emerald.dark,
    },
  },
} satisfies ChartConfig;

const WARNA_PIE = [
  WARNA_CHART.indigo,
  WARNA_CHART.emerald,
  WARNA_CHART.amber,
  WARNA_CHART.sky,
  WARNA_CHART.rose,
  WARNA_CHART.teal,
];

type TipeGrafik = "area" | "batang" | "pie";

const TIPE_GRAFIK: {
  key: TipeGrafik;
  label: string;
  ikon: typeof AreaChartIcon;
}[] = [
  { key: "area", label: "Area", ikon: AreaChartIcon },
  { key: "batang", label: "Batang", ikon: BarChart3 },
  { key: "pie", label: "Pie", ikon: PieChartIcon },
];

export function GrafikTrenPekerjaan({ pekerjaan }: { pekerjaan: BarisTren[] }) {
  const [tipe, setTipe] = useState<TipeGrafik>("area");
  const [periode, setPeriode] = useState<PeriodeTren>("enam_bulan");
  const [bulan, setBulan] = useState(kunciBulanSekarang());

  const data = useMemo(
    () => hitungTren(pekerjaan, periode, bulan),
    [pekerjaan, periode, bulan]
  );

  // Konfigurasi khusus pie: satu warna per titik
  const konfigurasiPie: ChartConfig = useMemo(
    () =>
      Object.fromEntries(
        data.map((item, index) => {
          const warna = WARNA_PIE[index % WARNA_PIE.length];
          return [
            item.key,
            {
              label: item.label,
              theme: { light: warna.light, dark: warna.dark },
            },
          ];
        })
      ),
    [data]
  );

  const judulPeriode =
    periode === "bulan_tertentu" ? `${LABEL_PERIODE_TREN[periode]} ${bulan}` : LABEL_PERIODE_TREN[periode];

  return (
    <div className="space-y-4">
      {/* Kontrol: periode + jenis grafik */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PemilihPeriode
          periode={periode}
          bulan={bulan}
          onPeriodeChange={setPeriode}
          onBulanChange={setBulan}
        />

        <div className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
          {TIPE_GRAFIK.map((item) => {
            const Ikon = item.ikon;
            const aktif = tipe === item.key;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTipe(item.key)}
                aria-pressed={aktif}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                  aktif
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Ikon className="size-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">{judulPeriode}</p>

      {tipe === "area" && (
        <ChartContainer config={konfigurasi} className="h-64 w-full">
          <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
            <defs>
              <linearGradient id="gradien-total" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-total)" stopOpacity={0.5} />
                <stop
                  offset="95%"
                  stopColor="var(--color-total)"
                  stopOpacity={0.05}
                />
              </linearGradient>
              <linearGradient id="gradien-selesai" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-selesai)"
                  stopOpacity={0.5}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-selesai)"
                  stopOpacity={0.05}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              width={28}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
            <Area
              dataKey="total"
              type="monotone"
              fill="url(#gradien-total)"
              stroke="var(--color-total)"
              strokeWidth={2}
            />
            <Area
              dataKey="selesai"
              type="monotone"
              fill="url(#gradien-selesai)"
              stroke="var(--color-selesai)"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      )}

      {tipe === "batang" && (
        <ChartContainer config={konfigurasi} className="h-64 w-full">
          <BarChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              width={28}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="total"
              fill="var(--color-total)"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              dataKey="selesai"
              fill="var(--color-selesai)"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ChartContainer>
      )}

      {tipe === "pie" && (
        <ChartContainer config={konfigurasiPie} className="h-64 w-full">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  nameKey="key"
                  formatter={(nilai, nama) => {
                    const item = data.find((d) => d.key === nama);
                    return [`${nilai} pekerjaan`, item?.label ?? nama];
                  }}
                />
              }
            />
            <Pie
              data={data}
              dataKey="total"
              nameKey="key"
              innerRadius={50}
              outerRadius={90}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((item) => (
                <Cell key={item.key} fill={`var(--color-${item.key})`} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
      )}
    </div>
  );
}
