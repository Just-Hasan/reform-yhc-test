/**
 * Master Tahapan Rekrutmen (Parent-Child HRMS <-> Portal Publik),
 * Sub-Status Tes Tertulis Online, dan Generator Pesan Penolakan Kontekstual.
 */

export const STATUS_REKRUTMEN = [
  "baru",
  "ditinjau",
  "tes_tertulis",
  "wawancara_1",
  "wawancara_2",
  "psikotest",
  "wawancara_manajemen",
  "ditawarkan",
  "diterima",
  "ditolak",
] as const;

export type StatusRekrutmen = (typeof STATUS_REKRUTMEN)[number];

export const PARENT_KATEGORI_PUBLIK = [
  {
    kode: "lamaran_terkirim",
    label: "Lamaran Terkirim",
    sublabel: "Applied",
    urutan: 1,
    deskripsi: "Lamaran Anda telah tercatat dalam sistem rekrutmen kami.",
  },
  {
    kode: "seleksi_berkas",
    label: "Seleksi Berkas",
    sublabel: "Screening",
    urutan: 2,
    deskripsi: "Tim Human Capital sedang meninjau kelengkapan dan kesesuaian berkas Anda.",
  },
  {
    kode: "tes_dan_wawancara",
    label: "Tes & Wawancara",
    sublabel: "Assessment",
    urutan: 3,
    deskripsi: "Anda sedang berada dalam tahap asesmen dan wawancara.",
  },
  {
    kode: "penawaran_kerja",
    label: "Penawaran Kerja",
    sublabel: "Offering",
    urutan: 4,
    deskripsi: "Selamat! Anda memasuki tahap penawaran kerja (Offering).",
  },
  {
    kode: "selesai",
    label: "Selesai",
    sublabel: "Final Result",
    urutan: 5,
    deskripsi: "Proses rekrutmen telah selesai.",
  },
] as const;

export type KodeParentPublik = (typeof PARENT_KATEGORI_PUBLIK)[number]["kode"];

export interface DefinisiTahapRekrutmen {
  kode: StatusRekrutmen;
  namaInternal: string;
  namaSingkat: string;
  parentKode: KodeParentPublik;
  parentLabel: string;
  urutan: number;
  opsionalPerLowongan: boolean;
  kelasBadge: string;
  emailDefaultAktif: boolean;
}

export const DEFINISI_TAHAP_REKRUTMEN: Record<
  StatusRekrutmen,
  DefinisiTahapRekrutmen
