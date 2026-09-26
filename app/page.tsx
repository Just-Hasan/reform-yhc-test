import { redirect } from "next/navigation";
import { buatKlienServer } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await buatKlienServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect ke /pekerjaan jika sudah login
  if (user) {
    redirect("/pekerjaan");
  }

  // Jika belum login, redirect ke /login
  redirect("/login");
}
