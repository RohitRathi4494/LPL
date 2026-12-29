"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { POOL_KEYS, type Pools } from "@/lib/pools/shared";

/**
 * Save the drawn pools to `franchises.pool`, which drives fixtures and the
 * points table. Only a complete draw is accepted, so a save never leaves some
 * teams on an old pool. Admin only.
 */
export async function savePools(
  pools: Pools,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired — please sign in again." };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") return { error: "Admins only." };

  const { data: teams, error: loadErr } = await supabase
    .from("franchises")
    .select("id, short_code");
  if (loadErr || !teams) {
    console.error("savePools load:", loadErr?.message);
    return { error: "Could not save. Please try again." };
  }

  const idsByPool = POOL_KEYS.map((key) => {
    const codes = new Set(Array.isArray(pools?.[key]) ? pools[key] : []);
    return teams
      .filter((t) => t.short_code && codes.has(t.short_code.toUpperCase()))
      .map((t) => t.id);
  });
  const all = idsByPool.flat();
  if (all.length !== teams.length || new Set(all).size !== teams.length)
    return { error: "Every team needs a unique short code and a pool." };

  const results = await Promise.all(
    POOL_KEYS.map((pool, i) =>
      supabase.from("franchises").update({ pool }).in("id", idsByPool[i]!),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    console.error("savePools:", failed.error.message);
    return { error: "Not everything was saved. Please try again." };
  }
  revalidatePath("/admin/fixtures");
  revalidatePath("/fixtures");
  return { ok: true };
}
