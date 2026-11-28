import { Metadata } from "next";
import { LoginForm } from "@/components/organisms/forms/login-form";

export const metadata: Metadata = {
  title: "Masuk - REFORM",
  description: "Masuk ke akun REFORM Anda",
};

export default function LoginPage() {
  return (
    <div className="min-h-svh flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">REFORM</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Sistem Pelacakan HC
          </p>
        </div>

        <LoginForm />
      </div>
    </div>
  );
}
