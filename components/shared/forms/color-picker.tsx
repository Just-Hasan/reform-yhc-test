"use client";

/**
 * Color Picker component untuk memilih warna kategori
 */

import * as React from "react";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckIcon } from "lucide-react";

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

const PRESET_COLORS = [
  // Slate/Grays
  "#64748b", // slate-500
  "#475569", // slate-600
  "#334155", // slate-700
  "#1e293b", // slate-800
  // Stone
  "#78716c", // stone-500
  "#57534e", // stone-600
  "#44403c", // stone-700
  // Red
  "#ef4444", // red-500
  "#dc2626", // red-600
  "#b91c1c", // red-700
  // Orange
  "#f97316", // orange-500
  "#ea580c", // orange-600
  "#c2410c", // orange-700
  // Amber
  "#f59e0b", // amber-500
  "#d97706", // amber-600
  "#b45309", // amber-700
  // Yellow
  "#eab308", // yellow-500
  "#ca8a04", // yellow-600
  "#a16207", // yellow-700
  // Lime
  "#84cc16", // lime-500
  "#65a30d", // lime-600
  "#4d7c0f", // lime-700
  // Green
  "#22c55e", // green-500
  "#16a34a", // green-600
  "#15803d", // green-700
  // Emerald
  "#10b981", // emerald-500
  "#059669", // emerald-600
  "#047857", // emerald-700
  // Teal
  "#14b8a6", // teal-500
  "#0d9488", // teal-600
  "#0f766e", // teal-700
  // Cyan
  "#06b6d4", // cyan-500
  "#0891b2", // cyan-600
  "#0e7490", // cyan-700
  // Sky
  "#0ea5e9", // sky-500
  "#0284c7", // sky-600
  "#0369a1", // sky-700
  // Blue
  "#3b82f6", // blue-500
  "#2563eb", // blue-600
  "#1d4ed8", // blue-700
  // Indigo
  "#6366f1", // indigo-500
  "#4f46e5", // indigo-600
  "#4338ca", // indigo-700
  // Violet
  "#8b5cf6", // violet-500
  "#7c3aed", // violet-600
  "#6d28d9", // violet-700
  // Purple
  "#a855f7", // purple-500
  "#9333ea", // purple-600
  "#7e22ce", // purple-700
  // Fuchsia
  "#d946ef", // fuchsia-500
  "#c026d3", // fuchsia-600
  "#a21caf", // fuchsia-700
  // Pink
  "#ec4899", // pink-500
  "#db2777", // pink-600
  "#be185d", // pink-700
  // Rose
  "#f43f5e", // rose-500
  "#e11d48", // rose-600
  "#be123c", // rose-700
];

export function ColorPicker({ value, onChange, className }: ColorPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [customColor, setCustomColor] = React.useState(value);

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newColor = e.target.value;
    setCustomColor(newColor);
    onChange(newColor);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" role="combobox" className={cn("w-full justify-start gap-2", className)}>
            <div
              className="h-5 w-5 rounded-md border"
              style={{ backgroundColor: value }}
            />
            <span className="text-sm">{value}</span>
          </Button>
        }
      />
      <PopoverContent className="w-[280px] p-3" align="start">
        <div className="space-y-3">
          {/* Preset Colors */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Warna Preset
            </p>
            <div className="grid grid-cols-8 gap-1">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cn(
                    "h-6 w-6 rounded-md border transition-all hover:scale-110",
                    value === color && "ring-2 ring-primary ring-offset-2"
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() => {
                    onChange(color);
                    setCustomColor(color);
                  }}
                >
                  {value === color && (
                    <CheckIcon className="h-4 w-4 text-white drop-shadow-md mx-auto" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Color Input */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Warna Custom
            </p>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customColor}
                onChange={handleCustomColorChange}
                className="h-8 w-8 cursor-pointer rounded border bg-transparent"
              />
              <Input
                type="text"
                value={customColor}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomColor(val);
                  if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
                    onChange(val);
                  }
                }}
                placeholder="#000000"
                className="flex-1 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
