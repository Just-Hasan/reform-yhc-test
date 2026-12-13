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

export async function POST(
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
      { galat: "Format kiriman tidak valid." },
      { status: 400 }
    );
  }

  const parsed = schemaSimpanDraf.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { galat: parsed.error.issues[0]?.message ?? "Data penilaian tidak valid." },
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
      { galat: "Penilaian ini sudah pernah dikirim sebelumnya." },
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
  const butirWajib = resolusiButirKelompok(snapshot, kelompok);

  // Validasi setiap butir wajib terisi
  const jawabanBersih: JawabanMap = {};
  for (let idx = 0; idx < butirWajib.length; idx++) {
    const btr = butirWajib[idx];
    const jwb = parsed.data.jawaban_json[btr.id];

    if (!jwb) {
      return NextResponse.json(
        {
          galat: `Butir ${btr.kode} belum dijawab. Lengkapi seluruh butir sebelum mengirim.`,
          butirKosongPertama: { id: btr.id, kode: btr.kode, indeks: idx },
        },
        { status: 400 }
      );
    }

    if (jwb.nilai === "NO") {
      if (modeJawaban !== "izinkan_no") {
        return NextResponse.json(
          {
            galat: `Mode siklus ini mewajibkan pilihan angka pada butir ${btr.kode} (gunakan tanda "Saya ragu" bila pengamatan terbatas).`,
            butirKosongPertama: { id: btr.id, kode: btr.kode, indeks: idx },
          },
          { status: 400 }
        );
      }
      jawabanBersih[btr.id] = { nilai: "NO" };
      continue;
    }

    if (
      typeof jwb.nilai !== "number" ||
      jwb.nilai < snapshot.skala_min ||
      jwb.nilai > snapshot.skala_max
    ) {
      return NextResponse.json(
        {
          galat: `Nilai pada butir ${btr.kode} berada di luar rentang skala ${snapshot.skala_min}–${snapshot.skala_max}.`,
          butirKosongPertama: { id: btr.id, kode: btr.kode, indeks: idx },
        },
        { status: 400 }
      );
    }

    jawabanBersih[btr.id] = {
      nilai: jwb.nilai,
      ...(jwb.ragu ? { ragu: true } : {}),
    };
  }

  // Validasi pertanyaan esai wajib
  const terbukaBersih: TerbukaMap = {};
  for (const t of snapshot.terbuka ?? []) {
    const teks = (parsed.data.terbuka_json[t.id] ?? "").trim().slice(0, 4000);
    if (t.wajib && teks.length === 0) {
      return NextResponse.json(
        {
          galat: `Pertanyaan uraian "${t.judul}" wajib diisi sebelum mengirim.`,
          terbukaKosongPertama: { id: t.id, kode: t.kode, judul: t.judul },
        },
        { status: 400 }
      );
    }
    terbukaBersih[t.id] = teks;
  }

  const sekarang = new Date().toISOString();
  const { error: errKirim } = await admin
    .from("siklus_360_penugasan")
    .update({
      jawaban_json: jawabanBersih,
      terbuka_json: terbukaBersih,
      butir_terisi: butirWajib.length,
      butir_wajib: butirWajib.length,
      status: "terkirim",
      dikirim_pada: sekarang,
    })
    .eq("id", penugasan.id)
    .neq("status", "terkirim");

  if (errKirim) {
    console.error("Gagal mengirim penilaian 360:", errKirim.message);
    return NextResponse.json(
      { galat: "Gagal mengirim penilaian. Silakan coba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    berhasil: true,
    dikirim_pada: sekarang,
  });
}
