import { Metadata } from "next";
import { RegisterForm } from "@/components/organisms/forms/register-form";
import { LayoutAutentikasi } from "@/components/templates/layout-autentikasi";

export const metadata: Metadata = {
  title: "Daftar – Re:Form",
  description: "Buat akun baru di Re:Form",
};

export default function RegisterPage() {
  return (
    <LayoutAutentikasi
      judul="Buat akun Re:Form"
      deskripsi="Isi data di bawah ini untuk mulai melacak pekerjaan tim."
    >
      <RegisterForm />
    </LayoutAutentikasi>
  );
}
