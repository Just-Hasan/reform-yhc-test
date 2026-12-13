/**
 * Query server-side untuk Modul Penilaian 360° (Admin HR — khusus Super Admin & HCM).
 */

import { cache } from "react";
import { buatAdmin360 } from "./db";
import { ambilProfilSaya } from "@/lib/supabase/queries/pengguna";
import {
  buildHcReportDTO,
  buildNamedRaterReportDTO,
  buildParticipantReportDTO,
  buildSlideSummaryDTO,
  hitungAnalisisButirSiklus,
  type AnalisisButirItem,
  type HcReportDTO,
  type InputPenugasanHitung,
  type InputPesertaHitung,
  type NamedRaterReportDTO,
  type ParticipantReportDTO,
  type SlideSummaryDTO,
} from "./calculator";
import {
  DEFAULT_BOBOT_KELOMPOK,
  DEFAULT_KEBIJAKAN_360,
  type Audit360Row,
  type BobotKelompokMap,
  type Butir360Row,
  type Dimensi360Row,
  type Instrumen360Row,
  type InstrumenLengkap,
  type Kebijakan360,
  type Penilai360Row,
  type PenilaiTetap360Row,
  type Penugasan360Row,
  type Peserta360Row,
  type Siklus360Row,
  type SnapshotInstrumen360,
  type Terbuka360Row,
} from "./types";

export async function pastikanAksesAdmin360() {
  const profil = await ambilProfilSaya();
  if (!profil || (profil.peran !== "super_admin" && profil.peran !== "hcm")) {
    return null;
  }
  return profil;
}

/**
 * Ambil seluruh instrumen beserta dimensi, butir, dan esai.
 */
export const ambilSemuaInstrumenLengkap = cache(
  async (): Promise<{
    instrumen: InstrumenLengkap[];
    penilaiTetap: PenilaiTetap360Row[];
    belumMigrasi: boolean;
  }> => {
    const akses = await pastikanAksesAdmin360();
    if (!akses) {
      return { instrumen: [], penilaiTetap: [], belumMigrasi: false };
    }

    const admin = buatAdmin360();

    const [instRes, dimRes, btrRes, trbRes, tetapRes] = await Promise.all([
      admin
        .from("instrumen_360")
        .select("*")
        .order("created_at", { ascending: false }),
      admin
        .from("instrumen_360_dimensi")
        .select("*")
        .order("urutan", { ascending: true }),
      admin
        .from("instrumen_360_butir")
        .select("*")
        .order("urutan", { ascending: true }),
      admin
        .from("instrumen_360_terbuka")
        .select("*")
        .order("urutan", { ascending: true }),
      admin
        .from("penilai_tetap_360")
        .select("*")
        .order("urutan", { ascending: true }),
    ]);

    if (instRes.error?.code === "42P01" || instRes.error?.code === "PGRST205") {
      return { instrumen: [], penilaiTetap: [], belumMigrasi: true };
    }

    const instrumenRows = (instRes.data ?? []) as Instrumen360Row[];
    const dimensiRows = (dimRes.data ?? []) as Dimensi360Row[];
    const butirRows = (btrRes.data ?? []) as Butir360Row[];
    const terbukaRows = (trbRes.data ?? []) as Terbuka360Row[];
    const penilaiTetap = (tetapRes.data ?? []) as PenilaiTetap360Row[];

    const butirByDim = new Map<string, Butir360Row[]>();
    for (const b of butirRows) {
      const list = butirByDim.get(b.dimensi_id) ?? [];
      list.push(b);
      butirByDim.set(b.dimensi_id, list);
    }

    const dimensiByInst = new Map<
      string,
      Array<Dimensi360Row & { butir: Butir360Row[] }>
    >();
    for (const d of dimensiRows) {
      const list = dimensiByInst.get(d.instrumen_id) ?? [];
      list.push({ ...d, butir: butirByDim.get(d.id) ?? [] });
      dimensiByInst.set(d.instrumen_id, list);
    }

    const terbukaByInst = new Map<string, Terbuka360Row[]>();
    for (const t of terbukaRows) {
      const list = terbukaByInst.get(t.instrumen_id) ?? [];
      list.push(t);
      terbukaByInst.set(t.instrumen_id, list);
    }

    const instrumen: InstrumenLengkap[] = instrumenRows.map((inst) => ({
      ...inst,
      dimensi: dimensiByInst.get(inst.id) ?? [],
      terbuka: terbukaByInst.get(inst.id) ?? [],
    }));

    return { instrumen, penilaiTetap, belumMigrasi: false };
  }
);

export interface RingkasanSiklusItem {
  siklus: Siklus360Row;
  jumlah_peserta: number;
  jumlah_penilai: number;
  penugasan_terkirim: number;
  penugasan_draf: number;
  penugasan_total: number;
  instrumen_nama: string | null;
}

