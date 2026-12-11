/**
 * Required-environment guard for the Supabase clients.
 *
 * This project has its OWN Supabase backend — it must never silently fall back
 * to another league's project. If a required variable is missing we throw a
 * clear, actionable error instead of letting the SDK construct a client against
 * `undefined` (which fails later with an opaque message).
 *
 * SERVER-ONLY. This reads `process.env[name]` *dynamically*, which Next.js
 * cannot inline into the browser bundle — in the browser it resolves to
 * `undefined` and throws. Server code (Server Components, Route Handlers, Server
 * Actions) reads the live runtime env, so it works there. For client/browser
 * code, access `process.env.NEXT_PUBLIC_*` STATICALLY instead (see
 * lib/supabase/client.ts) so the compiler bakes the value into the bundle.
 */
export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) {
    throw new Error(
      `[config] Missing required environment variable ${name}. ` +
        `This project needs its own Supabase project — copy .env.example to ` +
        `.env.local and set ${name}. Never reuse another league's backend.`,
    );
  }
  return v.trim();
}
