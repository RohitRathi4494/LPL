"use server";

import { createClient } from "@/lib/supabase/server";
import { notifyPlayerSold } from "@/lib/whatsapp-notify";

/**
 * Client-callable entry point for the "player sold" WhatsApp notification.
 * The auctioneer console calls this right after a successful sell_player /
 * sell_player_rtm RPC. Staff-gated (an exposed server action is reachable by any
 * authenticated client), and best-effort — it never throws and the per-sale
 * dedup lives in notifyPlayerSold.
 */
export async function notifyPlayerSoldAction(playerId: string): Promise<void> {
  if (!playerId) return;
  const supabase = await createClient();
  const { data: isStaff } = await supabase.rpc("is_auction_staff");
  if (!isStaff) return;
  await notifyPlayerSold(playerId);
}
