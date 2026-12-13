"use client";

/**
 * Pesan galat validasi per field.
 *
 * `FieldError` milik shadcn hanya menerima bentuk objek, sedangkan galat
 * dari server action berupa string. Komponen ini menjembataninya.
 */

interface PesanGalatProps {
  pesan?: string;
}

export function PesanGalat({ pesan }: PesanGalatProps) {
  if (!pesan) return null;

  return (
    <p role="alert" className="text-sm font-normal text-destructive">
      {pesan}
    </p>
  );
}
