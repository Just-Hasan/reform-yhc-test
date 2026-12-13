"use client";

/**
 * Komponen multi-select untuk memilih kategori
 */

import { useState } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";

interface Kategori {
  id: number;
  nama: string;
}

interface MultiSelectKategoriProps {
  kategori: Kategori[];
  selected: number[];
  onChange: (selected: number[]) => void;
  label?: string;
}

export function MultiSelectKategori({
  kategori,
  selected,
  onChange,
  label = "Kategori",
}: MultiSelectKategoriProps) {
  const [open, setOpen] = useState(false);

  function toggleKategori(id: number) {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  const selectedNames = kategori
    .filter((k) => selected.includes(k.id))
    .map((k) => k.nama);

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              role="combobox"
              className={cn(
                "w-full justify-start text-left font-normal",
                selected.length === 0 && "text-muted-foreground"
              )}
            />
          }
        >
          {selected.length === 0
            ? "Pilih kategori..."
            : selectedNames.join(", ")}
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <div className="p-2 space-y-2">
            {kategori.length === 0 ? (
              <p className="text-sm text-muted-foreground p-2">
                Tidak ada kategori
              </p>
            ) : (
              kategori.map((k) => (
                <label
                  key={k.id}
                  className="flex items-center gap-2 cursor-pointer hover:bg-muted p-2 rounded-md"
                >
                  <Checkbox
                    checked={selected.includes(k.id)}
                    onCheckedChange={() => toggleKategori(k.id)}
                  />
                  <span className="text-sm">{k.nama}</span>
                </label>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
