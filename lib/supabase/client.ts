import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

/**
 * Supabase client for use in Client Components (runs in the browser).
 *
 * Uses the public anon key, so every request is subject to Row Level
 * Security. Import this in `"use client"` components — e.g. the live auction
 * room and live scoring views that subscribe to Supabase Realtime.
 *
 * IMPORTANT — why this does NOT use `requireEnv()` like the server client:
 * Next.js only inlines **statically-accessed** `process.env.NEXT_PUBLIC_*`
 * references into the browser bundle at build time. The `requireEnv(name)`
 * helper reads `process.env[name]` *dynamically*, which the compiler cannot
 * inline, so in the browser it resolves to `undefined` and throws — exactly the
 * failure that broke the live auction / pools pages (server was fine because
 * `process.env[name]` reads the real runtime env on the server). Keep the two
 * reads below as static member access so the values are baked into the bundle.
 * These vars must be set in the Vercel project *before* the build runs.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "[config] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY " +
        "in the browser bundle. Set both in the Vercel project (all environments) " +
        "and redeploy — NEXT_PUBLIC_* vars are inlined at build time, so a rebuild " +
        "is required after changing them.",
    );
  }
  return createBrowserClient<Database>(url, anonKey);
}
