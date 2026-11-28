/**
 * Panel rekap anonim sesi satu-satu.
 *
 * Komponen ini murni presentational dan boleh dipakai di server component.
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  BUTIR_SKOR,
  buildRecapNarrative,
  formatPersentase,
  formatRata,
  labelKlaster,
  labelSubIsu,
  type RecapResult,
} from "@/lib/sesi-satu-satu";

interface RecapPanelProps {
  recap: RecapResult;
  periode?: string;
}

const LABEL_KELOMPOK_UNIT: Record<string, string> = {};

export function RecapPanel({ recap, periode }: RecapPanelProps) {
  const narasi = buildRecapNarrative(recap, periode);

  if (!recap.tersedia) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Rekap belum tersedia</CardTitle>
          <CardDescription>
            Rekap baru ditampilkan setelah minimal {recap.ambang} sesi selesai.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Saat ini tersedia {recap.total_sesi} sesi selesai. Data agregat
            sengaja tidak ditampilkan agar sesi tidak dapat ditelusuri.
          </p>
          <p className="whitespace-pre-line text-sm">{narasi}</p>
        </CardContent>
      </Card>
    );
  }

  const ringkasan = recap.ringkasan ?? {};

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Narasi rekap</CardTitle>
          <CardDescription>
            Ringkasan otomatis dari {recap.total_sesi} sesi selesai. Tidak ada
            nama, kode sesi, atau unit per sesi yang ditampilkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-line text-sm leading-relaxed">
            {narasi}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Statistik
          judul="Rata-rata kepuasan"
          nilai={formatRata(ringkasan.rata_kepuasan)}
        />
        <Statistik
          judul="Rata-rata keterlibatan"
          nilai={formatRata(ringkasan.rata_keterlibatan)}
        />
        <Statistik
          judul="Rata-rata aspek kerja"
          nilai={formatRata(ringkasan.rata_aspek_kerja)}
        />
        <Statistik
          judul="Isu urgensi U1"
          nilai={String(ringkasan.jumlah_isu_u1 ?? 0)}
        />
      </div>

      {(recap.skor ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Rata-rata skor</CardTitle>
            <CardDescription>
              Hanya butir dengan minimal {recap.ambang} jawaban yang
              ditampilkan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Butir</TableHead>
                  <TableHead>Uraian</TableHead>
                  <TableHead className="text-right">Rata-rata</TableHead>
                  <TableHead className="text-right">Di bawah ambang</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(recap.skor ?? []).map((item) => {
                  const butir = BUTIR_SKOR.find((b) => b.code === item.butir);
                  return (
                    <TableRow key={item.butir}>
                      <TableCell className="font-medium">{item.butir}</TableCell>
                      <TableCell>{butir?.label ?? "-"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatRata(item.rata)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.persen_di_bawah_ambang !== undefined
                          ? formatPersentase(item.persen_di_bawah_ambang)
                          : "-"}
                        {item.persen_di_bawah_ambang !== undefined ? "%" : ""}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {(recap.kelompok_unit ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Per kelompok unit</CardTitle>
            <CardDescription>
              Kelompok unit di bawah ambang tidak dirinci.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kelompok</TableHead>
                  <TableHead className="text-right">Jumlah sesi</TableHead>
                  <TableHead className="text-right">Kepuasan</TableHead>
                  <TableHead className="text-right">Keterlibatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(recap.kelompok_unit ?? []).map((item) => (
                  <TableRow key={item.kelompok}>
                    <TableCell>
                      {LABEL_KELOMPOK_UNIT[item.kelompok] ?? item.kelompok}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.jumlah_sesi ?? "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRata(item.rata_kepuasan)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRata(item.rata_keterlibatan)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {(recap.klaster_isu ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Klaster isu</CardTitle>
            <CardDescription>
              Hanya klaster dengan minimal {recap.ambang} sesi yang
              ditampilkan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {(recap.klaster_isu ?? []).map((item) => (
                <li key={item.klaster} className="flex items-center gap-2">
                  <Badge label={item.klaster} />
                  <span>{labelKlaster(item.klaster)}</span>
                  <span className="text-muted-foreground">
                    ({item.jumlah_sesi} sesi)
                  </span>
                </li>
              ))}
            </ul>

            {(recap.sub_isu ?? []).length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {(recap.sub_isu ?? []).map((item) => (
                  <li key={item.sub_isu}>
                    {item.sub_isu} · {labelSubIsu(item.sub_isu)} ({item.jumlah_sesi}{" "}
                    sesi)
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {(recap.nilai_yhc ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Nilai YHC</CardTitle>
            <CardDescription>
              Nilai yang dipilih minimal {recap.ambang} sesi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slot</TableHead>
                  <TableHead>Nilai</TableHead>
                  <TableHead className="text-right">Jumlah sesi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(recap.nilai_yhc ?? []).map((item) => (
                  <TableRow key={`${item.slot}-${item.nilai}`}>
                    <TableCell>{item.slot.toUpperCase()}</TableCell>
                    <TableCell>{item.nilai}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.jumlah}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Statistik({ judul, nilai }: { judul: string; nilai: string }) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <p className="text-sm text-muted-foreground">{judul}</p>
        <p className="text-2xl font-semibold tabular-nums">{nilai}</p>
      </CardContent>
    </Card>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
      {label}
    </span>
  );
}