/**
 * Daftar semua siklus 360° beserta progres pengisian.
 */
export const ambilDaftarSiklus360 = cache(
  async (): Promise<{
    daftar: RingkasanSiklusItem[];
    belumMigrasi: boolean;
  }> => {
    const akses = await pastikanAksesAdmin360();
    if (!akses) return { daftar: [], belumMigrasi: false };

    const admin = buatAdmin360();

    const [siklusRes, pesertaRes, penilaiRes, penugasanRes, instRes] =
      await Promise.all([
        admin
          .from("siklus_360")
          .select("*")
          .order("created_at", { ascending: false }),
        admin.from("siklus_360_peserta").select("id, siklus_id"),
        admin.from("siklus_360_penilai").select("id, siklus_id"),
        admin.from("siklus_360_penugasan").select("id, siklus_id, status"),
        admin.from("instrumen_360").select("id, nama"),
      ]);

    if (
      siklusRes.error?.code === "42P01" ||
      siklusRes.error?.code === "PGRST205"
    ) {
      return { daftar: [], belumMigrasi: true };
    }

    const instNamaMap = new Map<string, string>();
    for (const i of (instRes.data ?? []) as Array<{ id: string; nama: string }>) {
      instNamaMap.set(i.id, i.nama);
    }

    const pesertaCount = new Map<string, number>();
    for (const p of (pesertaRes.data ?? []) as Array<{ siklus_id: string }>) {
      pesertaCount.set(p.siklus_id, (pesertaCount.get(p.siklus_id) ?? 0) + 1);
    }

    const penilaiCount = new Map<string, number>();
    for (const p of (penilaiRes.data ?? []) as Array<{ siklus_id: string }>) {
      penilaiCount.set(p.siklus_id, (penilaiCount.get(p.siklus_id) ?? 0) + 1);
    }

    const statPenugasan = new Map<
      string,
      { terkirim: number; draf: number; total: number }
    >();
    for (const p of (penugasanRes.data ?? []) as Array<{
      siklus_id: string;
      status: string;
    }>) {
      const cur = statPenugasan.get(p.siklus_id) ?? {
        terkirim: 0,
        draf: 0,
        total: 0,
      };
      cur.total += 1;
      if (p.status === "terkirim") cur.terkirim += 1;
      else if (p.status === "draf") cur.draf += 1;
      statPenugasan.set(p.siklus_id, cur);
    }

    const daftar: RingkasanSiklusItem[] = (
      (siklusRes.data ?? []) as Siklus360Row[]
    ).map((siklus) => {
      const st = statPenugasan.get(siklus.id) ?? {
        terkirim: 0,
        draf: 0,
        total: 0,
      };
      return {
        siklus,
        jumlah_peserta: pesertaCount.get(siklus.id) ?? 0,
        jumlah_penilai: penilaiCount.get(siklus.id) ?? 0,
        penugasan_terkirim: st.terkirim,
        penugasan_draf: st.draf,
        penugasan_total: st.total,
        instrumen_nama:
          siklus.snapshot_instrumen_json?.nama ??
          (siklus.instrumen_id ? instNamaMap.get(siklus.instrumen_id) ?? null : null),
      };
    });

    return { daftar, belumMigrasi: false };
  }
);

/**
 * Ambil katalog staf terdaftar (`profil` + email `auth.users`) dan `unit_kerja`
 * untuk pemilih cepat di Wizard Siklus 360°.
 */
export const ambilKatalogStafDanUnit = cache(async () => {
  const akses = await pastikanAksesAdmin360();
  if (!akses) {
    return { staf: [], unitKerja: [], penilaiTetap: [], instrumen: [] };
  }

  const admin = buatAdmin360();

  const [profilRes, authRes, unitRes, tetapRes, instRes] = await Promise.all([
    admin
      .from("profil")
      .select("id, nama, peran")
      .order("nama", { ascending: true }),
    admin.auth.admin.listUsers({ perPage: 300 }),
    admin
      .from("unit_kerja")
      .select("id, nama, kelompok")
      .eq("aktif", true)
      .order("urutan", { ascending: true }),
    admin
      .from("penilai_tetap_360")
      .select("*")
      .eq("aktif", true)
      .order("urutan", { ascending: true }),
    admin
      .from("instrumen_360")
      .select("id, nama, deskripsi, skala_min, skala_max, aktif")
      .eq("aktif", true)
      .order("created_at", { ascending: false }),
  ]);

  const emailMap = new Map<string, string>();
  for (const u of authRes.data?.users ?? []) {
    if (u.id && u.email) emailMap.set(u.id, u.email.toLowerCase());
  }

  const staf = (
    (profilRes.data ?? []) as Array<{ id: string; nama: string; peran: string }>
  ).map((p) => ({
    id: p.id,
    nama: p.nama,
    email: emailMap.get(p.id) ?? null,
    peran: p.peran,
  }));

  const unitKerja = (unitRes.data ?? []) as Array<{
    id: number;
    nama: string;
    kelompok: string;
  }>;

  const penilaiTetap = (tetapRes.data ?? []) as PenilaiTetap360Row[];
  const instrumen = (instRes.data ?? []) as Array<{
    id: string;
    nama: string;
    deskripsi: string | null;
    skala_min: number;
    skala_max: number;
    aktif: boolean;
  }>;

  return { staf, unitKerja, penilaiTetap, instrumen };
});

