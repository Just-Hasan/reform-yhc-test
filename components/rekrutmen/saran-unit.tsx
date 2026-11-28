"use client";

/**
 * Saran unit dengan Combobox autocomplete
 */

import { useState, useEffect } from "react";
import { Combobox, ComboboxInput, ComboboxList, ComboboxItem, ComboboxEmpty } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { getUnitSuggestions } from "@/lib/actions/rekrutmen";

interface SaranUnitProps {
  value: string | null;
  onChange: (value: string | null) => void;
  label?: string;
  placeholder?: string;
}

export function SaranUnit({
  value,
  onChange,
  label = "Unit",
  placeholder = "Pilih atau ketik unit...",
}: SaranUnitProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Ambil saran unit saat komponen mount
  useEffect(() => {
    async function loadSuggestions() {
      try {
        const units = await getUnitSuggestions();
        setSuggestions(units);
      } catch (error) {
        console.error("Gagal memuat saran unit:", error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }
    loadSuggestions();
  }, []);

  const handleSelect = (selectedValue: string | null) => {
    onChange(selectedValue);
  };

  // Filter suggestions based on input (case-insensitive)
  const filteredSuggestions = value
    ? suggestions.filter((s) =>
        s.toLowerCase().includes(value.toLowerCase())
      )
    : suggestions;

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Combobox
        value={value ?? ""}
        onValueChange={handleSelect}
        items={suggestions}
      >
        <ComboboxInput
          className="w-full"
          placeholder={loading ? "Memuat..." : placeholder}
        />
        <ComboboxList>
          {filteredSuggestions.length === 0 && value ? (
            <ComboboxEmpty>Tidak ada hasil</ComboboxEmpty>
          ) : (
            filteredSuggestions.map((s) => (
              <ComboboxItem key={s} value={s}>
                {s}
              </ComboboxItem>
            ))
          )}
        </ComboboxList>
      </Combobox>
    </Field>
  );
}
