import { NextResponse, type NextRequest } from "next/server";
import { buatAdmin360 } from "@/lib/360/db";
import {
  bacaSesiPublik360,
  cekStatusJendelaSiklus,
} from "@/lib/360/auth-publik";
import { resolusiButirKelompok } from "@/lib/360/calculator";
import {
  schemaSimpanDraf,
  type JawabanMap,
  type KelompokPenilai,
  type SnapshotInstrumen360,
  type TerbukaMap,
} from "@/lib/360/types";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sesi = await bacaSesiPublik360();
  if (!sesi) {
    return NextResponse.json(
      { galat: "Sesi berakhir. Silakan verifikasi ulang dengan kode OTP." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { galat: "Format draf tidak valid." },
      { status: 400 }
    );
  }

  const parsed = schemaSimpanDraf.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Payload draf tidak valid." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const admin = buatAdmin360();

  const { data: penugasan } = await admin
    .from("siklus_360_penugasan")
    .select("id, siklus_id, penilai_id, kelompok, status")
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

  if (penugasan.status === "terkirim") {
    return NextResponse.json(
      { galat: "Penilaian sudah dikirim secara permanen dan tidak dapat diubah." },
      { status: 409 }
    );
  }

  const { data: siklus } = await admin
    .from("siklus_360")
    .select(
      "id, status, tautan_mulai, tautan_akhir, kebijakan_json, snapshot_instrumen_json"
    )
    .eq("id", sesi.siklusId)
    .maybeSingle();

  if (!siklus || !siklus.snapshot_instrumen_json) {
    return NextResponse.json(
      { galat: "Siklus tidak ditemukan." },
      { status: 404 }
    );
  }

  const jendela = cekStatusJendelaSiklus(siklus);
  if (!jendela.aktif) {
    return NextResponse.json({ galat: jendela.alasan }, { status: 403 });
  }

  const snapshot = siklus.snapshot_instrumen_json as SnapshotInstrumen360;
  const kelompok = penugasan.kelompok as KelompokPenilai;
  const modeJawaban = siklus.kebijakan_json?.mode_jawaban ?? "wajib_dengan_ragu";

  const butirValidIds = new Set(
    resolusiButirKelompok(snapshot, kelompok).map((b) => b.id)
  );
  const terbukaValidIds = new Set((snapshot.terbuka ?? []).map((t) => t.id));

  // Sanitasi jawaban hanya untuk butir yang sah milik kelompok ini
  const jawabanBersih: JawabanMap = {};
  for (const [butirId, jwb] of Object.entries(parsed.data.jawaban_json)) {
    if (!butirValidIds.has(butirId)) continue;
    if (jwb.nilai === "NO") {
      if (modeJawaban === "izinkan_no") {
        jawabanBersih[butirId] = { nilai: "NO" };
      }
      continue;
    }
    if (
      typeof jwb.nilai === "number" &&
      jwb.nilai >= snapshot.skala_min &&
      jwb.nilai <= snapshot.skala_max
    ) {
      jawabanBersih[butirId] = {
        nilai: jwb.nilai,
        ...(jwb.ragu ? { ragu: true } : {}),
      };
    }
  }

  const terbukaBersih: TerbukaMap = {};
  let adaEsaiTerisi = false;
  for (const [terbukaId, teks] of Object.entries(parsed.data.terbuka_json)) {
    if (!terbukaValidIds.has(terbukaId)) continue;
    const bersih = teks.slice(0, 4000);
    terbukaBersih[terbukaId] = bersih;
    if (bersih.trim().length > 0) adaEsaiTerisi = true;
  }

  const butirTerisi = Object.keys(jawabanBersih).length;
  const statusBaru = butirTerisi > 0 || adaEsaiTerisi ? "draf" : "belum";

  const { error: errUpdate } = await admin
    .from("siklus_360_penugasan")
    .update({
      jawaban_json: jawabanBersih,
      terbuka_json: terbukaBersih,
      butir_terisi: butirTerisi,
      butir_wajib: butirValidIds.size,
      status: statusBaru,
    })
    .eq("id", penugasan.id)
    .neq("status", "terkirim");

  if (errUpdate) {
    console.error("Gagal menyimpan draf 360:", errUpdate.message);
    return NextResponse.json(
      { galat: "Gagal menyimpan draf ke server." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    berhasil: true,
    butir_terisi: butirTerisi,
    butir_wajib: butirValidIds.size,
    status: statusBaru,
    tersimpan_pada: new Date().toISOString(),
  });
}