> = {
  baru: {
    kode: "baru",
    namaInternal: "Apply",
    namaSingkat: "Apply",
    parentKode: "lamaran_terkirim",
    parentLabel: "Lamaran Terkirim",
    urutan: 1,
    opsionalPerLowongan: false,
    kelasBadge: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    emailDefaultAktif: false,
  },
  ditinjau: {
    kode: "ditinjau",
    namaInternal: "Ditinjau",
    namaSingkat: "Ditinjau",
    parentKode: "seleksi_berkas",
    parentLabel: "Seleksi Berkas",
    urutan: 2,
    opsionalPerLowongan: false,
    kelasBadge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    emailDefaultAktif: false,
  },
  tes_tertulis: {
    kode: "tes_tertulis",
    namaInternal: "Tes Tertulis",
    namaSingkat: "Tes Tertulis",
    parentKode: "tes_dan_wawancara",
    parentLabel: "Tes & Wawancara",
    urutan: 3,
    opsionalPerLowongan: true,
    kelasBadge: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
    emailDefaultAktif: true,
  },
  wawancara_1: {
    kode: "wawancara_1",
    namaInternal: "Wawancara Tahap 1",
    namaSingkat: "Wawancara 1",
    parentKode: "tes_dan_wawancara",
    parentLabel: "Tes & Wawancara",
    urutan: 4,
    opsionalPerLowongan: false,
    kelasBadge: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    emailDefaultAktif: true,
  },
  wawancara_2: {
    kode: "wawancara_2",
    namaInternal: "Wawancara Tahap 2",
    namaSingkat: "Wawancara 2",
    parentKode: "tes_dan_wawancara",
    parentLabel: "Tes & Wawancara",
    urutan: 5,
    opsionalPerLowongan: true,
    kelasBadge: "bg-purple-500/12 text-purple-700 dark:text-purple-300",
    emailDefaultAktif: true,
  },
  psikotest: {
    kode: "psikotest",
    namaInternal: "Psikotest",
    namaSingkat: "Psikotest",
    parentKode: "tes_dan_wawancara",
    parentLabel: "Tes & Wawancara",
    urutan: 6,
    opsionalPerLowongan: true,
    kelasBadge: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300",
    emailDefaultAktif: true,
  },
  wawancara_manajemen: {
    kode: "wawancara_manajemen",
    namaInternal: "Wawancara Manajemen",
    namaSingkat: "Wawancara Mgmt",
    parentKode: "tes_dan_wawancara",
    parentLabel: "Tes & Wawancara",
    urutan: 7,
    opsionalPerLowongan: true,
    kelasBadge: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    emailDefaultAktif: true,
  },
  ditawarkan: {
    kode: "ditawarkan",
    namaInternal: "Offering",
    namaSingkat: "Offering",
    parentKode: "penawaran_kerja",
    parentLabel: "Penawaran Kerja",
    urutan: 8,
    opsionalPerLowongan: false,
    kelasBadge: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
    emailDefaultAktif: true,
  },
  diterima: {
    kode: "diterima",
    namaInternal: "Diterima",
    namaSingkat: "Diterima",
    parentKode: "selesai",
    parentLabel: "Selesai",
    urutan: 9,
    opsionalPerLowongan: false,
    kelasBadge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    emailDefaultAktif: true,
  },
  ditolak: {
    kode: "ditolak",
    namaInternal: "Ditolak",
    namaSingkat: "Ditolak",
    parentKode: "selesai",
    parentLabel: "Selesai",
    urutan: 10,
    opsionalPerLowongan: false,
    kelasBadge: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    emailDefaultAktif: true,
  },
};

export const MODE_TES_TERTULIS = ["online", "offline"] as const;
export type ModeTesTertulis = (typeof MODE_TES_TERTULIS)[number];

export const SUB_STATUS_TES = [
  "menunggu_upload",
  "sedang_direview",
  "lolos_wawancara",
] as const;
export type SubStatusTes = (typeof SUB_STATUS_TES)[number];

export const LABEL_SUB_STATUS_TES: Record<SubStatusTes, string> = {
  menunggu_upload: "Menunggu upload hasil tes",
  sedang_direview: "Tes sedang direview",
  lolos_wawancara: "Lolos ke tahap wawancara",
};

export const TAHAPAN_WAJIB_LOWONGAN: StatusRekrutmen[] = [
  "baru",
  "ditinjau",
  "wawancara_1",
  "ditawarkan",
  "diterima",
  "ditolak",
];

export const TAHAPAN_OPSIONAL_LOWONGAN: StatusRekrutmen[] = [
  "tes_tertulis",
  "wawancara_2",
  "psikotest",
  "wawancara_manajemen",
];

/**
 * Normalisasi status lama (mis. `'wawancara'` -> `'wawancara_1'`) ke enum 10 status resmi.
 */
export function normalisasiStatusRekrutmen(status: string): StatusRekrutmen {
  if (status === "wawancara") return "wawancara_1";
  if ((STATUS_REKRUTMEN as readonly string[]).includes(status)) {
    return status as StatusRekrutmen;
  }
  return "baru";
}

export function ambilDefinisiTahap(status: string): DefinisiTahapRekrutmen {
  return DEFINISI_TAHAP_REKRUTMEN[normalisasiStatusRekrutmen(status)];
}

/**
 * Petakan status internal HRMS (10 status) ke 5 kategori induk sisi publik (Candidate Portal).
 */
