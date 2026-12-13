"use client";

/**
 * Skala skor 1-10 (E5: 0-10) memakai ToggleGroup.
 * Menyediakan opsi eksplisit "Tidak menjawab" (nilai null).
 */

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const NILAI_TIDAK_MENJAWAB = "__tidak_menjawab__";

interface ScoreScaleProps {
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  disabled?: boolean;
  idPrefix: string;
}

export function ScoreScale({
  value,
  onChange,
  min,
  max,
  disabled,
  idPrefix,
}: ScoreScaleProps) {
  const angka = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  const selected = value === null ? [] : [String(value)];

  return (
    <ToggleGroup
      value={selected}
      onValueChange={(group) => {
        const baru = group[0];
        if (!baru || baru === NILAI_TIDAK_MENJAWAB) {
          onChange(null);
          return;
        }
        onChange(Number(baru));
      }}
      disabled={disabled}
      className="flex flex-wrap gap-2"
    >
      {angka.map((n) => (
        <ToggleGroupItem
          key={n}
          value={String(n)}
          id={`${idPrefix}-${n}`}
          aria-label={`Skor ${n}`}
          className="h-11 min-w-11 shrink-0 data-pressed:bg-primary data-pressed:text-primary-foreground"
        >
          {n}
        </ToggleGroupItem>
      ))}

      <ToggleGroupItem
        value={NILAI_TIDAK_MENJAWAB}
        id={`${idPrefix}-none`}
        aria-label="Tidak menjawab"
        className="h-11 shrink-0 px-3 data-pressed:bg-muted data-pressed:text-foreground"
      >
        Tidak menjawab
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
