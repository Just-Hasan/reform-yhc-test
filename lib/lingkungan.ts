import { z } from "zod";

/**
 * Skema validasi variabel lingkungan untuk Re:Form
 * Semua variabel wajib ada dan valid saat aplikasi memulai
 */

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url({
    message: "NEXT_PUBLIC_SUPABASE_URL harus berupa URL yang valid",
  }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1, {
    message: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY tidak boleh kosong",
  }),
  SUPABASE_JWKS_URL: z.string().url({
    message: "SUPABASE_JWKS_URL harus berupa URL yang valid",
  }),
  SUPABASE_SECRET_KEY: z.string().min(1, {
    message: "SUPABASE_SECRET_KEY tidak boleh kosong",
  }),
  // Cloudflare Turnstile
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  // Resend email
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  // IP hash salt untuk rate limiting
  IP_HASH_SALT: z.string().optional(),
});

/**
 * Validasi variabel lingkungan saat aplikasi memulai.
 * Jika ada yang tidak valid, aplikasi akan crash dengan pesan yang jelas.
 */
function validasiLingkungan(): void {
  // Lewati validasi di build time (SSR pages, generate, dll)
  if (process.env.NODE_ENV === "production" && typeof window === "undefined") {
    return;
  }

  const hasil = envSchema.safeParse(process.env);

  if (!hasil.success) {
    const pesanGalat = hasil.error.issues
      .map((e: z.ZodIssue) => `- ${e.path.join(".")}: ${e.message}`)
      .join("\n");

    throw new Error(
      `Galat validasi lingkungan:\n${pesanGalat}\n\n` +
        `Pastikan semua variabel lingkungan sudah diset di .env.local`
    );
  }
}

// Validasi langsung saat modul di-import
validasiLingkungan();

export const lingkungan = envSchema.parse(process.env);

export type Lingkungan = z.infer<typeof envSchema>;
