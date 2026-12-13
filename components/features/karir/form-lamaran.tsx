/**
 * Form lamaran kerja publik.
 */

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy, FileText, Loader2, Search, Upload } from "lucide-react";
import { NAMA_ORGANISASI } from "@/lib/label-karir";
import { cn } from "@/lib/utils";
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
  const [kodeLacak, setKodeLacak] = useState<string | null>(null);
  const [tersalin, setTersalin] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [isWidgetReady, setIsWidgetReady] = useState(!SITE_KEY);
  const [namaBerkas, setNamaBerkas] = useState("");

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
        const data = result.data as { kodeLacak?: string } | undefined;
        setKodeLacak(data?.kodeLacak ?? null);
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
      <div
        role="status"
        className="flex flex-col items-center rounded-xl bg-muted/60 px-6 py-10 text-center"
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <CheckCircle2 className="size-6" />
        </span>
        <h3 className="mt-4 text-lg font-semibold">Lamaran terkirim</h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          Terima kasih. Lamaran Anda sudah kami terima. Simpan kode pelacakan di
          bawah ini untuk memantau status lamaran kapan saja tanpa perlu login.
        </p>

        {kodeLacak && (
          <div className="mt-5 w-full max-w-sm space-y-3 rounded-xl border bg-background p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Kode Pelacakan Lamaran
            </p>
            <div className="flex items-center justify-center gap-2">
              <code className="rounded-lg bg-muted px-3 py-1.5 font-mono text-base font-bold tracking-wider">
                {kodeLacak}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard?.writeText(kodeLacak);
                  setTersalin(true);
                  setTimeout(() => setTersalin(false), 2000);
                }}
              >
                {tersalin ? (
                  <>
                    <Check className="mr-1 size-3.5 text-emerald-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 size-3.5" />
                    Salin
                  </>
                )}
              </Button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={
                <Link
                  href={`/karir/lacak?kode=${encodeURIComponent(kodeLacak)}`}
                />
              }
            >
              <Search className="mr-1.5 size-3.5" />
              Pantau Status Lamaran
            </Button>
          </div>
        )}
      </div>
    );
  }

  const kelasInput = "h-11 rounded-xl px-3.5 text-base md:text-sm";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Honeypot: tidak terlihat dan tidak bisa difokus oleh pengguna */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      <div className="grid gap-5 sm:grid-cols-2">
        {/* Nama Lengkap */}
        <Kolom id="nama" label="Nama lengkap" galat={errors.nama} className="sm:col-span-2">
          <Input
            id="nama"
            name="nama"
            type="text"
            placeholder="Sesuai KTP"
            autoComplete="name"
            required
            aria-invalid={!!errors.nama}
            aria-describedby={errors.nama ? "nama-galat" : undefined}
            className={kelasInput}
          />
        </Kolom>

        {/* Email */}
        <Kolom id="email" label="Email" galat={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="nama@email.com"
            autoComplete="email"
            required
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-galat" : undefined}
            className={kelasInput}
          />
        </Kolom>

        {/* Nomor Telepon */}
        <Kolom id="telepon" label="Nomor telepon / WhatsApp" galat={errors.telepon}>
          <Input
            id="telepon"
            name="telepon"
            type="tel"
            inputMode="tel"
            placeholder="08xxxxxxxxxx"
            autoComplete="tel"
            required
            aria-invalid={!!errors.telepon}
            aria-describedby={errors.telepon ? "telepon-galat" : undefined}
            className={kelasInput}
          />
        </Kolom>
      </div>

      {/* Upload CV */}
      <Kolom id="cv" label="Curriculum Vitae (CV)" galat={errors.cv}>
        <label
          htmlFor="cv"
          className={cn(
            "flex cursor-pointer items-center gap-4 rounded-xl border border-dashed p-4 transition-colors hover:border-primary/40 hover:bg-muted/50 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
            namaBerkas && "border-solid bg-muted/40",
            errors.cv && "border-destructive"
          )}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            {namaBerkas ? <FileText className="size-5" /> : <Upload className="size-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {namaBerkas || "Pilih berkas CV"}
            </span>
            <span className="block text-xs text-muted-foreground">
              {namaBerkas ? "Klik untuk mengganti berkas" : "Format PDF, maksimal 4 MB"}
            </span>
          </span>
          <input
            id="cv"
            name="cv"
            type="file"
            accept=".pdf,application/pdf"
            required
            aria-invalid={!!errors.cv}
            aria-describedby={errors.cv ? "cv-galat" : undefined}
            onChange={(e) => setNamaBerkas(e.target.files?.[0]?.name ?? "")}
            className="sr-only"
          />
        </label>
      </Kolom>

      {/* Persetujuan */}
      <div>
        <div className="flex items-start gap-3">
          <Checkbox
            id="persetujuan"
            name="persetujuan"
            required
            className="mt-0.5"
            aria-invalid={!!errors.persetujuan}
          />
          <Label
            htmlFor="persetujuan"
            className="text-sm leading-relaxed font-normal text-foreground/80"
          >
            Saya menyetujui pemrosesan data pribadi saya untuk keperluan
            rekrutmen di {NAMA_ORGANISASI}. Data saya akan disimpan dengan aman
            dan tidak akan dibagikan ke pihak ketiga tanpa persetujuan saya.
          </Label>
        </div>
        {errors.persetujuan && (
          <p className="mt-1.5 text-sm text-destructive">{errors.persetujuan}</p>
        )}
      </div>

      {/* Turnstile Widget (dirender lewat useEffect) */}
      {SITE_KEY && (
        <div>
          <div ref={containerRef} />
          {!isWidgetReady && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat verifikasi keamanan…
            </p>
          )}
        </div>
      )}

      {/* Global Error */}
      {globalError && (
        <div
          className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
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
        className="h-11 w-full rounded-xl text-sm font-semibold"
      >
        {isPending && <Loader2 className="animate-spin" />}
        {isPending ? "Mengirim lamaran…" : "Kirim lamaran"}
      </Button>
    </form>
  );
}

function Kolom({
  id,
  label,
  galat,
  className,
  children,
}: {
  id: string;
  label: string;
  galat?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {galat && (
        <p id={`${id}-galat`} className="text-sm text-destructive">
          {galat}
        </p>
      )}
    </div>
  );
}
