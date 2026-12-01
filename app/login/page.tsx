import { Metadata } from "next";
import { LoginForm } from "@/components/organisms/forms/login-form";
import { LayoutAutentikasi } from "@/components/templates/layout-autentikasi";

export const metadata: Metadata = {
  title: "Masuk – Re:Form",
  description: "Masuk ke akun Re:Form Anda",
};

export default function LoginPage() {
  return (
    <LayoutAutentikasi
      judul="Selamat datang kembali"
      deskripsi="Masuk dengan email dan password akun Re:Form Anda."
    >
      <LoginForm />
    </LayoutAutentikasi>
  );
}
