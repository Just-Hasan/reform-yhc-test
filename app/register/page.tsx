import { Metadata } from "next";
import { RegisterForm } from "@/components/organisms/forms/register-form";

export const metadata: Metadata = {
  title: "Daftar - REFORM",
  description: "Buat akun baru di REFORM",
};

export default function RegisterPage() {
  return (
    <div className="min-h-svh flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">REFORM</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Sistem Pelacakan HC
          </p>
        </div>

        <RegisterForm />
      </div>
    </div>
  );
}