export interface DetailSiklusLengkap {
  siklus: Siklus360Row;
  peserta: Peserta360Row[];
  penilai: Penilai360Row[];
  penugasan: Penugasan360Row[];
  audit: Audit360Row[];
  rekapPeserta: Array<{
    peserta: Peserta360Row;
    hc: HcReportDTO | null;
  }>;
  analisisButir: AnalisisButirItem[];
}

/**
 * Ambil detail lengkap 1 siklus beserta peserta, penilai, penugasan, audit,
 * rekap per peserta, dan analisis butir.
 */
export const ambilDetailSiklus360 = cache(
  async (siklusId: string): Promise<DetailSiklusLengkap | null> => {
    const akses = await pastikanAksesAdmin360();
    if (!akses) return null;

    const admin = buatAdmin360();

    const { data: siklus } = await admin
      .from("siklus_360")
      .select("*")
      .eq("id", siklusId)
      .maybeSingle();

    if (!siklus) return null;

    const [pesertaRes, penilaiRes, penugasanRes, auditRes, profilRes] =
      await Promise.all([
        admin
          .from("siklus_360_peserta")
          .select("*")
          .eq("siklus_id", siklusId)
          .order("nama", { ascending: true }),
        admin
          .from("siklus_360_penilai")
          .select("*")
          .eq("siklus_id", siklusId)
          .order("nama", { ascending: true }),
        admin
          .from("siklus_360_penugasan")
          .select("*")
          .eq("siklus_id", siklusId),
        admin
          .from("audit_360")
          .select("*")
          .eq("siklus_id", siklusId)
          .order("created_at", { ascending: false })
          .limit(100),
        admin.from("profil").select("id, nama"),
      ]);

    const profilNamaMap = new Map<string, string>();
    for (const pr of (profilRes.data ?? []) as Array<{ id: string; nama: string }>) {
      profilNamaMap.set(pr.id, pr.nama);
    }

    const peserta = (pesertaRes.data ?? []) as Peserta360Row[];
    const penilai = (penilaiRes.data ?? []) as Penilai360Row[];
    const penugasan = (penugasanRes.data ?? []) as Penugasan360Row[];
    const audit = ((auditRes.data ?? []) as Audit360Row[]).map((a) => ({
      ...a,
      aktor_nama: a.aktor_id ? profilNamaMap.get(a.aktor_id) ?? null : null,
    }));

    const penilaiMap = new Map(penilai.map((r) => [r.id, r]));
    const penugasanHitung: InputPenugasanHitung[] = penugasan.map((p) => {
      const r = penilaiMap.get(p.penilai_id);
      return {
        ...p,
        penilai_nama: r?.nama,
        penilai_email: r?.email,
      };
    });

    const snapshot = siklus.snapshot_instrumen_json as SnapshotInstrumen360 | null;
    const bobot = (siklus.bobot_kelompok_json ??
      DEFAULT_BOBOT_KELOMPOK) as BobotKelompokMap;
    const kebijakan = (siklus.kebijakan_json ??
      DEFAULT_KEBIJAKAN_360) as Kebijakan360;

    const rekapPeserta = peserta.map((ps) => {
      if (!snapshot) return { peserta: ps, hc: null };
      const hc = buildHcReportDTO({
        peserta: ps,
        snapshot,
        bobot,
        kebijakan,
        penugasan: penugasanHitung.filter((x) => x.peserta_id === ps.id),
      });
      return { peserta: ps, hc };
    });

    const analisisButir = snapshot
      ? hitungAnalisisButirSiklus(snapshot, penugasanHitung)
      : [];

    return {
      siklus: siklus as Siklus360Row,
      peserta,
      penilai,
      penugasan,
      audit,
      rekapPeserta,
      analisisButir,
    };
  }
);

/**
 * Ambil data laporan 1 peserta dalam siklus (HC, Peserta, dan Rinci Penilai).
 */
