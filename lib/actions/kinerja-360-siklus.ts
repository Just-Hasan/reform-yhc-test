"use server";

/**
 * Server Actions Operasional Siklus Penilaian 360° (Admin HR — Super Admin & HCM).
 * Mencakup pembuatan siklus (Wizard 4 langkah), peserta, penilai, matriks penugasan atomik,
 * deploy snapshot atomik, buka kunci + audit, kirim undangan & pengingat Brevo, serta sakelar hasil.
 */

import { revalidatePath } from "next/cache";
import { buatAdmin360 } from "@/lib/360/db";
import {
  buatTokenPublik360,
  tanggalHariIniWita360,
} from "@/lib/360/auth-publik";
import {
  kirimEmailPengingat360,
  kirimEmailUndangan360,
} from "@/lib/360/email";
import { pastikanAksesAdmin360 } from "@/lib/360/queries";
import {
  schemaBobotKelompok,
  schemaKebijakan360,
  schemaSiklusInfo,
  type BobotKelompokMap,
  type Kebijakan360,
  type KelompokPenilai,
} from "@/lib/360/types";
import type { HasilAksi360 } from "./kinerja-360-instrumen";

function revalidateSiklus(siklusId?: string) {
  revalidatePath("/kinerja/360/siklus");
  if (siklusId) {
    revalidatePath(`/kinerja/360/siklus/${siklusId}`);
  }
}

export interface InputBuatSiklusLengkap {
  info: {
    nama: string;
    instrumen_id: string;
    periode_mulai: string;
    periode_akhir: string;
    tautan_mulai: string;
    tautan_akhir: string;
  };
  bobot: BobotKelompokMap;
  kebijakan: Kebijakan360;
  peserta: Array<{
    tempId: string;
    profil_id?: string | null;
    nama: string;
    email?: string | null;
    jabatan?: string | null;
    unit_id?: number | null;
    unit_nama?: string | null;
  }>;
  penilai: Array<{
    tempId: string;
    email: string;
    nama: string;
    profil_id?: string | null;
    unit_nama?: string | null;
  }>;
  penugasan: Array<{
    pesertaTempId: string;
    penilaiTempId: string;
    kelompok: KelompokPenilai;
  }>;
  langsungDeploy: boolean;
}

/**
 * Buat siklus baru beserta peserta, penilai, penugasan matriks, dan opsional langsung Deploy (Snapshot).
 */
