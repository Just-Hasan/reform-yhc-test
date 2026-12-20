"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  buatNilaiBatasSesi,
  COOKIE_BATAS_SESI,
  gabungOpsiCookie,
} from "@/supabase/helper/opsi-cookie";

/**
 * Tipe hasil operasi autentikasi
 */
export type HasilAutentikasi =
  | { berhasil: true; pesan?: string }
  | { berhasil: false; pesan: string };

/**
 * Login dengan email dan password.
 * Pasang batas sesi absolut 24 jam lalu segarkan layout dan arahkan ke /beranda.
 */
export async function login(
  email: string,
  password: string
): Promise<HasilAutentikasi> {
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return {
      berhasil: false,
      pesan: "Email atau password salah",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(
    COOKIE_BATAS_SESI,
    buatNilaiBatasSesi(),
    gabungOpsiCookie()
  );

  revalidatePath("/", "layout");
  redirect("/beranda");
}

/**
 * Logout — hapus sesi & cookie batas waktu, lalu segarkan layout.
 */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_BATAS_SESI, "", gabungOpsiCookie({ maxAge: 0 }));

  revalidatePath("/", "layout");
}