export function petakanStatusKePublik(status: string): {
  parentKode: KodeParentPublik;
  parentLabel: string;
  indeksLangkah: number; // 0..4
  badgeLabel: string;
  keterangan: string;
  finalState: "aktif" | "diterima" | "ditolak";
} {
  const norm = normalisasiStatusRekrutmen(status);
  const def = DEFINISI_TAHAP_REKRUTMEN[norm];
  const parent =
    PARENT_KATEGORI_PUBLIK.find((p) => p.kode === def.parentKode) ??
    PARENT_KATEGORI_PUBLIK[0];
  const indeksLangkah = parent.urutan - 1;

  if (norm === "diterima") {
    return {
      parentKode: "selesai",
      parentLabel: "Selesai",
      indeksLangkah: 4,
      badgeLabel: "Diterima",
      keterangan:
        "Selamat! Anda dinyatakan diterima. Tim Human Capital akan segera menghubungi Anda untuk tahap onboarding.",
      finalState: "diterima",
    };
  }

  if (norm === "ditolak") {
    return {
      parentKode: "selesai",
      parentLabel: "Selesai",
      indeksLangkah: 4,
      badgeLabel: "Belum Lolos",
      keterangan: "Proses lamaran Anda untuk posisi ini belum dapat dilanjutkan.",
      finalState: "ditolak",
    };
  }

  if (def.parentKode === "tes_dan_wawancara") {
    return {
      parentKode: "tes_dan_wawancara",
      parentLabel: "Tes & Wawancara",
      indeksLangkah: 2,
      badgeLabel: "Tes & Wawancara",
      keterangan:
        norm === "tes_tertulis"
          ? "Anda sedang berada pada tahap asesmen tertulis."
          : "Sedang dalam tahap asesmen dan wawancara bersama tim kami.",
      finalState: "aktif",
    };
  }

  return {
    parentKode: parent.kode,
    parentLabel: parent.label,
    indeksLangkah,
    badgeLabel: parent.label,
    keterangan: parent.deskripsi,
    finalState: "aktif",
  };
}

/**
 * Hasilkan ucapan penolakan yang otomatis menyesuaikan tahap terakhir kandidat sebelum ditolak.
 */
export function buatPesanPenolakanOtomatis(
  statusSebelumnya: string | null | undefined,
  judulLowongan: string
): string {
  const tahap = statusSebelumnya
    ? normalisasiStatusRekrutmen(statusSebelumnya)
    : "ditinjau";

  switch (tahap) {
    case "tes_tertulis":
      return `Terima kasih atas partisipasi dan usaha terbaik Anda dalam mengikuti tahap Tes Tertulis untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Setelah melakukan evaluasi menyeluruh terhadap hasil tes, untuk saat ini kami belum dapat melanjutkan proses Anda ke tahap wawancara. Kami sangat menghargai waktu Anda dan mendoakan kesuksesan di kesempatan berikutnya.`;
    case "wawancara_1":
      return `Terima kasih telah meluangkan waktu untuk hadir dan berbagi pengalaman pada sesi Wawancara Tahap 1 untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Setelah pertimbangan yang cermat, saat ini kami memilih kandidat lain yang kebutuhannya lebih sesuai dengan posisi tersebut. Kami menyimpan profil Anda dengan baik untuk peluang lain di masa mendatang.`;
    case "wawancara_2":
      return `Terima kasih atas antusiasme dan diskusi mendalam Anda pada Wawancara Tahap 2 untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Keputusan ini tidak mudah bagi tim kami, namun untuk saat ini kami belum dapat melanjutkan proses lamaran Anda ke tahap berikutnya. Semoga sukses terus menyertai langkah karier Anda.`;
    case "psikotest":
      return `Terima kasih telah meluangkan waktu untuk mengikuti rangkaian Psikotest pada proses seleksi posisi ${judulLowongan} di Yayasan Hasnur Centre. Berdasarkan hasil evaluasi kesesuaian profil posisi saat ini, kami belum dapat melanjutkan lamaran Anda ke tahap selanjutnya. Kami sangat menghargai komitmen Anda selama proses seleksi berlangsung.`;
    case "wawancara_manajemen":
      return `Terima kasih banyak atas dedikasi, waktu, dan pemikiran yang telah Anda sampaikan hingga tahap Wawancara Manajemen untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Setelah pertimbangan mendalam dari jajaran manajemen, saat ini kami memutuskan untuk melanjutkan dengan kandidat lain. Kami sangat mengapresiasi kualitas Anda dan berharap dapat bertemu kembali pada kesempatan lain.`;
    case "ditawarkan":
      return `Terima kasih atas komunikasi yang sangat baik hingga tahap Penawaran Kerja (Offering) untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Sehubungan dengan belum tercapainya kesepakatan pada tahap ini, proses lamaran kami nyatakan selesai. Kami menghargai profesionalisme Anda dan mendoakan yang terbaik untuk perjalanan karier Anda.`;
    case "baru":
    case "ditinjau":
    default:
      return `Terima kasih telah melamar posisi ${judulLowongan} di Yayasan Hasnur Centre. Setelah meninjau berkas dan kualifikasi yang Anda kirimkan, untuk saat ini kualifikasi Anda belum sepenuhnya sesuai dengan kebutuhan spesifik posisi tersebut sehingga kami belum dapat melanjutkan ke tahap berikutnya. Anda dipersilakan untuk melamar kembali pada lowongan lain yang sesuai di portal karier kami.`;
  }
}

