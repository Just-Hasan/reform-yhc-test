import { notFound } from "next/navigation";
import { ToolbarCetak } from "@/components/features/kinerja-360/cetak/toolbar-cetak";
import { ambilDataSlideSiklus360 } from "@/lib/360/queries";

function kelasHeatmap(skor: number | null): string {
  if (skor === null) return "bg-slate-100 text-slate-400";
  if (skor < 3.0) return "bg-red-100 text-red-900 font-bold";
  if (skor < 4.0) return "bg-orange-100 text-orange-900 font-semibold";
  if (skor < 4.5) return "bg-sky-100 text-sky-900 font-semibold";
  return "bg-emerald-100 text-emerald-900 font-bold";
}

/**
 * Slide Ringkasan 360° (3 Halaman 16:9 Landscape).
 * @page { size: 280mm 157mm; margin: 0; }
 */
export default async function CetakSlideSiklusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await ambilDataSlideSiklus360(id);
  if (!data) notFound();

  const { siklus, snapshot, slide } = data;

  return (
    <>
      <style>{`
        @page { size: 280mm 157mm; margin: 0; }
        .halaman-slide {
          width: 280mm;
          min-height: 157mm;
          padding: 12mm 14mm;
          box-sizing: border-box;
          page-break-after: always;
          break-after: page;
        }
        .halaman-slide:last-child {
          page-break-after: auto;
          break-after: auto;
        }
      `}</style>

      <ToolbarCetak
        judul={`Slide Ringkasan 360° (3 Halaman 16:9) — ${siklus.nama}`}
        subjudul="Atur skala cetak 100% dan aktifkan Background Graphics saat simpan ke PDF"
      />

      <div className="flex flex-col items-center gap-6 py-6 print:gap-0 print:py-0">
        {/* ================================================================
            SLIDE 1: POTRET KELOMPOK (URUT ALFABETIS, BUKAN PERINGKAT)
           ================================================================ */}
        <section className="halaman-slide flex flex-col justify-between bg-white shadow-md print:shadow-none">
          <div>
            <div className="flex items-start justify-between border-b-2 border-[#2c2d4b] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#2c2d4b]">
                  Slide 1 / 3 • Potret Kelompok (Diurutkan Alfabetis, Bukan
                  Peringkat)
                </p>
                <h1 className="text-xl font-extrabold text-slate-900">
                  {siklus.nama}
                </h1>
              </div>
              <div className="flex gap-1 text-[9px]">
                {snapshot.jangkar.map((j) => (
                  <div
                    key={j.nilai}
                    className="rounded border bg-slate-50 px-1.5 py-1"
                  >
                    <strong className="text-[#2c2d4b]">{j.nilai}</strong>{" "}
                    {j.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Kartu Skor per Peserta (Alfabetis) */}
            <div className="mt-4 grid grid-cols-4 gap-3">
              {slide.peserta.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                >
                  <p className="truncate text-xs font-bold text-slate-900">
                    {p.nama}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {p.unit_nama ?? p.jabatan ?? "Peserta"}
                  </p>
                  <div className="mt-2 flex items-baseline justify-between border-t pt-2">
                    <div>
                      <p className="text-[9px] text-slate-500">
                        Skor 360° · penilaian orang lain
                      </p>
                      <p className="text-xl font-extrabold text-[#2c2d4b] tabular-nums">
                        {p.skor_360?.toFixed(2) ?? "—"}
                      </p>
                    </div>
                    <div className="text-right text-[10px] tabular-nums">
                      <p className="text-slate-600">
                        Diri: <strong>{p.skor_diri?.toFixed(2) ?? "—"}</strong>
                      </p>
                      <p className="text-slate-500">
                        Selisih:{" "}
                        <strong>
                          {p.selisih !== null
                            ? `${p.selisih >= 0 ? "+" : ""}${p.selisih.toFixed(2)}`
                            : "—"}
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kotak Tiga Dimensi Terendah pada Kelompok Ini */}
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Tiga Dimensi Terendah pada Kelompok Ini (Sistemik: ≥ 2 orang di
              bawah 4,00)
            </p>
            {slide.tiga_dimensi_terendah_kelompok.length === 0 ? (
              <p className="mt-1 text-xs text-amber-800">
                Tidak ada dimensi sistemik dengan ≥ 2 peserta di bawah 4,00.
              </p>
            ) : (
              <div className="mt-2 grid grid-cols-3 gap-3">
                {slide.tiga_dimensi_terendah_kelompok.map((d) => (
                  <div
                    key={d.dimensi_id}
                    className="rounded-lg bg-white p-2.5 ring-1 ring-amber-200"
                  >
                    <p className="text-xs font-bold text-slate-900">
                      <span className="font-mono text-[#2c2d4b]">{d.kode}</span>{" "}
                      {d.nama}
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Rata-rata <strong>{d.rata_rata.toFixed(2)}</strong> •{" "}
                      {d.jumlah_dibawah_4} peserta &lt; 4,00
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ================================================================
            SLIDE 2: PETA DIMENSI BERDAMPINGAN (HEATMAP)
           ================================================================ */}
        <section className="halaman-slide flex flex-col justify-between bg-white shadow-md print:shadow-none">
          <div>
            <div className="flex items-center justify-between border-b-2 border-[#2c2d4b] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#2c2d4b]">
                  Slide 2 / 3 • Peta Dimensi Berdampingan (Heatmap Skor 360°)
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {siklus.nama}
                </h2>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="rounded bg-red-100 px-2 py-0.5 font-semibold text-red-900">
                  &lt; 3,00
                </span>
                <span className="rounded bg-orange-100 px-2 py-0.5 font-semibold text-orange-900">
                  3,00–3,99
                </span>
                <span className="rounded bg-sky-100 px-2 py-0.5 font-semibold text-sky-900">
                  4,00–4,49
                </span>
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                  ≥ 4,50
                </span>
              </div>
            </div>

            <table className="mt-4 w-full border-collapse text-[10px]">
              <thead>
                <tr className="bg-[#2c2d4b] text-white">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">
                    Dimensi
                  </th>
                  {slide.peserta.map((p) => (
                    <th
                      key={p.id}
                      className="border border-slate-300 px-2 py-1.5 text-center"
                    >
                      {p.nama}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slide.dimensi.map((d) => (
                  <tr key={d.id}>
                    <td className="border border-slate-200 px-2 py-1.5 font-medium">
                      <strong className="mr-1 font-mono text-[#2c2d4b]">
                        {d.kode}
                      </strong>
                      {d.nama}
                    </td>
                    {slide.peserta.map((p) => {
                      const val = p.skor_per_dimensi[d.id] ?? null;
                      return (
                        <td
                          key={p.id}
                          className={`border border-slate-200 px-2 py-1.5 text-center tabular-nums ${kelasHeatmap(val)}`}
                        >
                          {val !== null ? val.toFixed(2) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[10px] text-slate-500">
            Yayasan Hasnur Centre • Peta ini menampilkan skor 360° (penilaian
            orang lain) untuk memetakan kekuatan kolektif dan kebutuhan
            intervensi pengembangan lintas unit.
          </p>
        </section>

        {/* ================================================================
            SLIDE 3: PEMBACAAN TERSTRUKTUR PER PESERTA & RENTANG TERLEBAR
           ================================================================ */}
        <section className="halaman-slide flex flex-col justify-between bg-white shadow-md print:shadow-none">
          <div>
            <div className="flex items-start justify-between border-b-2 border-[#2c2d4b] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#2c2d4b]">
                  Slide 3 / 3 • Pembacaan Terstruktur Per Peserta (Berbasis
                  Dimensi)
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {siklus.nama}
                </h2>
              </div>
              {slide.dimensi_rentang_terlebar && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-right text-[10px]">
                  <p className="font-bold text-[#2c2d4b]">
                    Rentang Terlebar Antar Peserta:{" "}
                    {slide.dimensi_rentang_terlebar.kode} —{" "}
                    {slide.dimensi_rentang_terlebar.nama}
                  </p>
                  <p className="text-slate-600">
                    Min {slide.dimensi_rentang_terlebar.min.toFixed(2)} • Maks{" "}
                    {slide.dimensi_rentang_terlebar.max.toFixed(2)} (Δ{" "}
                    {slide.dimensi_rentang_terlebar.rentang.toFixed(2)})
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {slide.narasi_peserta.map((n) => (
                <div
                  key={n.peserta_id}
                  className="rounded-xl border border-slate-200 p-3 text-[11px]"
                >
                  <div className="flex items-center justify-between border-b pb-1.5">
                    <div>
                      <span className="font-bold text-slate-900">{n.nama}</span>
                      {n.unit_nama && (
                        <span className="ml-1.5 text-[10px] text-slate-500">
                          • {n.unit_nama}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold text-[#2c2d4b]">
                      360°: {n.skor_360?.toFixed(2) ?? "—"}
                    </span>
                  </div>

                  {!n.cukup_data ? (
                    <p className="mt-2 text-[10px] italic text-slate-500">
                      {n.catatan_selisih}
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1 text-[10px] leading-relaxed">
                      <p>
                        <strong className="text-emerald-700">
                          Kekuatan relatif:
                        </strong>{" "}
                        {n.kekuatan_relatif
                          .map((k) => `${k.kode} ${k.nama} (${k.skor.toFixed(2)})`)
                          .join("; ")}
                        .
                      </p>
                      <p>
                        <strong className="text-amber-700">
                          Prioritas pengembangan:
                        </strong>{" "}
                        {n.prioritas_pengembangan
                          .map((k) => `${k.kode} ${k.nama} (${k.skor.toFixed(2)})`)
                          .join("; ")}
                        .
                      </p>
                      <p className="text-slate-600">{n.catatan_selisih}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <p className="text-[10px] text-slate-500">
            Catatan metodologi: Narasi dihasilkan murni dari skor dimensi
            terukur tanpa melabeli sifat/watak pribadi. Peserta dengan kurang
            dari 3 dimensi terukur tidak dinarasikan.
          </p>
        </section>
      </div>
    </>
  );
}
