import { notFound } from "next/navigation";
import { ToolbarCetak } from "@/components/features/kinerja-360/cetak/toolbar-cetak";
import { ambilDataLaporanPeserta360 } from "@/lib/360/queries";

/**
 * Laporan 360° Versi Peserta (A4 Portrait).
 * Data diambil eksklusif dari `buildParticipantReportDTO`:
 * - Kelompok `lebur_peserta = true` dilebur menjadi "Atasan & Pengurus"
 * - Kelompok non-lebur dengan penilai < min_anonimitas disamarkan di server
 * - Tidak memuat esai terbuka maupun nama penilai
 */
export default async function CetakLaporanPesertaPage({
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

  const { siklus, peserta, snapshot, versiPeserta } = data;

  return (
    <>
      <style>{`@page { size: A4 portrait; margin: 12mm; }`}</style>
      <ToolbarCetak
        judul={`Laporan 360° Versi Peserta — ${peserta.nama}`}
        subjudul={`${siklus.nama} • Anonimitas Ditegakkan di Server`}
      />

      <article className="mx-auto my-6 max-w-[210mm] bg-white p-8 shadow-sm print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <div className="mb-5 flex items-start justify-between border-b-2 border-[#2c2d4b] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#2c2d4b]">
              Yayasan Hasnur Centre • Human Capital
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Laporan Umpan Balik 360° — Versi Peserta
            </h1>
            <p className="text-xs text-slate-600">{siklus.nama}</p>
          </div>
          <div className="text-right">
            <span className="inline-block rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2c2d4b]">
              UNTUK PESERTA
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

        {/* Pita Skala */}
        <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-lg border bg-slate-50 p-2.5 text-[10px] sm:grid-cols-6">
          {snapshot.jangkar.map((j) => (
            <div key={j.nilai} className="rounded bg-white p-1.5 ring-1 ring-slate-200">
              <strong className="font-mono text-[#2c2d4b]">{j.nilai}</strong>{" "}
              {j.label}
            </div>
          ))}
        </div>

        {/* 3 Skor Utama */}
        <div className="mb-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg border border-[#2c2d4b]/25 bg-[#2c2d4b]/5 p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Skor 360° (Penilaian Orang Lain)
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#2c2d4b]">
              {versiPeserta.skor_360?.toFixed(2) ?? "—"}
            </p>
            <p className="text-[10px] text-slate-500">
              {versiPeserta.jumlah_pengisi_orang_lain} pengisi
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Penilaian Diri
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-800">
              {versiPeserta.skor_diri?.toFixed(2) ?? "—"}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-[10px] font-semibold uppercase text-slate-600">
              Selisih (Diri − 360°)
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-800">
              {versiPeserta.selisih_total !== null
                ? `${versiPeserta.selisih_total >= 0 ? "+" : ""}${versiPeserta.selisih_total.toFixed(2)}`
                : "—"}
            </p>
          </div>
        </div>

        {/* Matriks Versi Peserta */}
        <section className="mb-5">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            Ringkasan Skor per Dimensi & Kelompok Penilai
          </h2>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#2c2d4b] text-white">
                <th className="border border-slate-300 px-2 py-1.5 text-left">
                  Dimensi
                </th>
                {versiPeserta.kolom_kelompok.map((k) => (
                  <th
                    key={k.kunci}
                    className="border border-slate-300 px-2 py-1.5 text-center"
                  >
                    {k.label}
                  </th>
                ))}
                <th className="border border-slate-300 bg-slate-800 px-2 py-1.5 text-center">
                  Skor 360°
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
              {versiPeserta.dimensi.map((d, idx) => (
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
                  {versiPeserta.kolom_kelompok.map((k) => {
                    const cell = d.sel[k.kunci];
                    let teks = "—";
                    if (cell?.status === "disamarkan") teks = "Disamarkan*";
                    else if (cell?.status === "dinilai" && cell.skor !== null)
                      teks = cell.skor.toFixed(2);
                    else if (cell?.status === "tidak_ditanyakan") teks = "·";
                    else if (cell?.status === "semua_no") teks = "N/O";
                    return (
                      <td
                        key={k.kunci}
                        className="border border-slate-200 px-2 py-1.5 text-center tabular-nums"
                      >
                        {teks}
                      </td>
                    );
                  })}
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
            *Kelompok dengan jumlah pengisi di bawah ambang anonimitas (
            {versiPeserta.min_anonimitas} orang) disamarkan secara otomatis
            untuk menjaga kerahasiaan penilai, namun nilainya tetap dihitung di
            Skor 360° keseluruhan.
          </p>
        </section>

        {/* Gap Analysis */}
        <section className="mb-5 grid grid-cols-2 gap-3 break-inside-avoid">
          <div className="rounded-lg border p-3">
            <h3 className="text-[11px] font-bold text-emerald-700">
              Kekuatan Tersembunyi (Diapresiasi Rekan Lebih Tinggi)
            </h3>
            <ul className="mt-1.5 space-y-1 text-[11px]">
              {versiPeserta.kekuatan_tersembunyi.length === 0 ? (
                <li className="text-slate-500">Tidak ada.</li>
              ) : (
                versiPeserta.kekuatan_tersembunyi.map((k) => (
                  <li key={k.dimensi_id} className="flex justify-between">
                    <span>
                      <strong>{k.kode}</strong> {k.nama}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {k.selisih.toFixed(2)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
          <div className="rounded-lg border p-3">
            <h3 className="text-[11px] font-bold text-amber-700">
              Area Kalibrasi Persepsi (Diri Lebih Tinggi dari Rekan)
            </h3>
            <ul className="mt-1.5 space-y-1 text-[11px]">
              {versiPeserta.titik_buta.length === 0 ? (
                <li className="text-slate-500">Tidak ada.</li>
              ) : (
                versiPeserta.titik_buta.map((k) => (
                  <li key={k.dimensi_id} className="flex justify-between">
                    <span>
                      <strong>{k.kode}</strong> {k.nama}
                    </span>
                    <span className="font-mono font-semibold text-amber-700">
                      +{k.selisih.toFixed(2)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>

        <footer className="border-t pt-3 text-[10px] leading-relaxed text-slate-500">
          Gunakan laporan ini sebagai bahan refleksi pengembangan diri bersama
          atasan atau tim Human Capital. Untuk menjaga kerahasiaan penilai,
          laporan versi peserta tidak mencantumkan identitas maupun komentar
          uraian individu.
        </footer>
      </article>
    </>
  );
}