export async function ambilDataLaporanPeserta360(
  siklusId: string,
  pesertaId: string
): Promise<{
  siklus: Siklus360Row;
  peserta: Peserta360Row;
  snapshot: SnapshotInstrumen360;
  bobot: BobotKelompokMap;
  kebijakan: Kebijakan360;
  hc: HcReportDTO;
  versiPeserta: ParticipantReportDTO;
  rinciPenilai: NamedRaterReportDTO;
} | null> {
  const detail = await ambilDetailSiklus360(siklusId);
  if (!detail || !detail.siklus.snapshot_instrumen_json) return null;

  const peserta = detail.peserta.find((p) => p.id === pesertaId);
  if (!peserta) return null;

  const snapshot = detail.siklus.snapshot_instrumen_json;
  const bobot = (detail.siklus.bobot_kelompok_json ??
    DEFAULT_BOBOT_KELOMPOK) as BobotKelompokMap;
  const kebijakan = (detail.siklus.kebijakan_json ??
    DEFAULT_KEBIJAKAN_360) as Kebijakan360;

  const penilaiMap = new Map(detail.penilai.map((r) => [r.id, r]));
  const penugasanPeserta: InputPenugasanHitung[] = detail.penugasan
    .filter((p) => p.peserta_id === peserta.id)
    .map((p) => {
      const r = penilaiMap.get(p.penilai_id);
      return {
        ...p,
        penilai_nama: r?.nama,
        penilai_email: r?.email,
      };
    });

  const inputPeserta: InputPesertaHitung = {
    id: peserta.id,
    nama: peserta.nama,
    email: peserta.email,
    jabatan: peserta.jabatan,
    unit_nama: peserta.unit_nama,
  };

  return {
    siklus: detail.siklus,
    peserta,
    snapshot,
    bobot,
    kebijakan,
    hc: buildHcReportDTO({
      peserta: inputPeserta,
      snapshot,
      bobot,
      kebijakan,
      penugasan: penugasanPeserta,
    }),
    versiPeserta: buildParticipantReportDTO({
      peserta: inputPeserta,
      snapshot,
      bobot,
      kebijakan,
      penugasan: penugasanPeserta,
    }),
    rinciPenilai: buildNamedRaterReportDTO({
      peserta: inputPeserta,
      snapshot,
      bobot,
      penugasan: penugasanPeserta,
    }),
  };
}

/**
 * Ambil data Slide Ringkasan 360° (3 halaman 16:9).
 */
export async function ambilDataSlideSiklus360(siklusId: string): Promise<{
  siklus: Siklus360Row;
  snapshot: SnapshotInstrumen360;
  slide: SlideSummaryDTO;
} | null> {
  const detail = await ambilDetailSiklus360(siklusId);
  if (!detail || !detail.siklus.snapshot_instrumen_json) return null;

  const snapshot = detail.siklus.snapshot_instrumen_json;
  const bobot = (detail.siklus.bobot_kelompok_json ??
    DEFAULT_BOBOT_KELOMPOK) as BobotKelompokMap;
  const kebijakan = (detail.siklus.kebijakan_json ??
    DEFAULT_KEBIJAKAN_360) as Kebijakan360;

  const penilaiMap = new Map(detail.penilai.map((r) => [r.id, r]));
  const semuaPenugasan: InputPenugasanHitung[] = detail.penugasan.map((p) => {
    const r = penilaiMap.get(p.penilai_id);
    return {
      ...p,
      penilai_nama: r?.nama,
      penilai_email: r?.email,
    };
  });

  const slide = buildSlideSummaryDTO({
    pesertaList: detail.peserta,
    snapshot,
    bobot,
    kebijakan,
    semuaPenugasan,
  });

  return { siklus: detail.siklus, snapshot, slide };
}

/**
 * Pastikan setiap pembukaan URL Laporan Rinci per Penilai tercatat di audit_360
 * (dedup 60 detik bila baru dicatat lewat modal konfirmasi).
 */
export async function pastikanAuditAksesRinci360(args: {
  siklusId: string;
  aktorId: string;
  pesertaId: string;
  pesertaNama: string;
}): Promise<void> {
  const admin = buatAdmin360();
  const satuMenitLalu = new Date(Date.now() - 60_000).toISOString();
  const { data: recentAudit } = await admin
    .from("audit_360")
    .select("id")
    .eq("siklus_id", args.siklusId)
    .eq("aktor_id", args.aktorId)
    .eq("aksi", "cetak_rinci_penilai")
    .gte("created_at", satuMenitLalu)
    .limit(1);

  if (!recentAudit || recentAudit.length === 0) {
    await admin.from("audit_360").insert({
      siklus_id: args.siklusId,
      aktor_id: args.aktorId,
      aksi: "cetak_rinci_penilai",
      alasan: "Akses langsung halaman cetak rinci penilai",
      metadata_json: {
        peserta_id: args.pesertaId,
        peserta_nama: args.pesertaNama,
      },
    });
  }
}
