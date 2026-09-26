"use client";

import { useState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { register } from "@/lib/supabase/autentikasi";

function TombolSubmit() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Memproses..." : "Daftar"}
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
  const suksesRef = useRef<string | null>(null);

  // Handle navigation after success
  useEffect(() => {
    if (suksesRef.current && !sukses) {
      // Reset ref
      suksesRef.current = null;
    }
  }, [sukses]);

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
      suksesRef.current = null;
    } else {
      setSukses(hasil.pesan ?? "Akun berhasil dibuat!");
      setError(null);
      suksesRef.current = hasil.pesan ?? "Akun berhasil dibuat!";
      // Redirect ke login setelah beberapa detik
      setTimeout(() => {
        router.push("/login");
        router.refresh();
      }, 2000);
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Daftar Akun Baru</CardTitle>
          <CardDescription>
            Masukkan informasi Anda untuk membuat akun
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="nama">Nama Lengkap</FieldLabel>
                <Input
                  id="nama"
                  name="nama"
                  type="text"
                  placeholder="Masukkan nama lengkap"
                  required
                  autoComplete="name"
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
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="new-password"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="konfirmasi-password">
                  Konfirmasi Password
                </FieldLabel>
                <Input
                  id="konfirmasi-password"
                  name="konfirmasi-password"
                  type="password"
                  required
                  autoComplete="new-password"
                />
              </Field>

              {error && (
                <Field>
                  <FieldError>{error}</FieldError>
                </Field>
              )}

              {sukses && (
                <Field>
                  <FieldDescription className="text-green-600">
                    {sukses}
                  </FieldDescription>
                </Field>
              )}

              <Field>
                <TombolSubmit />
                <FieldDescription className="text-center">
                  Sudah punya akun? <a href="/login">Masuk</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
