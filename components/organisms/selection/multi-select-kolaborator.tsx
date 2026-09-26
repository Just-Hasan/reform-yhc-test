"use client";

/**
 * Komponen multi-select untuk memilih kolaborator (pengguna)
 */

import { useState } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Field, FieldLabel } from "@/components/ui/field";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface Pengguna {
  id: string;
  nama: string;
}

interface MultiSelectKolaboratorProps {
  pengguna: Pengguna[];
  selected: string[];
  onChange: (selected: string[]) => void;
  label?: string;
  excludeIds?: string[];
}

export function MultiSelectKolaborator({
  pengguna,
  selected,
  onChange,
  label = "Kolaborator",
  excludeIds = [],
}: MultiSelectKolaboratorProps) {
  const [open, setOpen] = useState(false);

  const availableUsers = pengguna.filter((u) => !excludeIds.includes(u.id));

  function toggleUser(id: string) {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  const selectedUsers = pengguna.filter((u) => selected.includes(u.id));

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
            ? "Tambahkan kolaborator..."
            : `${selected.length} kolaborator dipilih`}
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <div className="p-2 space-y-2">
            {availableUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground p-2">
                Tidak ada pengguna lain
              </p>
            ) : (
              availableUsers.map((u) => {
                const initial = u.nama?.charAt(0)?.toUpperCase() ?? "U";
                return (
                  <label
                    key={u.id}
                    className="flex items-center gap-2 cursor-pointer hover:bg-muted p-2 rounded-md"
                  >
                    <Checkbox
                      checked={selected.includes(u.id)}
                      onCheckedChange={() => toggleUser(u.id)}
                    />
                    <Avatar className="size-6">
                      <AvatarFallback className="text-xs">{initial}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm flex-1">{u.nama}</span>
                    {selected.includes(u.id) && (
                      <Check className="size-4 text-primary" />
                    )}
                  </label>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {selectedUsers.map((u) => {
            const initial = u.nama?.charAt(0)?.toUpperCase() ?? "U";
            return (
              <div
                key={u.id}
                className="flex items-center gap-1 bg-muted rounded-full pl-1 pr-2 py-1 text-xs"
              >
                <Avatar className="size-5">
                  <AvatarFallback className="text-[10px]">{initial}</AvatarFallback>
                </Avatar>
                <span>{u.nama}</span>
              </div>
            );
          })}
        </div>
      )}
    </Field>
  );
}
