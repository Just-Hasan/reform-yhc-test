"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { hapusFotoProfil, unggahFotoProfil } from "@/lib/actions/profil";

interface PengaturanFotoProfilProps {
  nama: string;
  peran: string;
  avatarUrlAwal: string | null;
}

export function PengaturanFotoProfil({
  nama,
  peran,
  avatarUrlAwal,
}: PengaturanFotoProfilProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(avatarUrlAwal);
  const [isPending, startTransition] = useTransition();

  const initial = nama.charAt(0)?.toUpperCase() ?? "U";

  const handlePilihFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format foto harus JPG, PNG, atau WebP.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 2 MB.");
      e.target.value = "";
      return;
    }

    const previewLokal = URL.createObjectURL(file);
    const sebelumnya = avatarUrl;
    setAvatarUrl(previewLokal);

    const formData = new FormData();
    formData.set("foto", file);

    startTransition(async () => {
      const hasil = await unggahFotoProfil(formData);
      URL.revokeObjectURL(previewLokal);

      if (!hasil.berhasil || !hasil.data) {
        setAvatarUrl(sebelumnya);
        toast.error(hasil.berhasil ? "Gagal mengunggah foto." : hasil.galat);
        return;
      }

      setAvatarUrl(hasil.data.avatarUrl);
      toast.success(hasil.pesan ?? "Foto profil diperbarui.");
      router.refresh();
    });

    e.target.value = "";
  };

  const handleHapus = () => {
    startTransition(async () => {
      const hasil = await hapusFotoProfil();
      if (!hasil.berhasil) {
        toast.error(hasil.galat);
        return;
      }
      setAvatarUrl(null);
      toast.success(hasil.pesan ?? "Foto profil dihapus.");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar className="size-20 ring-2 ring-border">
            {avatarUrl && (
              <AvatarImage
                src={avatarUrl}
                alt={nama}
                className="object-cover"
              />
            )}
            <AvatarFallback className="text-2xl font-semibold">
              {initial}
            </AvatarFallback>
          </Avatar>
          {isPending && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70">
              <Loader2 className="size-5 animate-spin text-primary" />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-semibold leading-none">{nama}</h2>
          <p className="text-sm capitalize text-muted-foreground">
            {peran.replace("_", " ")}
          </p>
          <p className="text-xs text-muted-foreground">
            Format JPG, PNG, atau WebP • Maksimal 2 MB
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handlePilihFile}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
        >
          <Camera className="mr-1.5 size-4" />
          {avatarUrl ? "Ganti Foto" : "Unggah Foto"}
        </Button>
        {avatarUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={handleHapus}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="mr-1.5 size-4" />
            Hapus
          </Button>
        )}
      </div>
    </div>
  );
}