export async function buatSiklus360Lengkap(
  input: InputBuatSiklusLengkap
): Promise<HasilAksi360<{ id: string; token_publik: string }>> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const validInfo = schemaSiklusInfo.safeParse(input.info);
  if (!validInfo.success) {
    return {
      berhasil: false,
      galat: validInfo.error.issues[0]?.message ?? "Informasi siklus tidak valid.",
    };
  }

  const validBobot = schemaBobotKelompok.safeParse(input.bobot);
  if (!validBobot.success) {
    return {
      berhasil: false,
      galat: validBobot.error.issues[0]?.message ?? "Konfigurasi bobot tidak valid.",
    };
  }

  const validKebijakan = schemaKebijakan360.safeParse(input.kebijakan);
  if (!validKebijakan.success) {
    return {
      berhasil: false,
      galat:
        validKebijakan.error.issues[0]?.message ?? "Konfigurasi kebijakan tidak valid.",
    };
  }

  if (input.peserta.length === 0) {
    return { berhasil: false, galat: "Tambahkan minimal 1 peserta yang dinilai." };
  }

  if (input.langsungDeploy && input.penugasan.length === 0) {
    return {
      berhasil: false,
      galat: "Tambahkan minimal 1 penugasan penilai sebelum melakukan Deploy.",
    };
  }

  const admin = buatAdmin360();
  const tokenPublik = buatTokenPublik360();

  // 1. Buat baris siklus_360
  const { data: siklusBaru, error: errSiklus } = await admin
    .from("siklus_360")
    .insert({
      nama: validInfo.data.nama,
      instrumen_id: validInfo.data.instrumen_id,
      periode_mulai: validInfo.data.periode_mulai,
      periode_akhir: validInfo.data.periode_akhir,
      tautan_mulai: validInfo.data.tautan_mulai,
      tautan_akhir: validInfo.data.tautan_akhir,
      token_publik: tokenPublik,
      status: "rancangan",
      hasil_dibuka: false,
      bobot_kelompok_json: validBobot.data,
      kebijakan_json: validKebijakan.data,
      created_by: saya.id,
    })
    .select("id, token_publik")
    .single();

  if (errSiklus || !siklusBaru) {
    return {
      berhasil: false,
      galat: `Gagal membuat siklus: ${errSiklus?.message ?? "kesalahan server"}`,
    };
  }

  const siklusId: string = siklusBaru.id;

  try {
    // 2. Insert peserta & petakan tempId -> UUID
    const petaPeserta = new Map<string, string>();
    for (const p of input.peserta) {
      const emailBersih = p.email?.trim().toLowerCase() || null;
      const { data: row, error: errP } = await admin
        .from("siklus_360_peserta")
        .insert({
          siklus_id: siklusId,
          profil_id: p.profil_id ?? null,
          nama: p.nama.trim(),
          email: emailBersih,
          jabatan: p.jabatan?.trim() || null,
          unit_id: p.unit_id ?? null,
          unit_nama: p.unit_nama?.trim() || null,
        })
        .select("id")
        .single();
      if (errP || !row) {
        throw new Error(
          `Gagal menyimpan peserta "${p.nama}": ${errP?.message ?? ""}`
        );
      }
      petaPeserta.set(p.tempId, row.id);
    }

    // 3. Insert penilai unik per email & petakan tempId -> UUID
    const petaPenilai = new Map<string, string>();
    const emailKePenilaiId = new Map<string, string>();

    for (const r of input.penilai) {
      const emailBersih = r.email.trim().toLowerCase();
      if (!emailBersih || !emailBersih.includes("@")) continue;

      const sudahAda = emailKePenilaiId.get(emailBersih);
      if (sudahAda) {
        petaPenilai.set(r.tempId, sudahAda);
        continue;
      }

      const { data: row, error: errR } = await admin
        .from("siklus_360_penilai")
        .insert({
          siklus_id: siklusId,
          email: emailBersih,
          nama: r.nama.trim(),
          profil_id: r.profil_id ?? null,
          unit_nama: r.unit_nama?.trim() || null,
        })
        .select("id")
        .single();
      if (errR || !row) {
        throw new Error(
          `Gagal menyimpan penilai "${r.email}": ${errR?.message ?? ""}`
        );
      }
      petaPenilai.set(r.tempId, row.id);
      emailKePenilaiId.set(emailBersih, row.id);
    }

    // 4. Simpan penugasan atomik via RPC
    const daftarPasangan: Array<{
      peserta_id: string;
      penilai_id: string;
      kelompok: KelompokPenilai;
    }> = [];
    const seenPairs = new Set<string>();

    for (const pg of input.penugasan) {
      const pesertaId = petaPeserta.get(pg.pesertaTempId);
      const penilaiId = petaPenilai.get(pg.penilaiTempId);
      if (!pesertaId || !penilaiId) continue;
      const key = `${pesertaId}:${penilaiId}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      daftarPasangan.push({
        peserta_id: pesertaId,
        penilai_id: penilaiId,
        kelompok: pg.kelompok,
      });
    }

    if (daftarPasangan.length > 0) {
      const { error: errRpcPenugasan } = await admin.rpc(
        "rpc_simpan_penugasan_360",
        {
          p_siklus_id: siklusId,
          p_penugasan_json: daftarPasangan,
          p_aktor_id: saya.id,
        }
      );
      if (errRpcPenugasan) {
        throw new Error(errRpcPenugasan.message);
      }
    }

    // 5. Jika langsung Deploy -> kunci snapshot instrumen atomik via RPC
    if (input.langsungDeploy) {
      const { error: errDeploy } = await admin.rpc("rpc_deploy_siklus_360", {
        p_siklus_id: siklusId,
        p_aktor_id: saya.id,
      });
      if (errDeploy) {
        throw new Error(errDeploy.message);
      }
    }
  } catch (err) {
    // Rollback siklus (ON DELETE CASCADE menghapus anak-anaknya)
    await admin.from("siklus_360").delete().eq("id", siklusId);
    return {
      berhasil: false,
      galat:
        err instanceof Error
          ? err.message
          : "Gagal menyimpan rancangan siklus 360°.",
    };
  }

  revalidateSiklus(siklusId);
  return {
    berhasil: true,
    pesan: input.langsungDeploy
      ? "Siklus berhasil di-deploy! Snapshot instrumen terkunci dan tautan publik siap dibagikan."
      : "Siklus berhasil disimpan sebagai rancangan.",
    data: { id: siklusId, token_publik: siklusBaru.token_publik },
  };
}

/**
 * Deploy siklus berstatus rancangan (mengunci snapshot_instrumen_json atomik).
 */
export async function deploySiklus360(siklusId: string): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { error } = await admin.rpc("rpc_deploy_siklus_360", {
    p_siklus_id: siklusId,
    p_aktor_id: saya.id,
  });

  if (error) {
    return { berhasil: false, galat: error.message };
  }

  revalidateSiklus(siklusId);
  return {
    berhasil: true,
    pesan: "Siklus berhasil di-deploy dan snapshot instrumen telah dikunci.",
  };
}

/**
 * Ubah status siklus: terkunci / selesai / berjalan kembali.
 */
export async function ubahStatusSiklus360(
  siklusId: string,
  statusBaru: "berjalan" | "terkunci" | "selesai",
  alasan?: string
): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { error } = await admin
    .from("siklus_360")
    .update({ status: statusBaru })
    .eq("id", siklusId);

  if (error) {
    return { berhasil: false, galat: `Gagal mengubah status siklus: ${error.message}` };
  }

  if (statusBaru === "terkunci" || statusBaru === "selesai") {
    await admin.from("audit_360").insert({
      siklus_id: siklusId,
      aktor_id: saya.id,
      aksi: "tarik_deploy",
      alasan: alasan?.trim() || `Status siklus diubah ke ${statusBaru}`,
      metadata_json: { status_baru: statusBaru },
    });
  }

  revalidateSiklus(siklusId);
  return { berhasil: true, pesan: `Status siklus diubah menjadi ${statusBaru}.` };
}

/**
 * Sakelar Buka / Kunci Laporan Versi Peserta (dicatat di audit_360).
 */
export async function aturHasilDibukaSiklus360(
  siklusId: string,
  dibuka: boolean,
  alasan?: string
): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { error } = await admin
    .from("siklus_360")
    .update({ hasil_dibuka: Boolean(dibuka) })
    .eq("id", siklusId);

  if (error) {
    return { berhasil: false, galat: `Gagal mengubah akses hasil: ${error.message}` };
  }

  await admin.from("audit_360").insert({
    siklus_id: siklusId,
    aktor_id: saya.id,
    aksi: dibuka ? "buka_hasil" : "kunci_hasil",
    alasan: alasan?.trim() || null,
    metadata_json: { hasil_dibuka: dibuka },
  });

  revalidateSiklus(siklusId);
  return {
    berhasil: true,
    pesan: dibuka
      ? "Hasil Versi Peserta kini dibuka untuk peserta di portal 360°."
      : "Akses hasil Versi Peserta telah dikunci.",
  };
}

/**
 * Buka kunci penugasan yang sudah terkirim secara atomik + wajib isi alasan (audit_360).
 */
export async function bukaKunciPenugasan360(input: {
  siklusId: string;
  penugasanId: string;
  alasan: string;
  kosongkanJawaban: boolean;
}): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  if (!input.alasan.trim()) {
    return { berhasil: false, galat: "Alasan buka kunci wajib diisi." };
  }

  const admin = buatAdmin360();
  const { error } = await admin.rpc("rpc_buka_kunci_penugasan_360", {
    p_penugasan_id: input.penugasanId,
    p_aktor_id: saya.id,
    p_alasan: input.alasan.trim(),
    p_kosongkan_jawaban: Boolean(input.kosongkanJawaban),
  });

  if (error) {
    return { berhasil: false, galat: error.message };
  }

  revalidateSiklus(input.siklusId);
  return {
    berhasil: true,
    pesan: input.kosongkanJawaban
      ? "Penugasan dibuka kunci dan jawaban direset dari nol."
      : "Penugasan dibuka kunci sebagai draf (jawaban lama dipertahankan).",
  };
}

/**
 * Ubah kedudukan kelompok pada penugasan yang BELUM terkirim.
 */
export async function ubahKelompokPenugasan360(input: {
  siklusId: string;
  penugasanId: string;
  kelompokBaru: KelompokPenilai;
}): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { data: pg } = await admin
    .from("siklus_360_penugasan")
    .select("id, status, kelompok")
    .eq("id", input.penugasanId)
    .eq("siklus_id", input.siklusId)
    .maybeSingle();

  if (!pg) return { berhasil: false, galat: "Penugasan tidak ditemukan." };
  if (pg.status === "terkirim") {
    return {
      berhasil: false,
      galat:
        "Penugasan sudah terkirim. Buka kunci terlebih dahulu sebelum mengubah kedudukan.",
    };
  }

  const { data: siklus } = await admin
    .from("siklus_360")
    .select("snapshot_instrumen_json")
    .eq("id", input.siklusId)
    .maybeSingle();

  let butirWajib = 0;
  const dimensi = siklus?.snapshot_instrumen_json?.dimensi ?? [];
  for (const d of dimensi) {
    for (const b of d.butir ?? []) {
      if ((b.kelompok_sasaran ?? []).includes(input.kelompokBaru)) {
        butirWajib += 1;
      }
    }
  }

  const { error } = await admin
    .from("siklus_360_penugasan")
    .update({
      kelompok: input.kelompokBaru,
      ...(dimensi.length > 0 ? { butir_wajib: butirWajib } : {}),
    })
    .eq("id", input.penugasanId);

  if (error) {
    return { berhasil: false, galat: `Gagal mengubah kedudukan: ${error.message}` };
  }

  await admin.from("audit_360").insert({
    siklus_id: input.siklusId,
    penugasan_id: input.penugasanId,
    aktor_id: saya.id,
    aksi: "ubah_penugasan",
    metadata_json: {
      kelompok_lama: pg.kelompok,
      kelompok_baru: input.kelompokBaru,
    },
  });

  revalidateSiklus(input.siklusId);
  return { berhasil: true, pesan: "Kedudukan penilai berhasil diperbarui." };
}

/**
 * Hapus satu penugasan dari siklus.
 */
export async function hapusPenugasan360(
  siklusId: string,
  penugasanId: string
): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { error } = await admin
    .from("siklus_360_penugasan")
    .delete()
    .eq("id", penugasanId)
    .eq("siklus_id", siklusId);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus penugasan: ${error.message}` };
  }

  await admin.from("audit_360").insert({
    siklus_id: siklusId,
    aktor_id: saya.id,
    aksi: "ubah_penugasan",
    metadata_json: { dihapus_penugasan_id: penugasanId },
  });

  revalidateSiklus(siklusId);
  return { berhasil: true, pesan: "Penugasan berhasil dihapus." };
}

