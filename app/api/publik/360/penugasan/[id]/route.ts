import { NextResponse, type NextRequest } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import {
  bacaSesiPublik360,
  cekStatusJendelaSiklus,
} from "@/lib/360/auth-publik";
import { resolusiButirKelompok } from "@/lib/360/calculator";
import {
  LABEL_KELOMPOK,
  type KelompokPenilai,
  type SnapshotInstrumen360,
} from "@/lib/360/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sesi = await bacaSesiPublik360();
  if (!sesi) {
    return NextResponse.json(
      { galat: "Sesi berakhir. Silakan verifikasi ulang dengan kode OTP." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const admin = buatAdmin360();

  const { data: penugasan } = await admin
    .from("siklus_360_penugasan")
    .select(
      "id, siklus_id, peserta_id, penilai_id, kelompok, status, jawaban_json, terbuka_json, butir_terisi, butir_wajib, dikirim_pada, peserta:peserta_id(id, nama, jabatan, unit_nama)"
    )
    .eq("id", id)
    .maybeSingle();

  if (
    !penugasan ||
    penugasan.penilai_id !== sesi.penilaiId ||
    penugasan.siklus_id !== sesi.siklusId
  ) {
    return NextResponse.json(
      { galat: "Penugasan penilaian tidak ditemukan atau bukan milik Anda." },
      { status: 403 }
    );
  }

  const { data: siklus } = await admin
    .from("siklus_360")
    .select(
      "id, nama, status, tautan_mulai, tautan_akhir, kebijakan_json, snapshot_instrumen_json"
    )
    .eq("id", sesi.siklusId)
    .maybeSingle();

  if (!siklus || !siklus.snapshot_instrumen_json) {
    return NextResponse.json(
      { galat: "Instrumen siklus belum tersedia." },
      { status: 404 }
    );
  }

  const snapshot = siklus.snapshot_instrumen_json as SnapshotInstrumen360;
  const kelompok = penugasan.kelompok as KelompokPenilai;
  const butirRelevan = resolusiButirKelompok(snapshot, kelompok);
  const jendela = cekStatusJendelaSiklus(siklus);

  const jumlahDimensi = new Set(butirRelevan.map((b) => b.dimensi_id)).size;

  const pesertaObj = (
    Array.isArray(penugasan.peserta) ? penugasan.peserta[0] : penugasan.peserta
  ) as {
    id: string;
    nama: string;
    jabatan?: string | null;
    unit_nama?: string | null;
  } | null;

  if (!pesertaObj) {
    return NextResponse.json(
      { galat: "Data peserta pada penugasan ini tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    penugasan: {
      id: penugasan.id,
      kelompok,
      label_kelompok: LABEL_KELOMPOK[kelompok] ?? kelompok,
      status: penugasan.status,
      jawaban_json: penugasan.jawaban_json ?? {},
      terbuka_json: penugasan.terbuka_json ?? {},
      butir_terisi: penugasan.butir_terisi,
      butir_wajib: butirRelevan.length,
      dikirim_pada: penugasan.dikirim_pada,
    },
    peserta: {
      id: pesertaObj.id,
      nama: pesertaObj.nama,
      jabatan: pesertaObj.jabatan ?? null,
      unit_nama: pesertaObj.unit_nama ?? null,
    },
    siklus: {
      id: siklus.id,
      nama: siklus.nama,
      tautan_akhir: siklus.tautan_akhir,
      jendela_aktif: jendela.aktif,
      alasan_nonaktif: jendela.aktif ? null : jendela.alasan,
      mode_jawaban: siklus.kebijakan_json?.mode_jawaban ?? "wajib_dengan_ragu",
    },
    instrumen: {
      skala_min: snapshot.skala_min,
      skala_max: snapshot.skala_max,
      jangkar: snapshot.jangkar,
      jumlah_dimensi: jumlahDimensi,
      butir: butirRelevan,
      terbuka: snapshot.terbuka ?? [],
    },
  });
}
