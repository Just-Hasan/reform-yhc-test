/**
 * Kamus label dan warna untuk status, hasil, dan jenis pekerjaan.
 */

export const LABEL_STATUS_PERSETUJUAN: Record<string, string> = {
  ditulis: "Draf",
  menunggu_persetujuan: "Menunggu Persetujuan",
  disetujui: "Disetujui",
  dikembalikan: "Dikembalikan",
};

export const LABEL_HASIL_PEKERJAAN: Record<string, string> = {
  belum_mulai: "Belum Mulai",
  selesai: "Selesai",
  tertunda: "Tertunda",
  dibatalkan: "Dibatalkan",
};

export const LABEL_JENIS_PEKERJAAN: Record<string, string> = {
  harian: "Harian",
  proyek: "Proyek",
  kolaborasi: "Kolaborasi",
};

export const LABEL_STATUS_LAMARAN: Record<string, string> = {
  baru: "Apply",
  ditinjau: "Ditinjau",
  tes_tertulis: "Tes Tertulis",
  wawancara: "Wawancara Tahap 1",
  wawancara_1: "Wawancara Tahap 1",
  wawancara_2: "Wawancara Tahap 2",
  psikotest: "Psikotest",
  wawancara_manajemen: "Wawancara Manajemen",
  ditawarkan: "Offering",
  diterima: "Diterima",
  ditolak: "Ditolak",
};

/**
 * Kelas badge untuk status persetujuan pekerjaan.
 */
export const KELAS_STATUS_PERSETUJUAN: Record<string, string> = {
  ditulis: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  menunggu_persetujuan: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  disetujui: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  dikembalikan: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

/**
 * Kelas badge untuk status pelamar.
 */
export const KELAS_STATUS_LAMARAN: Record<string, string> = {
  baru: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  ditinjau: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  tes_tertulis: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  wawancara: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  wawancara_1: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  wawancara_2: "bg-purple-500/12 text-purple-700 dark:text-purple-300",
  psikotest: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300",
  wawancara_manajemen: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
  ditawarkan: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
  diterima: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  ditolak: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
};

export const PRIORITAS_KANDIDAT = ["tinggi", "normal", "rendah"] as const;
export type PrioritasKandidat = (typeof PRIORITAS_KANDIDAT)[number];

export const LABEL_PRIORITAS_KANDIDAT: Record<PrioritasKandidat, string> = {
  tinggi: "Prioritas Tinggi",
  normal: "Normal",
  rendah: "Rendah",
};

export const KELAS_PRIORITAS_KANDIDAT: Record<PrioritasKandidat, string> = {
  tinggi: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  normal: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  rendah: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
};
