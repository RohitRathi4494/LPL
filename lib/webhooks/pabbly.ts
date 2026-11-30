/**
 * Server-only. Do not import into Client Components — it reads a server env var.
 *
 * Outbound webhook to Pabbly Connect. Each site event (a new player
 * registration, an approval) POSTs a flat JSON payload to the Pabbly workflow's
 * "Webhook" trigger URL; Pabbly then runs the mapped template steps (WhatsApp /
 * email / SMS). One URL handles every event — branch on the `event` field with a
 * Router/Filter step inside Pabbly.
 *
 * Configured via env (server-only):
 *   PABBLY_WEBHOOK_URL — the workflow's webhook listener URL.
 *
 * Degrades gracefully: if PABBLY_WEBHOOK_URL isn't set it logs and returns
 * { ok:false, skipped:true } instead of throwing — so the registration /
 * approval flows never fail just because the webhook isn't configured yet. It is
 * also strictly best-effort: every network/HTTP error is caught and swallowed.
 */

export type PabblyEvent = "player.registered" | "player.approved";

export type PabblyResult = { ok: boolean; skipped?: boolean; error?: string };

/** How long to wait on Pabbly before giving up (ms). Kept short so a slow or
 *  down Pabbly can't stall the user-facing action it's attached to. */
const TIMEOUT_MS = 8000;

/**
 * Fire a Pabbly webhook. The payload is sent as-is (plus the `event` key); keep
 * keys flat and stable so Pabbly's captured field mapping doesn't drift.
 */
export async function sendPabblyWebhook(
  event: PabblyEvent,
  data: Record<string, unknown>,
): Promise<PabblyResult> {
  const url = process.env.PABBLY_WEBHOOK_URL;
  if (!url) {
    console.warn(
      `[pabbly] Skipped "${event}" — PABBLY_WEBHOOK_URL not set.`,
    );
    return { ok: false, skipped: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event, ...data }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`[pabbly] "${event}" → HTTP ${res.status}`);
      return { ok: false, error: `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error(`[pabbly] "${event}" failed:`, err);
    return { ok: false, error: "send failed" };
  } finally {
    clearTimeout(timer);
  }
}
