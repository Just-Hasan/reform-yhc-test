import { notFound } from "next/navigation";
import { ToolbarCetak } from "@/components/features/kinerja-360/cetak/toolbar-cetak";
import { ambilDataLaporanPeserta360 } from "@/lib/360/queries";
import {
  KELOMPOK_ORANG_LAIN,
  LABEL_KELOMPOK_SINGKAT,
} from "@/lib/360/types";
import type { SelDimensiKelompok } from "@/lib/360/calculator";

function teksSel(sel: SelDimensiKelompok): string {
  if (sel.status === "dinilai" && sel.skor !== null) {
    return `${sel.skor.toFixed(2)}${sel.jumlah_ragu > 0 ? ` (${sel.jumlah_ragu}?)` : ""}`;
  }
  if (sel.status === "tidak_ditanyakan") return "·";
  if (sel.status === "semua_no") return "N/O";
  if (sel.status === "opsional_kosong") return "–";
  return "kosong";
}

export default async function CetakLaporanHcPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pesertaId?: string }>;
}) {
  const { id } = await params;
  const { pesertaId } = await searchParams;
  if (!pesertaId) notFound();

  const data = await ambilDataLaporanPeserta360(id, pesertaId);
  if (!data) notFound();

  const { siklus, peserta, snapshot, bobot, hc } = data;

  return (
    <>
      <style>{`@page { size: A4 portrait; margin: 12mm; }`}</style>
      <ToolbarCetak
        judul={`Laporan 360° Versi HC — ${peserta.nama}`}
        subjudul={`${siklus.nama} • A4 Portrait`}
      />

      <article className="relative mx-auto my-6 max-w-[210mm] bg-white p-8 shadow-sm print:my-0 print:max-w-none print:p-0 print:shadow-none">
        {/* Watermark rahasia */}
        <div className="mb-5 flex items-start justify-between border-b-2 border-[#2c2d4b] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#2c2d4b]">
              Yayasan Hasnur Centre • Human Capital
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Laporan Umpan Balik 360° — Versi HC
            </h1>
            <p className="text-xs text-slate-600">{siklus.nama}</p>
          </div>
          <div className="text-right">
            <span className="inline-block rounded border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
              RAHASIA • INTERNAL HC
            </span>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {peserta.nama}
            </p>
            <p className="text-xs text-slate-600">
              {peserta.jabatan ?? "Peserta"}
              {peserta.unit_nama ? ` • ${peserta.unit_nama}` : ""}
            </p>
          </div>
        </div>

        {/* Pita Legenda Skala */}
        <div className="mb-5 rounded-lg border bg-slate-50 p-3">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Legenda Skala ({snapshot.skala_min}–{snapshot.skala_max})
          </p>
          <div className="grid grid-cols-3 gap-2 text-[10px] sm:grid-cols-6">
            {snapshot.jangkar.map((j) => (
              <div key={j.nilai} className="rounded bg-white p-1.5 ring-1 ring-slate-200">
                <span className="font-mono font-bold text-[#2c2d4b]">
                  {j.nilai}
                </span>{" "}
                <span className="text-slate-700">{j.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Kotak Skor */}
        <div className="mb-5 grid grid-cols-4 gap-3 text-center">
          <div className="rounded-lg border border-[#2c2d4b]/25 bg-[#2c2d4b]/5 p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Skor 360° (Orang Lain)
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#2c2d4b]">
              {hc.skor_360?.toFixed(2) ?? "—"}
            </p>
            <p className="text-[10px] text-slate-500">
              Median: {hc.skor_median_orang_lain?.toFixed(2) ?? "—"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Penilaian Diri
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-800">
              {hc.skor_diri?.toFixed(2) ?? "—"}
            </p>
            <p className="text-[10px] text-slate-500">Bobot 0%</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Selisih (Diri − 360°)
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-800">
              {hc.selisih_total !== null
                ? `${hc.selisih_total >= 0 ? "+" : ""}${hc.selisih_total.toFixed(2)}`
                : "—"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Pengisi Selesai
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-800">
              {hc.progres.terkirim}/{hc.progres.total}
            </p>
            <p className="text-[10px] text-slate-500">
              Ragu: {hc.kualitas_data.total_ragu} • N/O: {hc.kualitas_data.total_no}
            </p>
          </div>
        </div>

        {/* Matriks Dimensi × 5 Kelompok */}
        <section className="mb-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            Matriks Skor Dimensi × 5 Kelompok Penilai
          </h2>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#2c2d4b] text-white">
                <th className="border border-slate-300 px-2 py-1.5 text-left">
                  Dimensi
                </th>
                {KELOMPOK_ORANG_LAIN.map((k) => (
                  <th
                    key={k}
                    className="border border-slate-300 px-1.5 py-1.5 text-center"
                  >
                    {LABEL_KELOMPOK_SINGKAT[k]}
                    <div className="text-[9px] font-normal opacity-80">
                      {bobot[k]?.bobot ?? 0}% (n={hc.progres.per_kelompok[k].terkirim})
                    </div>
                  </th>
                ))}
                <th className="border border-slate-300 bg-slate-800 px-2 py-1.5 text-center">
                  360°
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center">
                  Diri
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-center">
                  Δ
                </th>
              </tr>
            </thead>
            <tbody>
              {hc.dimensi.map((d, idx) => (
                <tr
                  key={d.dimensi_id}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}
                >
                  <td className="border border-slate-200 px-2 py-1.5">
                    <strong className="mr-1 font-mono text-[#2c2d4b]">
                      {d.kode}
                    </strong>
                    {d.nama}
                  </td>
                  {KELOMPOK_ORANG_LAIN.map((k) => (
                    <td
                      key={k}
                      className="border border-slate-200 px-1.5 py-1.5 text-center tabular-nums"
                    >
                      {teksSel(d.sel[k])}
                    </td>
                  ))}
                  <td className="border border-slate-200 bg-slate-100 px-2 py-1.5 text-center font-bold tabular-nums">
                    {d.skor_360?.toFixed(2) ?? "—"}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center tabular-nums">
                    {d.skor_diri?.toFixed(2) ?? "—"}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center tabular-nums">
                    {d.selisih !== null
                      ? `${d.selisih >= 0 ? "+" : ""}${d.selisih.toFixed(2)}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1.5 text-[10px] text-slate-500">
            Arti simbol: <strong>·</strong> tidak ditanyakan pada kelompok •{" "}
            <strong>N/O</strong> seluruhnya tidak dapat mengamati •{" "}
            <strong>–</strong> kelompok opsional kosong •{" "}
            <strong>kosong</strong> belum ada pengisi • <strong>(n?)</strong>{" "}
            jumlah butir ditandai ragu.
          </p>
        </section>

        {/* Kekuatan Tersembunyi vs Titik Buta */}
        <section className="mb-5 grid grid-cols-2 gap-3 break-inside-avoid">
          <div className="rounded-lg border p-3">
            <h3 className="text-[11px] font-bold text-emerald-700">
              Kekuatan Tersembunyi (Diri &lt; 360°)
            </h3>
            {hc.kekuatan_tersembunyi.length === 0 ? (
              <p className="mt-1 text-[11px] text-slate-500">Tidak ada.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[11px]">
                {hc.kekuatan_tersembunyi.map((k) => (
                  <li key={k.dimensi_id} className="flex justify-between gap-2">
                    <span>
                      <strong>{k.kode}</strong> {k.nama}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {k.selisih.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-lg border p-3">
            <h3 className="text-[11px] font-bold text-amber-700">
              Titik Buta (Diri &gt; 360°)
            </h3>
            {hc.titik_buta.length === 0 ? (
              <p className="mt-1 text-[11px] text-slate-500">Tidak ada.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[11px]">
                {hc.titik_buta.map((k) => (
                  <li key={k.dimensi_id} className="flex justify-between gap-2">
                    <span>
                      <strong>{k.kode}</strong> {k.nama}
                    </span>
                    <span className="font-mono font-semibold text-amber-700">
                      +{k.selisih.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Jawaban Uraian Anonim */}
        <section className="mb-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Jawaban Uraian (Anonim — Hanya Label Kelompok)
          </h2>
          {hc.esai.map((e) => (
            <div key={e.terbuka_id} className="break-inside-avoid space-y-1.5">
              <h3 className="text-xs font-bold text-[#2c2d4b]">
                {e.kode}. {e.judul}
              </h3>
              {e.daftar.length === 0 ? (
                <p className="text-[11px] text-slate-500">Belum ada uraian.</p>
              ) : (
                <div className="space-y-1.5">
                  {e.daftar.map((item, i) => (
                    <div
                      key={i}
                      className="rounded border border-slate-200 bg-slate-50/70 p-2.5 text-[11px]"
                    >
                      <span className="font-semibold text-slate-600">
                        [{item.label_kelompok}]
                      </span>{" "}
                      <span className="whitespace-pre-line text-slate-800">
                        {item.teks}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>

        {/* Batas Tafsir */}
        <footer className="border-t pt-3 text-[10px] leading-relaxed text-slate-500">
          <strong>Batas Tafsir:</strong> Laporan 360° ini merekam persepsi
          perilaku kerja dari berbagai sudut pandang untuk keperluan
          pengembangan kompetensi dan kalibrasi HC. Dokumen Versi HC bersifat
          RAHASIA dan tidak untuk dibagikan langsung kepada peserta tanpa
          penyesuaian Versi Peserta.
        </footer>
      </article>
    </>
  );
}
