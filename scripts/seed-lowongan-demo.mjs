/**
 * Seed 2 lowongan kerja demo berbahasa Indonesia (status: terbit) untuk pengujian CV Matching
 * dan 10 tahap rekrutmen (idempoten berdasarkan slug).
 *
 * Jalankan:
 *   node scripts/seed-lowongan-demo.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SECRET_KEY tidak ditemukan di .env.local"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const LOWONGAN_DEMO = [
  {
    slug: "human-capital-recruitment-specialist-demo",
    judul: "Human Capital & Recruitment Specialist",
    unit: "Human Capital",
    jenis_kontrak: "full_time",
    model_kerja: "wfo",
    tingkat_pengalaman: "mid_senior",
    lokasi: "Banjarmasin, Kalimantan Selatan",
    gaji_min: 6000000,
    gaji_maks: 9000000,
    tampilkan_gaji: true,
    jumlah_posisi: 1,
    status: "terbit",
    tanggal_requisisi_disetujui: "2026-12-15",
    berakhir_pada: "2027-02-28",
    tahapan_aktif: [
      "baru",
      "ditinjau",
      "tes_tertulis",
      "wawancara_1",
      "psikotest",
      "wawancara_manajemen",
      "ditawarkan",
      "diterima",
      "ditolak",
    ],
    deskripsi_json: [
      "Bertanggung jawab mengelola seluruh proses rekrutmen end-to-end di lingkungan Yayasan Hasnur Centre untuk memenuhi kebutuhan talenta lintas unit kerja.",
      "Melakukan sourcing kandidat aktif, screening CV, koordinasi tes tertulis dan psikotes, serta melaksanakan wawancara berbasis kompetensi (BEI) bersama user.",
      "Mengelola proses offering, administrasi kontrak kerja, dan program onboarding karyawan baru.",
      "Memantau, menganalisis, dan melaporkan metrik rekrutmen seperti Time to Hire dan Time to Fill melalui sistem HRMS, Microsoft Excel, dan Google Sheets.",
    ].join("\n\n"),
    persyaratan_json: [
      "- Pendidikan minimal S1 Psikologi atau Manajemen SDM.",
      "- Pengalaman minimal 2 tahun di bidang Human Capital, Talent Acquisition, atau Rekrutmen End-to-End.",
      "- Menguasai teknik sourcing kandidat, screening CV, administrasi psikotes, dan wawancara berbasis kompetensi (BEI).",
      "- Terbiasa menggunakan sistem HRMS / ATS serta mahir Microsoft Excel dan Google Sheets untuk analisis Time to Hire dan Time to Fill.",
      "- Memahami dasar regulasi UU Ketenagakerjaan Indonesia dan administrasi onboarding karyawan.",
      "- Memiliki kemampuan komunikasi interpersonal, koordinasi, dan ketelitian yang tinggi.",
    ].join("\n"),
  },
  {
    slug: "full-stack-web-developer-nextjs-postgresql-demo",
    judul: "Full-Stack Web Developer (Next.js & PostgreSQL)",
    unit: "Digital & Teknologi Informasi",
    jenis_kontrak: "full_time",
    model_kerja: "hybrid",
    tingkat_pengalaman: "mid_senior",
    lokasi: "Banjarmasin, Kalimantan Selatan",
    gaji_min: 8000000,
    gaji_maks: 13000000,
    tampilkan_gaji: true,
    jumlah_posisi: 2,
    status: "terbit",
    tanggal_requisisi_disetujui: "2026-12-18",
    berakhir_pada: "2027-02-28",
    tahapan_aktif: [
      "baru",
      "ditinjau",
      "tes_tertulis",
      "wawancara_1",
      "wawancara_2",
      "ditawarkan",
      "diterima",
      "ditolak",
    ],
    deskripsi_json: [
      "Merancang, membangun, dan memelihara aplikasi web internal serta portal publik berbasis TypeScript, React, dan Next.js App Router.",
      "Mengembangkan REST API, skema database PostgreSQL dan Supabase lengkap dengan keamanan autentikasi serta Row Level Security (RLS).",
      "Menjaga kualitas kode melalui pengujian otomatis (Vitest/Jest), alur kerja Git CI/CD, Docker, dan optimasi performa web.",
    ].join("\n\n"),
    persyaratan_json: [
      "- Pendidikan minimal S1 Teknik Informatika atau Sistem Informasi.",
      "- Pengalaman minimal 2 tahun sebagai Full-Stack Web Developer.",
      "- Mahir TypeScript, JavaScript, React, Next.js App Router, dan Tailwind CSS.",
      "- Berpengalaman merancang database PostgreSQL, Supabase (RLS), dan REST API yang aman.",
      "- Terbiasa dengan Git, Docker, pengujian otomatis (Vitest atau Jest), keamanan autentikasi, dan optimasi performa web.",
    ].join("\n"),
  },
];

async function main() {
  // Cari pembuat default (super_admin atau hcm)
  const { data: adminProfil } = await supabase
    .from("profil")
    .select("id")
    .in("peran", ["super_admin", "hcm"])
    .limit(1)
    .maybeSingle();

  const dibuatOleh = adminProfil?.id ?? null;

  for (const item of LOWONGAN_DEMO) {
    const { data: existing } = await supabase
      .from("lowongan")
      .select("id, slug, judul")
      .eq("slug", item.slug)
      .maybeSingle();

    if (existing) {
      let { error } = await supabase
        .from("lowongan")
        .update({
          judul: item.judul,
          unit: item.unit,
          jenis_kontrak: item.jenis_kontrak,
          model_kerja: item.model_kerja,
          tingkat_pengalaman: item.tingkat_pengalaman,
          lokasi: item.lokasi,
          gaji_min: item.gaji_min,
          gaji_maks: item.gaji_maks,
          tampilkan_gaji: item.tampilkan_gaji,
          jumlah_posisi: item.jumlah_posisi,
          status: item.status,
          tanggal_requisisi_disetujui: item.tanggal_requisisi_disetujui,
          berakhir_pada: item.berakhir_pada,
          deskripsi_json: item.deskripsi_json,
          persyaratan_json: item.persyaratan_json,
          tahapan_aktif: item.tahapan_aktif,
          dihapus_di: null,
        })
        .eq("id", existing.id);

      if (error?.code === "42703") {
        const { error: retryErr } = await supabase
          .from("lowongan")
          .update({
            judul: item.judul,
            unit: item.unit,
            jenis_kontrak: item.jenis_kontrak,
            model_kerja: item.model_kerja,
            tingkat_pengalaman: item.tingkat_pengalaman,
            lokasi: item.lokasi,
            gaji_min: item.gaji_min,
            gaji_maks: item.gaji_maks,
            tampilkan_gaji: item.tampilkan_gaji,
            jumlah_posisi: item.jumlah_posisi,
            status: item.status,
            tanggal_requisisi_disetujui: item.tanggal_requisisi_disetujui,
            berakhir_pada: item.berakhir_pada,
            deskripsi_json: item.deskripsi_json,
            persyaratan_json: item.persyaratan_json,
            dihapus_di: null,
          })
          .eq("id", existing.id);
        error = retryErr;
      }

      if (error) {
        console.error(`Gagal memperbarui ${item.judul}:`, error.message);
      } else {
        console.log(`Diperbarui: [${existing.id}] ${item.judul} (/karir/${item.slug})`);
      }
      continue;
    }

    const payload = { ...item, dibuat_oleh: dibuatOleh };
    let { data: inserted, error } = await supabase
      .from("lowongan")
      .insert(payload)
      .select("id, slug, judul")
      .single();

    if (error?.code === "42703") {
      const { tahapan_aktif: _ignore, ...payloadLama } = payload;
      void _ignore;
      const retry = await supabase
        .from("lowongan")
        .insert(payloadLama)
        .select("id, slug, judul")
        .single();
      inserted = retry.data;
      error = retry.error;
    }

    if (error || !inserted) {
      console.error(`Gagal membuat ${item.judul}:`, error?.message);
    } else {
      console.log(`Dibuat: [${inserted.id}] ${inserted.judul} (/karir/${inserted.slug})`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
