// lib/whatsapp.ts
// Sends BPCCL events to the Pabbly Connect webhook, which fires the matching WhatsApp template.
// Server-side only (API routes / server actions). Never import this in a client component.
//
// .env.local (and Vercel → Settings → Environment Variables):
//   PABBLY_WEBHOOK_URL=https://connect.pabbly.com/workflow/sendwebhookdata/xxxxxxxx

export type WhatsAppEvent =
  | 'registration_received'
  | 'registration_approved'
  | 'registration_rejected'
  | 'announcement'
  | 'auction_sold';

type Payload = {
  phone: string;               // any Indian format; normalised below
  name?: string;
  registration_code?: string;  // e.g. BPCCL-001
  category?: string;           // e.g. Category A
  reason?: string;             // rejection reason
  message?: string;            // announcement text
  team?: string;               // team that bought the player
  bid?: number | string;       // final bid
  image_url?: string;          // public URL of the sold card (JPG/PNG, < 5 MB)
};

/** 98765 43210 / +91-98765-43210 / 098765... -> 919876543210 (WhatsApp format, no +) */
export function normalisePhone(raw: string): string | null {
  let digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = digits.replace(/^0+/, '');
  if (digits.length === 10) digits = '91' + digits;
  return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** WhatsApp variables can't contain newlines/tabs or more than 4 spaces in a row. */
function clean(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function formatBid(bid: Payload['bid']): string {
  if (bid === undefined || bid === '') return '';
  const n = typeof bid === 'number' ? bid : Number(String(bid).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? '₹' + n.toLocaleString('en-IN') : clean(bid);
}

/**
 * Fire-and-log: never throws, so a WhatsApp failure can't break registration or the auction.
 * Returns true if Pabbly accepted the webhook.
 */
export async function sendWhatsAppEvent(event: WhatsAppEvent, data: Payload): Promise<boolean> {
  const url = process.env.PABBLY_WEBHOOK_URL;
  if (!url) {
    console.error('[whatsapp] PABBLY_WEBHOOK_URL is not set');
    return false;
  }

  const phone = normalisePhone(data.phone);
  if (!phone) {
    console.error(`[whatsapp] invalid phone for ${event}:`, data.phone);
    return false;
  }

  // Always send every key (empty if unused) so Pabbly's field mapping stays stable.
  const body = {
    event,
    phone,
    name: clean(data.name),
    registration_code: clean(data.registration_code),
    category: clean(data.category),
    reason: clean(data.reason),
    message: clean(data.message),
    team: clean(data.team),
    bid: formatBid(data.bid),
    image_url: clean(data.image_url),
    sent_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[whatsapp] Pabbly responded ${res.status} for ${event}`);
    return res.ok;
  } catch (err) {
    console.error(`[whatsapp] failed to send ${event}:`, err);
    return false;
  }
}

/** For "Notify Players": one webhook per player, lightly throttled. */
export async function broadcastAnnouncement(
  players: { phone: string; name?: string }[],
  message: string,
  delayMs = 300,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const p of players) {
    (await sendWhatsAppEvent('announcement', { phone: p.phone, name: p.name, message })) ? sent++ : failed++;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return { sent, failed };
}
