"use client";

/**
 * Klien Supabase sisi browser (singleton) khusus untuk langganan Realtime (`postgres_changes`).
 * Tetap mematuhi RLS penuh berbasis sesi pengguna yang sedang login.
 */

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

let browserClient: SupabaseClient<Database> | null = null;

export function createClientBrowser(): SupabaseClient<Database> {
  if (browserClient) return browserClient;

  browserClient = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  return browserClient;
}
