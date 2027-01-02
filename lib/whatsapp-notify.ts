/**
 * Server-only. Do NOT import into a Client Component — it uses the service-role
 * Supabase client. This is a plain server module (NOT a "use server" action
 * file) so its functions are never exposed as client-callable endpoints; the
 * auction path reaches it through a guarded server action instead.
 *
 * All player notifications are EMAIL ONLY (league decision). WhatsApp is switched
 * off: nothing calls lib/whatsapp.ts. The whatsapp_log table is still used to
 * record the "sold" email so the same sale is never notified twice.
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { soldEmail } from "@/lib/email/templates";

/**
 * Email a player that they were sold, once per sale. A re-sale
 * after an undo IS notified again (its squad_members row has a newer timestamp),
 * but the same sale is never notified twice (page refresh / double click).
 * Best-effort; never throws. Call ONLY from a staff-gated server action.
 */
export async function notifyPlayerSold(playerId: string): Promise<void> {
  try {
    const admin = createAdminClient();

    // The sale record — most recent auction acquisition for this player.
    const { data: sale } = await admin
      .from("squad_members")
      .select("created_at, franchise_id")
      .eq("player_id", playerId)
      .eq("acquisition_type", "auction")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!sale) return; // not actually sold via the auction

    // Dedup per sale: a successful auction_sold logged AT/AFTER this sale's
    // timestamp means we've already notified THIS sale. A fresh sale after undo
    // has a newer created_at, so the earlier log won't block it.
    const { data: existing } = await admin
      .from("whatsapp_log")
      .select("id")
      .eq("player_id", playerId)
      .eq("event", "auction_sold")
      .eq("success", true)
      .gte("created_at", sale.created_at)
      .limit(1)
      .maybeSingle();
    if (existing) return;

    const { data: player } = await admin
      .from("players")
      .select("full_name, email")
      .eq("id", playerId)
      .maybeSingle();
    if (!player) return;

    // Buying franchise name, for the email body (best effort).
    let teamName: string | null = null;
    if (sale.franchise_id) {
      const { data: fr } = await admin
        .from("franchises")
        .select("name")
        .eq("id", sale.franchise_id)
        .maybeSingle();
      teamName = fr?.name ?? null;
    }

    // Email only. The result is logged so the same sale is never emailed twice.
    let ok = false;
    if (player.email) {
      const mail = soldEmail(player.full_name, teamName);
      const sent = await sendEmail({ to: player.email, subject: mail.subject, html: mail.html });
      ok = sent.ok;
    }

    await admin
      .from("whatsapp_log")
      .insert({ player_id: playerId, event: "auction_sold", success: ok });
  } catch (e) {
    console.error("[whatsapp-notify] auction_sold failed:", e);
  }
}