/**
 * Pesan email otomatis per status aktif (non-ditolak).
 */
export function buatPesanStatusAktif(
  statusBaru: string,
  judulLowongan: string,
  opsi?: {
    modeTes?: ModeTesTertulis | null;
    subStatusTes?: SubStatusTes | null;
  }
): string {
  const norm = normalisasiStatusRekrutmen(statusBaru);
  switch (norm) {
    case "ditinjau":
      return `Lamaran Anda untuk posisi ${judulLowongan} saat ini sedang dalam tahap Seleksi Berkas oleh tim Human Capital kami.`;
    case "tes_tertulis":
      if (opsi?.subStatusTes === "lolos_wawancara") {
        return `Selamat! Hasil Tes Tertulis Anda untuk posisi ${judulLowongan} dinyatakan lolos ke tahap wawancara. Tim kami akan segera menghubungi Anda untuk penjadwalan.`;
      }
      if (opsi?.subStatusTes === "sedang_direview") {
        return `Terima kasih, berkas hasil Tes Tertulis Anda untuk posisi ${judulLowongan} telah kami terima dan saat ini sedang direview oleh tim evaluator.`;
      }
      if (opsi?.modeTes === "online") {
        return `Selamat! Anda melaju ke tahap Tes Tertulis (Online) untuk posisi ${judulLowongan}. Silakan buka halaman pelacakan lamaran Anda untuk melihat instruksi dan mengunggah hasil tes tertulis.`;
      }
      return `Selamat! Anda melaju ke tahap Tes Tertulis untuk posisi ${judulLowongan}. Tim Human Capital akan segera menghubungi Anda terkait jadwal pelaksanaan.`;
    case "wawancara_1":
      return `Selamat! Anda melaju ke tahap Tes & Wawancara (Wawancara Tahap 1) untuk posisi ${judulLowongan}. Tim Human Capital kami akan segera menghubungi Anda untuk penjadwalan.`;
    case "wawancara_2":
      return `Selamat! Anda melaju ke tahap Wawancara Lanjutan untuk posisi ${judulLowongan}. Tim kami akan segera menginformasikan jadwal sesi wawancara berikutnya.`;
    case "psikotest":
      return `Selamat! Anda melaju ke tahap Psikotest untuk posisi ${judulLowongan}. Tim Human Capital akan segera mengirimkan informasi teknis dan jadwal pelaksanaan.`;
    case "wawancara_manajemen":
      return `Selamat! Anda melaju ke tahap Wawancara dengan Manajemen untuk posisi ${judulLowongan}. Tim kami akan segera menghubungi Anda untuk koordinasi jadwal.`;
    case "ditawarkan":
      return `Selamat! Anda masuk ke tahap Penawaran Kerja (Offering) untuk posisi ${judulLowongan}. Tim Human Capital akan segera menghubungi Anda dengan rincian penawaran.`;
    case "diterima":
      return `Selamat! Anda dinyatakan Diterima untuk posisi ${judulLowongan} di Yayasan Hasnur Centre. Tim Human Capital akan segera menghubungi Anda untuk proses onboarding.`;
    case "baru":
    default:
      return `Lamaran Anda untuk posisi ${judulLowongan} telah tercatat dalam sistem kami.`;
  }
}

export interface DokumenTambahanItem {
  nama: string;
  path: string;
  mime: string;
  ukuran: number;
}
