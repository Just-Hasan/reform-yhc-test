import { NextResponse, type NextRequest } from "next/server";
import {
  ambilUserIdTerverifikasi,
  createClient,
} from "@/lib/supabase/server";

export interface ItemNotifikasi {
  id: string;
  penerima_id: string;
  dedupe_key: string;
  tipe: "lamaran_baru" | "status_lamaran" | "sistem";
  judul: string;
  pesan: string;
  tautan: string | null;
  metadata_json: Record<string, unknown>;
  dibaca_pada: string | null;
  dibuat_di: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Ambil daftar notifikasi terbaru (maks. 25) dan jumlah belum dibaca milik pengguna aktif.
 * Memakai klien terautentikasi sehingga RLS `penerima_id = auth.uid()` ditegakkan di DB.
 */
export async function GET() {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return NextResponse.json({ galat: "Sesi login diperlukan." }, { status: 401 });
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tabel = (supabase as any).from("notifikasi");

  const [daftarRes, belumRes] = await Promise.all([
    tabel
      .select(
        "id, penerima_id, dedupe_key, tipe, judul, pesan, tautan, metadata_json, dibaca_pada, dibuat_di"
      )
      .eq("penerima_id", userId)
      .order("dibuat_di", { ascending: false })
      .limit(25),
    tabel
      .select("id", { count: "exact", head: true })
      .eq("penerima_id", userId)
      .is("dibaca_pada", null),
  ]);

  if (daftarRes.error?.code === "42P01" || belumRes.error?.code === "42P01") {
    return NextResponse.json(
      { notifikasi: [], belumDibaca: 0 },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  }

  if (daftarRes.error) {
    console.error("Gagal mengambil notifikasi:", daftarRes.error.message);
    return NextResponse.json(
      { galat: "Gagal memuat notifikasi." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      notifikasi: (daftarRes.data ?? []) as ItemNotifikasi[],
      belumDibaca: belumRes.count ?? 0,
    },
    {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    }
  );
}

/**
 * Tandai satu notifikasi atau seluruh notifikasi belum dibaca sebagai sudah dibaca.
 */
export async function PATCH(request: NextRequest) {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return NextResponse.json({ galat: "Sesi login diperlukan." }, { status: 401 });
  }

  let body: { id?: unknown; semua?: unknown };
  try {
    body = (await request.json()) as { id?: unknown; semua?: unknown };
  } catch {
    return NextResponse.json(
      { galat: "Permintaan tidak valid." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tabel = (supabase as any).from("notifikasi");
  const sekarang = new Date().toISOString();

  if (body.semua === true) {
    const { error } = await tabel
      .update({ dibaca_pada: sekarang })
      .eq("penerima_id", userId)
      .is("dibaca_pada", null);

    if (error && error.code !== "42P01") {
      console.error("Gagal menandai semua notifikasi:", error.message);
      return NextResponse.json(
        { galat: "Gagal memperbarui status baca." },
        { status: 500 }
      );
    }

    return NextResponse.json({ berhasil: true, dibacaPada: sekarang });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { galat: "ID notifikasi tidak valid." },
      { status: 400 }
    );
  }

  const { error } = await tabel
    .update({ dibaca_pada: sekarang })
    .eq("id", id)
    .eq("penerima_id", userId);

  if (error && error.code !== "42P01") {
    console.error("Gagal menandai notifikasi dibaca:", error.message);
    return NextResponse.json(
      { galat: "Gagal memperbarui status baca." },
      { status: 500 }
    );
  }

  return NextResponse.json({ berhasil: true, id, dibacaPada: sekarang });
}

/**
 * Hapus satu notifikasi, seluruh notifikasi yang sudah dibaca, atau semua notifikasi milik pengguna aktif.
 */
export async function DELETE(request: NextRequest) {
  const userId = await ambilUserIdTerverifikasi();
  if (!userId) {
    return NextResponse.json({ galat: "Sesi login diperlukan." }, { status: 401 });
  }

  let body: { id?: unknown; semua?: unknown; sudahDibaca?: unknown };
  try {
    body = (await request.json()) as {
      id?: unknown;
      semua?: unknown;
      sudahDibaca?: unknown;
    };
  } catch {
    return NextResponse.json(
      { galat: "Permintaan tidak valid." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tabel = (supabase as any).from("notifikasi");

  if (body.semua === true) {
    const { error } = await tabel.delete().eq("penerima_id", userId);
    if (error && error.code !== "42P01") {
      console.error("Gagal menghapus semua notifikasi:", error.message);
      return NextResponse.json(
        { galat: "Gagal menghapus semua notifikasi." },
        { status: 500 }
      );
    }
    return NextResponse.json({ berhasil: true, semua: true });
  }

  if (body.sudahDibaca === true) {
    const { error } = await tabel
      .delete()
      .eq("penerima_id", userId)
      .not("dibaca_pada", "is", null);
    if (error && error.code !== "42P01") {
      console.error("Gagal menghapus notifikasi dibaca:", error.message);
      return NextResponse.json(
        { galat: "Gagal menghapus notifikasi yang sudah dibaca." },
        { status: 500 }
      );
    }
    return NextResponse.json({ berhasil: true, sudahDibaca: true });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { galat: "ID notifikasi tidak valid." },
      { status: 400 }
    );
  }

  const { error } = await tabel
    .delete()
    .eq("id", id)
    .eq("penerima_id", userId);

  if (error && error.code !== "42P01") {
    console.error("Gagal menghapus notifikasi:", error.message);
    return NextResponse.json(
      { galat: "Gagal menghapus notifikasi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ berhasil: true, id });
}
