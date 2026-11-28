/**
 * Form lamaran kerja publik.
 */

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { applyToJob } from "@/lib/actions/lamaran";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT_ID = "turnstile-script";
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface FormLamaranProps {
  lowonganId: number;
}

export function FormLamaran({ lowonganId }: FormLamaranProps) {
  const [isPending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [isWidgetReady, setIsWidgetReady] = useState(!SITE_KEY);

  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  // Muat skrip Turnstile dan render widget SETELAH komponen ter-mount.
  // Efek dengan [] dijalankan sekali; cleanup menghapus widget.
  useEffect(() => {
    if (!SITE_KEY) return;

    let dibatalkan = false;
    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

    const renderWidget = () => {
      if (
        dibatalkan ||
        !containerRef.current ||
        !window.turnstile ||
        widgetIdRef.current
      ) {
        return;
      }

      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: "auto",
        callback: (token: string) => {
          setTurnstileToken(token);
          setGlobalError(null);
        },
        "error-callback": () => setTurnstileToken(""),
        "expired-callback": () => setTurnstileToken(""),
      });
      setIsWidgetReady(true);
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderWidget);
    }

    return () => {
      dibatalkan = true;
      script?.removeEventListener("load", renderWidget);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
    };
  }, []);

  const resetTurnstile = () => {
    setTurnstileToken("");
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});
    setGlobalError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("turnstileToken", turnstileToken);

    startTransition(async () => {
      const result = await applyToJob(lowonganId, formData);

      if (result.berhasil) {
        setSuccess(true);
        return;
      }

      if (result.detail) setErrors(result.detail);
      if (result.galat) setGlobalError(result.galat);

      // Token Turnstile hanya berlaku sekali
      resetTurnstile();
    });
  };

  // Galat untuk field yang tidak punya input di form (agar tidak "hilang")
  const kolomDikenal = ["nama", "email", "telepon", "cv", "persetujuan"];
  const galatLain = Object.entries(errors).filter(
    ([kolom]) => !kolomDikenal.includes(kolom)
  );

  if (success) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-6 dark:border-green-900 dark:bg-green-950/40">
        <h3 className="mb-2 text-lg font-semibold text-green-800 dark:text-green-300">
          Lamaran Terkirim!
        </h3>
        <p className="text-green-700 dark:text-green-400">
          Lamaran Anda sudah kami terima. Silakan cek email Anda untuk
          konfirmasi.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Honeypot: tidak terlihat dan tidak bisa difokus oleh pengguna */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      {/* Turnstile Widget (dirender lewat useEffect) */}
      {SITE_KEY && (
        <div>
          <Label className="mb-2 block">Verifikasi</Label>
          <div ref={containerRef} />
          {!isWidgetReady && (
            <p className="mt-2 text-sm text-muted-foreground">
              Memuat verifikasi keamanan...
            </p>
          )}
        </div>
      )}

      {/* Nama Lengkap */}
      <div className="space-y-2">
        <Label htmlFor="nama">Nama Lengkap</Label>
        <Input
          id="nama"
          name="nama"
          type="text"
          placeholder="Masukkan nama lengkap Anda"
          autoComplete="name"
          required
        />
        {errors.nama && (
          <p className="text-sm text-destructive">{errors.nama}</p>
        )}
      </div>

      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="contoh@email.com"
          autoComplete="email"
          required
        />
        {errors.email && (
          <p className="text-sm text-destructive">{errors.email}</p>
        )}
      </div>

      {/* Nomor Telepon */}
      <div className="space-y-2">
        <Label htmlFor="telepon">Nomor Telepon</Label>
        <Input
          id="telepon"
          name="telepon"
          type="tel"
          placeholder="08xxxxxxxxxx"
          autoComplete="tel"
          required
        />
        {errors.telepon && (
          <p className="text-sm text-destructive">{errors.telepon}</p>
        )}
      </div>

      {/* Upload CV */}
      <div className="space-y-2">
        <Label htmlFor="cv">Curriculum Vitae (CV)</Label>
        <Input
          id="cv"
          name="cv"
          type="file"
          accept=".pdf,application/pdf"
          required
        />
        <p className="text-sm text-muted-foreground">
          Format: PDF. Maksimal 4MB.
        </p>
        {errors.cv && <p className="text-sm text-destructive">{errors.cv}</p>}
      </div>

      {/* Persetujuan */}
      <div className="flex items-start gap-3">
        <Checkbox id="persetujuan" name="persetujuan" required />
        <Label
          htmlFor="persetujuan"
          className="text-sm font-normal leading-relaxed"
        >
          Saya menyetujui pemrosesan data pribadi saya untuk keperluan
          rekrutmen di Re:Form. Data saya akan disimpan dengan aman dan tidak
          akan dibagikan ke pihak ketiga tanpa persetujuan saya.
        </Label>
      </div>
      {errors.persetujuan && (
        <p className="text-sm text-destructive">{errors.persetujuan}</p>
      )}

      {/* Global Error */}
      {globalError && (
        <div
          className="rounded-md bg-destructive/10 p-4 text-sm text-destructive"
          role="alert"
        >
          {globalError}
          {galatLain.map(([kolom, pesan]) => (
            <p key={kolom} className="mt-1">
              {kolom}: {pesan}
            </p>
          ))}
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={isPending || (!!SITE_KEY && !turnstileToken)}
        className="w-full"
      >
        {isPending ? "Mengirim..." : "Kirim Lamaran"}
      </Button>
    </form>
  );
}