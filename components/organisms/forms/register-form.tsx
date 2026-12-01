"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputKataSandi } from "@/components/organisms/forms/input-kata-sandi";
import { register } from "@/lib/supabase/autentikasi";

const KELAS_INPUT = "h-11 rounded-xl px-3.5 text-base md:text-sm";

function TombolSubmit({ nonaktif }: { nonaktif?: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      className="h-11 w-full rounded-xl text-sm font-semibold"
      disabled={pending || nonaktif}
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending ? "Memproses…" : "Buat akun"}
    </Button>
  );
}

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    const nama = formData.get("nama") as string;
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const konfirmasiPassword = formData.get("konfirmasi-password") as string;

    // Validasi client-side
    if (password !== konfirmasiPassword) {
      setError("Password dan konfirmasi password tidak sama");
      return;
    }

    if (password.length < 6) {
      setError("Password minimal 6 karakter");
      return;
    }

    const hasil = await register(email, password, nama);

    if (!hasil.berhasil) {
      setError(hasil.pesan);
      setSukses(null);
    } else {
      setSukses(hasil.pesan ?? "Akun berhasil dibuat!");
      setError(null);
      // Redirect ke login setelah beberapa detik
      setTimeout(() => {
        router.push("/login");
        router.refresh();
      }, 2000);
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <form action={handleSubmit}>
        <FieldGroup className="gap-5">
          <Field>
            <FieldLabel htmlFor="nama">Nama lengkap</FieldLabel>
            <Input
              id="nama"
              name="nama"
              type="text"
              placeholder="Nama sesuai data kepegawaian"
              required
              autoComplete="name"
              className={KELAS_INPUT}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="nama@email.com"
              required
              autoComplete="email"
              className={KELAS_INPUT}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <InputKataSandi
              id="password"
              name="password"
              required
              minLength={6}
              autoComplete="new-password"
              aria-describedby="password-bantuan"
              className={KELAS_INPUT}
            />
            <FieldDescription id="password-bantuan">
              Minimal 6 karakter.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="konfirmasi-password">
              Konfirmasi password
            </FieldLabel>
            <InputKataSandi
              id="konfirmasi-password"
              name="konfirmasi-password"
              required
              autoComplete="new-password"
              className={KELAS_INPUT}
            />
          </Field>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}

          {sukses && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-secondary/25 px-3.5 py-3 text-sm text-secondary-foreground"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>
                {sukses}
                <span className="block text-secondary-foreground/70">
                  Mengalihkan ke halaman masuk…
                </span>
              </span>
            </div>
          )}

          <TombolSubmit nonaktif={!!sukses} />
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline decoration-secondary decoration-2 underline-offset-4 hover:decoration-foreground"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