/**
 * Tambah penilai + penugasan baru ke siklus yang sudah ada (rancangan/berjalan).
 */
export async function tambahPenugasanDiSiklus360(input: {
  siklusId: string;
  pesertaId: string;
  penilaiNama: string;
  penilaiEmail: string;
  kelompok: KelompokPenilai;
}): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const emailBersih = input.penilaiEmail.trim().toLowerCase();
  const namaBersih = input.penilaiNama.trim();
  if (!emailBersih.includes("@") || namaBersih.length < 2) {
    return { berhasil: false, galat: "Nama dan email penilai harus valid." };
  }

  const admin = buatAdmin360();

  // Pastikan penilai ada di siklus_360_penilai
  let { data: penilai } = await admin
    .from("siklus_360_penilai")
    .select("id")
    .eq("siklus_id", input.siklusId)
    .eq("email", emailBersih)
    .maybeSingle();

  if (!penilai) {
    const { data: baru, error: errBuat } = await admin
      .from("siklus_360_penilai")
      .insert({
        siklus_id: input.siklusId,
        email: emailBersih,
        nama: namaBersih,
      })
      .select("id")
      .single();
    if (errBuat || !baru) {
      return { berhasil: false, galat: "Gagal mendaftarkan penilai baru." };
    }
    penilai = baru;
  }

  const { data: siklus } = await admin
    .from("siklus_360")
    .select("snapshot_instrumen_json")
    .eq("id", input.siklusId)
    .maybeSingle();

  let butirWajib = 0;
  for (const d of siklus?.snapshot_instrumen_json?.dimensi ?? []) {
    for (const b of d.butir ?? []) {
      if ((b.kelompok_sasaran ?? []).includes(input.kelompok)) butirWajib += 1;
    }
  }

  const { error: errPg } = await admin.from("siklus_360_penugasan").insert({
    siklus_id: input.siklusId,
    peserta_id: input.pesertaId,
    penilai_id: penilai.id,
    kelompok: input.kelompok,
    butir_wajib: butirWajib,
  });

  if (errPg) {
    return {
      berhasil: false,
      galat:
        errPg.code === "23505"
          ? "Penilai ini sudah ditugaskan untuk peserta tersebut."
          : `Gagal menambah penugasan: ${errPg.message}`,
    };
  }

  await admin.from("audit_360").insert({
    siklus_id: input.siklusId,
    aktor_id: saya.id,
    aksi: "ubah_penugasan",
    metadata_json: {
      peserta_id: input.pesertaId,
      penilai_email: emailBersih,
      kelompok: input.kelompok,
    },
  });

  revalidateSiklus(input.siklusId);
  return { berhasil: true, pesan: "Penugasan penilai baru ditambahkan." };
}

