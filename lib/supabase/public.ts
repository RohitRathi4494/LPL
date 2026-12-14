import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { requireEnv } from "@/lib/supabase/env";

/**
 * Cookie-free, anon-key Supabase client for PUBLIC data reads only.
 *
 * Unlike `lib/supabase/server.ts`, this NEVER touches `next/headers` cookies(),
 * so a Server Component, layout or Route Handler that reads its data stays
 * statically renderable and can be served via ISR (`export const revalidate`)
 * instead of being forced into per-request dynamic SSR. Row Level Security
 * still applies under the anon role.
 *
 * Use it ONLY for data that is the same for every anonymous visitor (league
 * settings, fixtures, published franchises/squads, sponsors, the public popup).
 * For anything auth- or per-user-scoped, use the cookie-based server client so
 * the signed-in session is honoured.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
