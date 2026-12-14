import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { PoolPlayer } from "@/lib/types";
import type { WishlistEntry, SquadEntry } from "@/lib/queries/franchise";

/**
 * The exact data the franchise dashboard renders, as a single read model that
 * works with either the server OR the browser Supabase client. The server
 * component (`app/franchise/(dash)/page.tsx`) builds the first copy from the
 * per-query helpers in `lib/queries/franchise.ts`; the dashboard then refetches
 * this same shape client-side whenever the auction changes — so no SSR
 * round-trip (router.refresh) is needed on every sale.
 *
 * Every query here is identical to its server counterpart, so the rendered data
 * stays byte-for-byte the same:
 *   - pool       -> getApprovedPool()      (players_pool, public/approved)
 *   - soldIds    -> getSoldPlayerIds()     (all squad_members, anon-readable)
 *   - wishlist   -> getWishlist()          (wishlists, RLS-scoped to the owner)
 *   - squad      -> getSquad(franchiseId)  (own squad_members + my_squad_contacts)
 *   - franchise  -> the owner's franchises row (public read)
 *
 * RLS: run with the owner's session (the browser client carries it), the owner
 * can read their own wishlist (own-franchise policy), their squad rows
 * (squad_members anon read, filtered to franchise_id), their purse (franchises
 * public read) and their squad's phone numbers (the owner-scoped
 * `my_squad_contacts` RPC) — the same policies the server queries already use.
 */
export type FranchiseSnapshot = {
  franchise: {
    id: string;
    name: string;
    purse_total: number;
    purse_remaining: number;
  };
  pool: PoolPlayer[];
  soldIds: string[];
  wishlist: WishlistEntry[];
  squad: SquadEntry[];
};

/** Build a lookup of pool players by id for joining wishlist/squad rows. */
function indexPool(pool: PoolPlayer[]): Map<string, PoolPlayer> {
  return new Map(pool.filter((p) => p.id).map((p) => [p.id as string, p]));
}

export async function fetchFranchiseSnapshot(
  supabase: SupabaseClient<Database>,
  franchiseId: string,
): Promise<FranchiseSnapshot> {
  const [poolR, soldR, wishlistR, squadR, franchiseR, contactsR] =
    await Promise.all([
      supabase.from("players_pool").select("*").order("full_name"),
      supabase.from("squad_members").select("player_id"),
      supabase.from("wishlists").select("*").order("created_at", { ascending: false }),
      supabase
        .from("squad_members")
        .select("player_id, price, acquisition_type, display_as_owner")
        .eq("franchise_id", franchiseId)
        .order("created_at", { ascending: false }),
      supabase
        .from("franchises")
        .select("id, name, purse_total, purse_remaining")
        .eq("id", franchiseId)
        .maybeSingle(),
      supabase.rpc("my_squad_contacts"),
    ]);

  const pool = (poolR.data ?? []) as PoolPlayer[];
  const byId = indexPool(pool);

  const soldIds = (soldR.data ?? []).map((s) => s.player_id);

  const wishlist: WishlistEntry[] = (wishlistR.data ?? []).map((w) => ({
    ...w,
    player: byId.get(w.player_id) ?? null,
  }));

  const phoneById = new Map<string, string | null>();
  for (const c of contactsR.data ?? []) phoneById.set(c.player_id, c.phone);

  const squad: SquadEntry[] = (squadR.data ?? []).map((s) => ({
    player_id: s.player_id,
    sold_price: s.price,
    acquisition_type: s.acquisition_type,
    display_as_owner: s.display_as_owner ?? false,
    phone: phoneById.get(s.player_id) ?? null,
    player: byId.get(s.player_id) ?? null,
  }));

  const f = franchiseR.data;
  const franchise = {
    id: franchiseId,
    name: f?.name ?? "",
    purse_total: f?.purse_total ?? 0,
    purse_remaining: f?.purse_remaining ?? 0,
  };

  return { franchise, pool, soldIds, wishlist, squad };
}
