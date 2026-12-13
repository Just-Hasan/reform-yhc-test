/**
 * Klien Supabase Admin untuk tabel Modul 360°.
 * Menggunakan @supabase/supabase-js tanpa generic Database agar tidak memerlukan
 * `as any` sebelum `supabase gen types` dijalankan ulang pasca migrasi 360°.
 */

import { createClient } from "@supabase/supabase-js";

export function buatAdmin360() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
