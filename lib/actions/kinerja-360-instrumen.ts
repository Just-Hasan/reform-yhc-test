"use server";

/**
 * Server Actions untuk Konfigurasi Instrumen Dinamis & Master Penilai Tetap 360°.
 * Khusus Super Admin & HCM.
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buatAdmin360 } from "@/lib/360/db";
import { pastikanAksesAdmin360 } from "@/lib/360/queries";
import {
  DEFAULT_JANGKAR_6,
  schemaButir,
  schemaDimensi,
  schemaInstrumenBuat,
  schemaJangkarSkala,
  schemaPenilaiTetap,
  schemaTerbuka,
  type JangkarSkala,
  type KelompokPenilai,
} from "@/lib/360/types";

export type HasilAksi360<T = undefined> =
  | { berhasil: true; pesan?: string; data?: T }
  | { berhasil: false; galat: string };

const PATH_INSTRUMEN = "/kinerja/360/instrumen";

function revalidateInstrumen() {
  revalidatePath(PATH_INSTRUMEN);
  revalidatePath("/kinerja/360/siklus/baru");
}

// ----------------------------------------------------------------------------
// 1. CRUD TEMPLATE INSTRUMEN & DUPLIKASI
// ----------------------------------------------------------------------------

export async function buatInstrumen360(input: {
  nama: string;
  deskripsi?: string | null;
  skala_min?: number;
  skala_max?: number;
  jangkar_json?: JangkarSkala[];
}): Promise<HasilAksi360<{ id: string }>> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const parsed = schemaInstrumenBuat.safeParse({
    nama: input.nama,
    deskripsi: input.deskripsi ?? null,
    skala_min: input.skala_min ?? 1,
    skala_max: input.skala_max ?? 6,
    jangkar_json: input.jangkar_json ?? DEFAULT_JANGKAR_6,
  });

  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data instrumen tidak valid.",
    };
  }

  const admin = buatAdmin360();
  const { data, error } = await admin
    .from("instrumen_360")
    .insert({
      nama: parsed.data.nama,
      deskripsi: parsed.data.deskripsi ?? null,
      skala_min: parsed.data.skala_min,
      skala_max: parsed.data.skala_max,
      jangkar_json: parsed.data.jangkar_json,
      aktif: true,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      berhasil: false,
      galat: error?.message ?? "Gagal membuat template instrumen.",
    };
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: "Template instrumen baru berhasil dibuat.",
    data: { id: data.id },
  };
}

export async function perbaruiMetaDanSkalaInstrumen360(input: {
  id: string;
  nama: string;
  deskripsi?: string | null;
  skala_min: number;
  skala_max: number;
  jangkar_json: JangkarSkala[];
  aktif?: boolean;
}): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  if (input.skala_max <= input.skala_min) {
    return {
      berhasil: false,
      galat: "Skala maksimum harus lebih besar dari skala minimum.",
    };
  }

  const validJangkar = z.array(schemaJangkarSkala).min(2).safeParse(input.jangkar_json);
  if (!validJangkar.success) {
    return {
      berhasil: false,
      galat: validJangkar.error.issues[0]?.message ?? "Konfigurasi jangkar tidak valid.",
    };
  }

  const admin = buatAdmin360();
  const { error } = await admin
    .from("instrumen_360")
    .update({
      nama: input.nama.trim(),
      deskripsi: input.deskripsi?.trim() || null,
      skala_min: input.skala_min,
      skala_max: input.skala_max,
      jangkar_json: validJangkar.data,
      ...(typeof input.aktif === "boolean" ? { aktif: input.aktif } : {}),
    })
    .eq("id", input.id);

  if (error) {
    return { berhasil: false, galat: `Gagal memperbarui instrumen: ${error.message}` };
  }

  revalidateInstrumen();
  return { berhasil: true, pesan: "Skala dan jangkar perilaku berhasil disimpan." };
}

export async function duplikasiInstrumen360(
  sumberId: string,
  namaBaru: string
): Promise<HasilAksi360<{ id: string }>> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const namaBersih = namaBaru.trim();
  if (namaBersih.length < 3) {
    return { berhasil: false, galat: "Nama instrumen baru minimal 3 karakter." };
  }

  const admin = buatAdmin360();

  const { data: sumber } = await admin
    .from("instrumen_360")
    .select("*")
    .eq("id", sumberId)
    .maybeSingle();

  if (!sumber) {
    return { berhasil: false, galat: "Instrumen sumber tidak ditemukan." };
  }

  const { data: baru, error: errBuat } = await admin
    .from("instrumen_360")
    .insert({
      nama: namaBersih,
      deskripsi: sumber.deskripsi,
      skala_min: sumber.skala_min,
      skala_max: sumber.skala_max,
      jangkar_json: sumber.jangkar_json,
      aktif: true,
    })
    .select("id")
    .single();

  if (errBuat || !baru) {
    return { berhasil: false, galat: "Gagal menduplikasi instrumen." };
  }

  const [dimRes, btrRes, trbRes] = await Promise.all([
    admin
      .from("instrumen_360_dimensi")
      .select("*")
      .eq("instrumen_id", sumberId)
      .order("urutan", { ascending: true }),
    admin
      .from("instrumen_360_butir")
      .select("*")
      .eq("instrumen_id", sumberId)
      .order("urutan", { ascending: true }),
    admin
      .from("instrumen_360_terbuka")
      .select("*")
      .eq("instrumen_id", sumberId)
      .order("urutan", { ascending: true }),
  ]);

  const petaDimensi = new Map<string, string>();
  for (const d of (dimRes.data ?? []) as Array<{
    id: string;
    kode: string;
    nama: string;
    prolog: string | null;
    urutan: number;
    aktif: boolean;
  }>) {
    const { data: dBaru } = await admin
      .from("instrumen_360_dimensi")
      .insert({
        instrumen_id: baru.id,
        kode: d.kode,
        nama: d.nama,
        prolog: d.prolog,
        urutan: d.urutan,
        aktif: d.aktif,
      })
      .select("id")
      .single();
    if (dBaru) petaDimensi.set(d.id, dBaru.id);
  }

  const butirBaru = (
    (btrRes.data ?? []) as Array<{
      dimensi_id: string;
      kode: string;
      teks: string;
      kelompok_sasaran: string[];
      urutan: number;
      aktif: boolean;
    }>
  )
    .filter((b) => petaDimensi.has(b.dimensi_id))
    .map((b) => ({
      instrumen_id: baru.id,
      dimensi_id: petaDimensi.get(b.dimensi_id)!,
      kode: b.kode,
      teks: b.teks,
      kelompok_sasaran: b.kelompok_sasaran,
      urutan: b.urutan,
      aktif: b.aktif,
    }));

  if (butirBaru.length > 0) {
    await admin.from("instrumen_360_butir").insert(butirBaru);
  }

  const terbukaBaru = (
    (trbRes.data ?? []) as Array<{
      kode: string;
      judul: string;
      placeholder: string;
      wajib: boolean;
      urutan: number;
      aktif: boolean;
    }>
  ).map((t) => ({
    instrumen_id: baru.id,
    kode: t.kode,
    judul: t.judul,
    placeholder: t.placeholder,
    wajib: t.wajib,
    urutan: t.urutan,
    aktif: t.aktif,
  }));

  if (terbukaBaru.length > 0) {
    await admin.from("instrumen_360_terbuka").insert(terbukaBaru);
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: `Instrumen berhasil diduplikasi sebagai "${namaBersih}".`,
    data: { id: baru.id },
  };
}

// ----------------------------------------------------------------------------
// 2. CRUD DIMENSI
// ----------------------------------------------------------------------------

export async function simpanDimensi360(input: {
  id?: string;
  instrumen_id: string;
  kode: string;
  nama: string;
  prolog?: string | null;
  aktif?: boolean;
}): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const parsed = schemaDimensi.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data dimensi tidak valid.",
    };
  }

  const admin = buatAdmin360();

  if (input.id) {
    const { error } = await admin
      .from("instrumen_360_dimensi")
      .update({
        kode: parsed.data.kode.toUpperCase(),
        nama: parsed.data.nama,
        prolog: parsed.data.prolog?.trim() || null,
        ...(typeof parsed.data.aktif === "boolean"
          ? { aktif: parsed.data.aktif }
          : {}),
      })
      .eq("id", input.id);

    if (error) {
      return { berhasil: false, galat: `Gagal memperbarui dimensi: ${error.message}` };
    }
  } else {
    const { data: maks } = await admin
      .from("instrumen_360_dimensi")
      .select("urutan")
      .eq("instrumen_id", input.instrumen_id)
      .order("urutan", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await admin.from("instrumen_360_dimensi").insert({
      instrumen_id: input.instrumen_id,
      kode: parsed.data.kode.toUpperCase(),
      nama: parsed.data.nama,
      prolog: parsed.data.prolog?.trim() || null,
      urutan: (maks?.urutan ?? 0) + 1,
      aktif: true,
    });

    if (error) {
      return {
        berhasil: false,
        galat:
          error.code === "23505"
            ? "Kode dimensi sudah digunakan pada instrumen ini."
            : `Gagal menambah dimensi: ${error.message}`,
      };
    }
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: input.id ? "Dimensi diperbarui." : "Dimensi baru ditambahkan.",
  };
}

export async function ubahUrutanDimensi360(
  instrumenId: string,
  dimensiId: string,
  arah: "naik" | "turun"
): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const admin = buatAdmin360();
  const { data: daftar } = await admin
    .from("instrumen_360_dimensi")
    .select("id, urutan")
    .eq("instrumen_id", instrumenId)
    .order("urutan", { ascending: true });

  const list = (daftar ?? []) as Array<{ id: string; urutan: number }>;
  const idx = list.findIndex((d) => d.id === dimensiId);
  const targetIdx = arah === "naik" ? idx - 1 : idx + 1;
  if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) {
    return { berhasil: true };
  }

  [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];

  await Promise.all(
    list.map((item, i) =>
      admin
        .from("instrumen_360_dimensi")
        .update({ urutan: i + 1 })
        .eq("id", item.id)
    )
  );

  revalidateInstrumen();
  return { berhasil: true };
}

export async function hapusDimensi360(dimensiId: string): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }
  const admin = buatAdmin360();
  const { error } = await admin
    .from("instrumen_360_dimensi")
    .delete()
    .eq("id", dimensiId);
  if (error) {
    return { berhasil: false, galat: `Gagal menghapus dimensi: ${error.message}` };
  }
  revalidateInstrumen();
  return { berhasil: true, pesan: "Dimensi berhasil dihapus." };
}

// ----------------------------------------------------------------------------
// 3. CRUD BUTIR PERTANYAAN & MATRIKS KELOMPOK SASARAN
// ----------------------------------------------------------------------------

export async function simpanButir360(input: {
  id?: string;
  instrumen_id: string;
  dimensi_id: string;
  kode: string;
  teks: string;
  kelompok_sasaran: KelompokPenilai[];
  aktif?: boolean;
}): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const parsed = schemaButir.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data butir tidak valid.",
    };
  }

  const admin = buatAdmin360();

  if (input.id) {
    const { error } = await admin
      .from("instrumen_360_butir")
      .update({
        kode: parsed.data.kode.toUpperCase(),
        teks: parsed.data.teks,
        kelompok_sasaran: parsed.data.kelompok_sasaran,
        ...(typeof parsed.data.aktif === "boolean"
          ? { aktif: parsed.data.aktif }
          : {}),
      })
      .eq("id", input.id);

    if (error) {
      return { berhasil: false, galat: `Gagal memperbarui butir: ${error.message}` };
    }
  } else {
    const { data: maks } = await admin
      .from("instrumen_360_butir")
      .select("urutan")
      .eq("dimensi_id", input.dimensi_id)
      .order("urutan", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await admin.from("instrumen_360_butir").insert({
      instrumen_id: input.instrumen_id,
      dimensi_id: input.dimensi_id,
      kode: parsed.data.kode.toUpperCase(),
      teks: parsed.data.teks,
      kelompok_sasaran: parsed.data.kelompok_sasaran,
      urutan: (maks?.urutan ?? 0) + 1,
      aktif: true,
    });

    if (error) {
      return {
        berhasil: false,
        galat:
          error.code === "23505"
            ? "Kode butir sudah dipakai pada instrumen ini."
            : `Gagal menambah butir: ${error.message}`,
      };
    }
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: input.id ? "Butir pertanyaan diperbarui." : "Butir baru ditambahkan.",
  };
}

export async function perbaruiKelompokButir360(
  butirId: string,
  kelompokSasaran: KelompokPenilai[]
): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }
  if (kelompokSasaran.length === 0) {
    return { berhasil: false, galat: "Minimal satu kelompok penilai harus dipilih." };
  }
  const admin = buatAdmin360();
  const { error } = await admin
    .from("instrumen_360_butir")
    .update({ kelompok_sasaran: kelompokSasaran })
    .eq("id", butirId);

  if (error) {
    return { berhasil: false, galat: `Gagal memperbarui kelompok butir: ${error.message}` };
  }
  revalidateInstrumen();
  return { berhasil: true };
}

export async function hapusButir360(butirId: string): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }
  const admin = buatAdmin360();
  const { error } = await admin
    .from("instrumen_360_butir")
    .delete()
    .eq("id", butirId);

  if (error) {
    return { berhasil: false, galat: `Gagal menghapus butir: ${error.message}` };
  }
  revalidateInstrumen();
  return { berhasil: true, pesan: "Butir pertanyaan dihapus." };
}

// ----------------------------------------------------------------------------
// 4. CRUD PERTANYAAN TERBUKA (ESAI)
// ----------------------------------------------------------------------------

export async function simpanTerbuka360(input: {
  id?: string;
  instrumen_id: string;
  kode: string;
  judul: string;
  placeholder: string;
  wajib: boolean;
  aktif?: boolean;
}): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const parsed = schemaTerbuka.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data pertanyaan esai tidak valid.",
    };
  }

  const admin = buatAdmin360();
  if (input.id) {
    const { error } = await admin
      .from("instrumen_360_terbuka")
      .update({
        kode: parsed.data.kode.toUpperCase(),
        judul: parsed.data.judul,
        placeholder: parsed.data.placeholder,
        wajib: parsed.data.wajib,
        ...(typeof parsed.data.aktif === "boolean"
          ? { aktif: parsed.data.aktif }
          : {}),
      })
      .eq("id", input.id);

    if (error) {
      return { berhasil: false, galat: `Gagal memperbarui esai: ${error.message}` };
    }
  } else {
    const { data: maks } = await admin
      .from("instrumen_360_terbuka")
      .select("urutan")
      .eq("instrumen_id", input.instrumen_id)
      .order("urutan", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await admin.from("instrumen_360_terbuka").insert({
      instrumen_id: input.instrumen_id,
      kode: parsed.data.kode.toUpperCase(),
      judul: parsed.data.judul,
      placeholder: parsed.data.placeholder,
      wajib: parsed.data.wajib,
      urutan: (maks?.urutan ?? 0) + 1,
      aktif: true,
    });

    if (error) {
      return {
        berhasil: false,
        galat:
          error.code === "23505"
            ? "Kode pertanyaan esai sudah dipakai pada instrumen ini."
            : `Gagal menambah pertanyaan esai: ${error.message}`,
      };
    }
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: input.id ? "Pertanyaan esai diperbarui." : "Pertanyaan esai ditambahkan.",
  };
}

export async function hapusTerbuka360(terbukaId: string): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }
  const admin = buatAdmin360();
  const { error } = await admin
    .from("instrumen_360_terbuka")
    .delete()
    .eq("id", terbukaId);
  if (error) {
    return { berhasil: false, galat: `Gagal menghapus pertanyaan esai: ${error.message}` };
  }
  revalidateInstrumen();
  return { berhasil: true, pesan: "Pertanyaan esai dihapus." };
}

// ----------------------------------------------------------------------------
// 5. CRUD MASTER PENILAI TETAP
// ----------------------------------------------------------------------------

export async function simpanPenilaiTetap360(input: {
  id?: string;
  nama: string;
  email: string;
  jabatan?: string | null;
  kelompok_default: "hcm" | "sekum" | "advisor";
  aktif?: boolean;
}): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }

  const parsed = schemaPenilaiTetap.safeParse(input);
  if (!parsed.success) {
    return {
      berhasil: false,
      galat: parsed.error.issues[0]?.message ?? "Data penilai tetap tidak valid.",
    };
  }

  const admin = buatAdmin360();
  if (input.id) {
    const { error } = await admin
      .from("penilai_tetap_360")
      .update({
        nama: parsed.data.nama,
        email: parsed.data.email,
        jabatan: parsed.data.jabatan?.trim() || null,
        kelompok_default: parsed.data.kelompok_default,
        ...(typeof parsed.data.aktif === "boolean"
          ? { aktif: parsed.data.aktif }
          : {}),
      })
      .eq("id", input.id);

    if (error) {
      return {
        berhasil: false,
        galat:
          error.code === "23505"
            ? "Email penilai tetap tersebut sudah terdaftar."
            : `Gagal memperbarui penilai tetap: ${error.message}`,
      };
    }
  } else {
    const { data: maks } = await admin
      .from("penilai_tetap_360")
      .select("urutan")
      .order("urutan", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await admin.from("penilai_tetap_360").insert({
      nama: parsed.data.nama,
      email: parsed.data.email,
      jabatan: parsed.data.jabatan?.trim() || null,
      kelompok_default: parsed.data.kelompok_default,
      urutan: (maks?.urutan ?? 0) + 1,
      aktif: true,
    });

    if (error) {
      return {
        berhasil: false,
        galat:
          error.code === "23505"
            ? "Email penilai tetap tersebut sudah terdaftar."
            : `Gagal menambah penilai tetap: ${error.message}`,
      };
    }
  }

  revalidateInstrumen();
  return {
    berhasil: true,
    pesan: input.id
      ? "Penilai tetap diperbarui."
      : "Penilai tetap berhasil ditambahkan.",
  };
}

export async function hapusPenilaiTetap360(id: string): Promise<HasilAksi360> {
  if (!(await pastikanAksesAdmin360())) {
    return { berhasil: false, galat: "Akses ditolak." };
  }
  const admin = buatAdmin360();
  const { error } = await admin.from("penilai_tetap_360").delete().eq("id", id);
  if (error) {
    return { berhasil: false, galat: `Gagal menghapus penilai tetap: ${error.message}` };
  }
  revalidateInstrumen();
  return { berhasil: true, pesan: "Penilai tetap dihapus." };
}
