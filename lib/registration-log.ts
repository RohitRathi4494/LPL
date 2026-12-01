/**
 * Server-only. Do NOT import into a Client Component — it uses the service-role
 * Supabase client. A plain server module (NOT a "use server" file) so it is
 * never exposed as a client-callable endpoint.
 *
 * Records one row per notable registration event in `registration_log` so the
 * /register flow can be observed and failures root-caused. Every call is
 * best-effort and NEVER throws — logging must never break a registration.
 *
 * Privacy: never pass document bytes or Aadhaar/payment numbers here. `context`
 * is for diagnostic metadata only (content type, byte size, coarse user-agent).
 */
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";

export type RegistrationLogStep = "doc_upload" | "submit";

export type RegistrationLogEntry = {
  correlationId?: string | null;
  step: RegistrationLogStep;
  /** 'aadhaar' | 'payment' | 'registration'. */
  detail?: string | null;
  success: boolean;
  /** Short machine code, e.g. 'r2_put_failed', 'validation', 'duplicate_utr'. */
  errorCode?: string | null;
  errorMessage?: string | null;
  registrationCode?: string | null;
  context?: Record<string, unknown> | null;
};

/** Insert a registration_log row. Best-effort; swallows all errors. */
export async function logRegistration(entry: RegistrationLogEntry): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("registration_log").insert({
      correlation_id: entry.correlationId ?? null,
      step: entry.step,
      detail: entry.detail ?? null,
      success: entry.success,
      error_code: entry.errorCode ?? null,
      // Keep messages bounded so a stray stack trace can't bloat a row.
      error_message: entry.errorMessage ? entry.errorMessage.slice(0, 500) : null,
      registration_code: entry.registrationCode ?? null,
      context: (entry.context ?? {}) as Json,
    });
  } catch (e) {
    // Last-resort: a logging failure must never surface to the user.
    console.error("[registration-log] insert failed:", e);
  }
}

/** A coarse, PII-light user-agent descriptor for the context blob. */
export function coarseUserAgent(ua: string | null | undefined): string {
  if (!ua) return "unknown";
  return ua.slice(0, 180);
}
