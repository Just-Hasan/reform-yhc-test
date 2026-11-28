/**
 * Klien Supabase dengan hak akses admin (RLS dilewati).
 *
 * HANYA untuk dipakai di server (server action atau route handler).
 * Wajib didahului oleh pengecekan peran pengguna di server, karena
 * policy RLS tidak berlaku pada klien ini.
 *
 * Jangan pernah mengimpor modul ini dari kode klien.
 */

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./types";

export function createClientAdmin() {
  return createClient<Database>(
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

export type KlienAdmin = ReturnType<typeof createClientAdmin>;
