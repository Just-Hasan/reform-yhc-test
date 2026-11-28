/**
 * Form pencarian dan filter untuk halaman daftar lowongan.
 */

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X } from "lucide-react";

interface FormPencarianProps {
  jenisList: string[];
  modelList: string[];
  labelJenis: Record<string, string>;
  labelModel: Record<string, string>;
}

export function FormPencarian({
  jenisList,
  modelList,
  labelJenis,
  labelModel,
}: FormPencarianProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [pencarian, setPencarian] = useState(searchParams.get("q") ?? "");
  const [jenis, setJenis] = useState(searchParams.get("jenis") ?? "");
  const [model, setModel] = useState(searchParams.get("model") ?? "");

  function handleSearch() {
    const params = new URLSearchParams();
    if (pencarian) params.set("q", pencarian);
    if (jenis) params.set("jenis", jenis);
    if (model) params.set("model", model);

    startTransition(() => {
      router.push(`/karir?${params.toString()}`);
    });
  }

  function handleClear() {
    setPencarian("");
    setJenis("");
    setModel("");
    startTransition(() => {
      router.push("/karir");
    });
  }

  const hasFilters = pencarian || jenis || model;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Input Pencarian */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari posisi..."
            value={pencarian}
            onChange={(e) => setPencarian(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-10"
          />
        </div>

        {/* Filter Jenis Kontrak */}
        <Select value={jenis} onValueChange={(v) => setJenis(v ?? "")}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Jenis Kontrak" />
          </SelectTrigger>
          <SelectContent>
            {jenisList.map((j) => (
              <SelectItem key={j} value={j}>
                {labelJenis[j] ?? j}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Filter Model Kerja */}
        <Select value={model} onValueChange={(v) => setModel(v ?? "")}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Model Kerja" />
          </SelectTrigger>
          <SelectContent>
            {modelList.map((m) => (
              <SelectItem key={m} value={m}>
                {labelModel[m] ?? m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Tombol Cari */}
        <Button onClick={handleSearch} disabled={isPending}>
          {isPending ? "Mencari..." : "Cari"}
        </Button>

        {/* Tombol Clear */}
        {hasFilters && (
          <Button variant="ghost" onClick={handleClear} disabled={isPending}>
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