/**
 * Kirim Email Undangan atau Pengingat via Brevo (dengan proteksi cooldown 12 jam untuk reminder).
 */
export async function kirimEmailSiklus360(input: {
  siklusId: string;
  jenis: "undangan" | "pengingat";
  penilaiIds?: string[];
  paksaKirim?: boolean;
}): Promise<HasilAksi360<{ terkirim: number; dilewatiCooldown: number }>> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();

  const [siklusRes, penilaiRes, penugasanRes] = await Promise.all([
    admin
      .from("siklus_360")
      .select("id, nama, token_publik, status, tautan_akhir")
      .eq("id", input.siklusId)
      .maybeSingle(),
    admin
      .from("siklus_360_penilai")
      .select("id, nama, email, terakhir_diingatkan_pada")
      .eq("siklus_id", input.siklusId),
    admin
      .from("siklus_360_penugasan")
      .select("id, penilai_id, status")
      .eq("siklus_id", input.siklusId),
  ]);

  const siklus = siklusRes.data;
  if (!siklus || siklus.status !== "berjalan") {
    return {
      berhasil: false,
      galat: "Email hanya dapat dikirim pada siklus berstatus berjalan.",
    };
  }

  const filterIds = input.penilaiIds ? new Set(input.penilaiIds) : null;
  const semuaPenilai = (penilaiRes.data ?? []) as Array<{
    id: string;
    nama: string;
    email: string;
    terakhir_diingatkan_pada: string | null;
  }>;
  const semuaPenugasan = (penugasanRes.data ?? []) as Array<{
    id: string;
    penilai_id: string;
    status: string;
  }>;

  const COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 jam anti-spam reminder
  const nowMs = Date.now();
  let dilewatiCooldown = 0;

  const targetUndangan: Array<{
    id: string;
    email: string;
    nama: string;
    jumlahSasaran: number;
  }> = [];

  const targetPengingat: Array<{
    id: string;
    email: string;
    nama: string;
    sisaBelumSelesai: number;
    totalSasaran: number;
  }> = [];

  for (const r of semuaPenilai) {
    if (filterIds && !filterIds.has(r.id)) continue;
    const tugasR = semuaPenugasan.filter((p) => p.penilai_id === r.id);
    if (tugasR.length === 0) continue;

    if (input.jenis === "undangan") {
      targetUndangan.push({
        id: r.id,
        email: r.email,
        nama: r.nama,
        jumlahSasaran: tugasR.length,
      });
    } else {
      const sisa = tugasR.filter((p) => p.status !== "terkirim").length;
      if (sisa === 0) continue;

      if (!input.paksaKirim && r.terakhir_diingatkan_pada) {
        const terakhirMs = new Date(r.terakhir_diingatkan_pada).getTime();
        if (nowMs - terakhirMs < COOLDOWN_MS) {
          dilewatiCooldown += 1;
          continue;
        }
      }

      targetPengingat.push({
        id: r.id,
        email: r.email,
        nama: r.nama,
        sisaBelumSelesai: sisa,
        totalSasaran: tugasR.length,
      });
    }
  }

  const hariIni = tanggalHariIniWita360();
  const msHari = 24 * 60 * 60 * 1000;
  const sisaHari = Math.max(
    0,
    Math.round(
      (new Date(`${siklus.tautan_akhir}T00:00:00Z`).getTime() -
        new Date(`${hariIni}T00:00:00Z`).getTime()) /
        msHari
    )
  );

  const hasilKirim =
    input.jenis === "undangan"
      ? await kirimEmailUndangan360({
          namaSiklus: siklus.nama,
          tokenPublik: siklus.token_publik,
          tautanAkhirLabel: siklus.tautan_akhir,
          penerima: targetUndangan,
        })
      : await kirimEmailPengingat360({
          namaSiklus: siklus.nama,
          tokenPublik: siklus.token_publik,
          tautanAkhirLabel: siklus.tautan_akhir,
          sisaHari,
          penerima: targetPengingat,
        });

  if (hasilKirim.dilewatiKarenaKonfigurasi) {
    return {
      berhasil: false,
      galat:
        "Konfigurasi BREVO_API_KEY / EMAIL_FROM belum diatur di environment server.",
    };
  }

  const penerimaIds =
    input.jenis === "undangan"
      ? targetUndangan.map((x) => x.id)
      : targetPengingat.map((x) => x.id);

  if (penerimaIds.length > 0 && hasilKirim.terkirim > 0) {
    const sekarang = new Date().toISOString();
    if (input.jenis === "pengingat") {
      await admin
        .from("siklus_360_penilai")
        .update({ terakhir_diingatkan_pada: sekarang })
        .in("id", penerimaIds);
    }
    await admin.from("audit_360").insert({
      siklus_id: input.siklusId,
      aktor_id: saya.id,
      aksi: "kirim_reminder",
      metadata_json: {
        jenis: input.jenis,
        terkirim: hasilKirim.terkirim,
        dilewati_cooldown: dilewatiCooldown,
      },
    });
  }

  revalidateSiklus(input.siklusId);

  if (penerimaIds.length === 0) {
    return {
      berhasil: true,
      pesan:
        dilewatiCooldown > 0
          ? `Tidak ada email dikirim karena ${dilewatiCooldown} penilai baru diingatkan dalam 12 jam terakhir.`
          : "Tidak ada penilai yang memenuhi syarat untuk dikirimi email.",
      data: { terkirim: 0, dilewatiCooldown },
    };
  }

  return {
    berhasil: true,
    pesan: `${hasilKirim.terkirim} email ${input.jenis} berhasil dikirim via Brevo.${
      dilewatiCooldown > 0
        ? ` (${dilewatiCooldown} dilewati karena baru diingatkan < 12 jam lalu)`
        : ""
    }`,
    data: { terkirim: hasilKirim.terkirim, dilewatiCooldown },
  };
}

