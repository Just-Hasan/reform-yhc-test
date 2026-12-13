"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Tipe hasil operasi autentikasi
 */
export type HasilAutentikasi =
  | { berhasil: true; pesan?: string }
  | { berhasil: false; pesan: string };

/**
 * Login dengan email dan password.
 * Jika berhasil, segarkan layout dan arahkan ke /beranda.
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

  revalidatePath("/", "layout");
  redirect("/beranda");
}

/**
 * Logout — hapus sesi dan segarkan layout.
 */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}
