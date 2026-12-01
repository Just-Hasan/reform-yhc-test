"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Input kata sandi dengan tombol tampilkan/sembunyikan.
 */
export function InputKataSandi({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const [tampil, setTampil] = useState(false);

  return (
    <div className="relative">
      <Input
        type={tampil ? "text" : "password"}
        className={cn("pr-11", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setTampil((v) => !v)}
        aria-label={tampil ? "Sembunyikan password" : "Tampilkan password"}
        aria-pressed={tampil}
        className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {tampil ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}
