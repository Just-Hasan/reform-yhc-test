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
import { Loader2, Search, X } from "lucide-react";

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
  const [jenis, setJenis] = useState<string | null>(
    searchParams.get("jenis") || null
  );
  const [model, setModel] = useState<string | null>(
    searchParams.get("model") || null
  );

  const itemJenis = jenisList.map((j) => ({ value: j, label: labelJenis[j] ?? j }));
  const itemModel = modelList.map((m) => ({ value: m, label: labelModel[m] ?? m }));

  function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (pencarian.trim()) params.set("q", pencarian.trim());
    if (jenis) params.set("jenis", jenis);
    if (model) params.set("model", model);

    startTransition(() => {
      router.push(`/karir?${params.toString()}`);
    });
  }

  function handleClear() {
    setPencarian("");
    setJenis(null);
    setModel(null);
    startTransition(() => {
      router.push("/karir");
    });
  }

  const hasFilters = Boolean(pencarian || jenis || model);

  return (
    <form
      role="search"
      onSubmit={handleSearch}
      className="flex flex-col gap-2 lg:flex-row"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Cari posisi"
          placeholder="Cari posisi, misalnya Guru Matematika"
          value={pencarian}
          onChange={(e) => setPencarian(e.target.value)}
          className="h-11 rounded-xl pl-10 text-base md:text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 lg:flex">
        <Select
          items={itemJenis}
          value={jenis}
          onValueChange={(v) => setJenis((v as string | null) ?? null)}
        >
          <SelectTrigger
            aria-label="Jenis kontrak"
            className="h-11! w-full rounded-xl lg:w-44"
          >
            <SelectValue placeholder="Semua kontrak" />
          </SelectTrigger>
          <SelectContent>
            {itemJenis.map((j) => (
              <SelectItem key={j.value} value={j.value}>
                {j.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={itemModel}
          value={model}
          onValueChange={(v) => setModel((v as string | null) ?? null)}
        >
          <SelectTrigger
            aria-label="Model kerja"
            className="h-11! w-full rounded-xl lg:w-44"
          >
            <SelectValue placeholder="Semua model kerja" />
          </SelectTrigger>
          <SelectContent>
            {itemModel.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={isPending}
          className="h-11 flex-1 rounded-xl px-6 text-sm lg:flex-none"
        >
          {isPending ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Search />
          )}
          Cari
        </Button>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            onClick={handleClear}
            disabled={isPending}
            aria-label="Hapus pencarian dan filter"
            className="h-11 rounded-xl px-3"
          >
            <X />
            <span className="lg:sr-only">Hapus</span>
          </Button>
        )}
      </div>
    </form>
  );
}
