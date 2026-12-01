"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputKataSandi } from "@/components/organisms/forms/input-kata-sandi";
import { login } from "@/lib/supabase/autentikasi";

const KELAS_INPUT = "h-11 rounded-xl px-3.5 text-base md:text-sm";

function TombolSubmit() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      className="h-11 w-full rounded-xl text-sm font-semibold"
      disabled={pending}
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending ? "Memproses…" : "Masuk"}
    </Button>
  );
}

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const hasil = await login(email, password);

    if (!hasil.berhasil) {
      setError(hasil.pesan);
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <form action={handleSubmit}>
        <FieldGroup className="gap-5">
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="nama@email.com"
              required
              autoComplete="email"
              aria-invalid={!!error}
              className={KELAS_INPUT}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <InputKataSandi
              id="password"
              name="password"
              required
              autoComplete="current-password"
              aria-invalid={!!error}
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

          <TombolSubmit />
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-medium text-foreground underline decoration-secondary decoration-2 underline-offset-4 hover:decoration-foreground"
        >
          Daftar
        </Link>
      </p>
    </div>
  );
}
