/**
 * Palet warna grafik dashboard.
 *
 * Setiap warna punya varian terang (light) dan gelap (dark) agar tetap
 * terbaca pada mode terang maupun mode gelap.
 */

export type VarianWarna = {
  light: string;
  dark: string;
};

export const WARNA_CHART = {
  indigo: { light: "#6366f1", dark: "#818cf8" },
  amber: { light: "#f59e0b", dark: "#fbbf24" },
  emerald: { light: "#10b981", dark: "#34d399" },
  rose: { light: "#f43f5e", dark: "#fb7185" },
  sky: { light: "#0ea5e9", dark: "#38bdf8" },
  teal: { light: "#14b8a6", dark: "#2dd4bf" },
} satisfies Record<string, VarianWarna>;
