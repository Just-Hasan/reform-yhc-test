import { notFound } from "next/navigation";
import { ToolbarCetak } from "@/components/features/kinerja-360/cetak/toolbar-cetak";
import {
  ambilDataLaporanPeserta360,
  pastikanAksesAdmin360,
  pastikanAuditAksesRinci360,
} from "@/lib/360/queries";

/**
 * Laporan Rinci per Penilai (A4 Landscape) — SANGAT RAHASIA.
 * Setiap pembukaan halaman langsung juga dicatat di audit_360 bila belum dicatat dalam 60 detik terakhir.
 */
export default async function CetakRinciPenilaiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pesertaId?: string }>;
}) {
  const { id } = await params;
  const { pesertaId } = await searchParams;
  if (!pesertaId) notFound();

  const [akses, data] = await Promise.all([
    pastikanAksesAdmin360(),
    ambilDataLaporanPeserta360(id, pesertaId),
  ]);
  if (!akses || !data) notFound();

  await pastikanAuditAksesRinci360({
    siklusId: id,
    aktorId: akses.id,
    pesertaId: data.peserta.id,
    pesertaNama: data.peserta.nama,
  });

  const { siklus, peserta, rinciPenilai } = data;

  return (
    <>
      <style>{`@page { size: A4 landscape; margin: 10mm; }`}</style>
      <ToolbarCetak
        judul={`Laporan Rinci per Penilai — ${peserta.nama}`}
        subjudul="SANGAT RAHASIA • Akses Tercatat di Log Audit"
      />

      <article className="mx-auto my-6 max-w-[297mm] bg-white p-7 shadow-sm print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <div className="mb-4 rounded-lg border-2 border-red-600 bg-red-50 p-3 text-xs text-red-900">
          <strong>PERINGATAN KERAHASIAAN TINGKAT TINGGI:</strong> Dokumen ini
          memuat identitas dan skor individual setiap penilai. DILARANG KERAS
          membagikan, meneruskan, atau memperlihatkan dokumen ini kepada peserta
          yang dinilai.
        </div>

        <div className="mb-4 flex items-baseline justify-between border-b pb-3">
          <div>
            <h1 className="text-lg font-bold">
              Rincian Skor per Penilai — {peserta.nama}
            </h1>
            <p className="text-xs text-slate-600">
              {siklus.nama} • {peserta.jabatan ?? "Peserta"}
              {peserta.unit_nama ? ` • ${peserta.unit_nama}` : ""}
            </p>
          </div>
          <p className="text-xs text-slate-500">
            Total pengisi terkirim: {rinciPenilai.penilai.length} orang
          </p>
        </div>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                Penilai & Email
              </th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">
                Kelompok
              </th>
              {rinciPenilai.dimensi.map((d) => (
                <th
                  key={d.id}
                  className="border border-slate-300 px-1.5 py-1.5 text-center font-mono"
                >
                  {d.kode}
                </th>
              ))}
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                Rata²
              </th>
              <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                Ragu / N/O
              </th>
            </tr>
          </thead>
          <tbody>
            {rinciPenilai.penilai.map((p, idx) => (
              <tr
                key={p.penugasan_id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-200 px-2 py-1.5">
                  <div className="font-semibold">{p.nama}</div>
                  <div className="text-[9px] text-slate-500">{p.email}</div>
                  {p.straight_lining && (
                    <span className="text-[9px] font-bold text-red-600">
                      [Indikasi Straight-lining]
                    </span>
                  )}
                </td>
                <td className="border border-slate-200 px-2 py-1.5">
                  {p.label_kelompok}
                </td>
                {rinciPenilai.dimensi.map((d) => {
                  const s = p.skor_per_dimensi[d.id];
                  return (
                    <td
                      key={d.id}
                      className="border border-slate-200 px-1.5 py-1.5 text-center tabular-nums"
                    >
                      {s !== null && s !== undefined ? s.toFixed(2) : "—"}
                    </td>
                  );
                })}
                <td className="border border-slate-200 bg-slate-100 px-1.5 py-1.5 text-center font-bold tabular-nums">
                  {p.skor_keseluruhan?.toFixed(2) ?? "—"}
                </td>
                <td className="border border-slate-200 px-1.5 py-1.5 text-center tabular-nums">
                  {p.jumlah_ragu} ({p.persen_ragu}%) / {p.jumlah_no}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </>
  );
}