/**
 * Catat audit wajib sebelum HR membuka / mencetak Laporan Rinci per Penilai.
 */
export async function catatAuditCetakRinciPenilai360(input: {
  siklusId: string;
  pesertaId: string;
  pesertaNama: string;
  alasan: string;
}): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  if (input.alasan.trim().length < 5) {
    return {
      berhasil: false,
      galat: "Isi alasan akses Laporan Rinci per Penilai (minimal 5 karakter).",
    };
  }

  const admin = buatAdmin360();
  const { error } = await admin.from("audit_360").insert({
    siklus_id: input.siklusId,
    aktor_id: saya.id,
    aksi: "cetak_rinci_penilai",
    alasan: input.alasan.trim(),
    metadata_json: {
      peserta_id: input.pesertaId,
      peserta_nama: input.pesertaNama,
    },
  });

  if (error) {
    return { berhasil: false, galat: "Gagal mencatat log audit." };
  }

  revalidateSiklus(input.siklusId);
  return { berhasil: true };
}

/**
 * Hapus siklus yang masih berstatus rancangan.
 */
export async function hapusSiklusRancangan360(
  siklusId: string
): Promise<HasilAksi360> {
  const saya = await pastikanAksesAdmin360();
  if (!saya) return { berhasil: false, galat: "Akses ditolak." };

  const admin = buatAdmin360();
  const { data: s } = await admin
    .from("siklus_360")
    .select("status")
    .eq("id", siklusId)
    .maybeSingle();

  if (!s) return { berhasil: false, galat: "Siklus tidak ditemukan." };
  if (s.status !== "rancangan") {
    return {
      berhasil: false,
      galat: "Hanya siklus berstatus rancangan yang dapat dihapus.",
    };
  }

  const { error } = await admin.from("siklus_360").delete().eq("id", siklusId);
  if (error) {
    return { berhasil: false, galat: `Gagal menghapus siklus: ${error.message}` };
  }

  revalidateSiklus();
  return { berhasil: true, pesan: "Rancangan siklus berhasil dihapus." };
}
