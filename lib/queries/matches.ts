import { createPublicClient } from "@/lib/supabase/public";
import { mapPools, toPoolKey, type PoolKey } from "@/lib/pools/shared";
import type {
  Fixture,
  FixtureTeam,
  MatchStatus,
  ResultType,
  RosterTeam,
} from "@/lib/fixtures";

/**
 * Teams in each pool (`franchises.pool`) with their manual NRR. Powers the points
 * table (all assigned teams show, even before they play).
 */
export async function getFranchiseGroups(): Promise<
  Record<PoolKey, RosterTeam[]>
> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("franchises")
    .select("id, name, short_code, logo_url, pool, nrr")
    .order("name");
  if (error) {
    console.error("getFranchiseGroups:", error.message);
    return mapPools(() => []);
  }
  const groups = mapPools<RosterTeam[]>(() => []);
  for (const f of data ?? []) {
    const key = toPoolKey(f.pool);
    if (!key) continue;
    groups[key].push({
      id: f.id,
      name: f.name,
      short_code: f.short_code,
      logo_url: f.logo_url,
      nrr: f.nrr,
    });
  }
  return groups;
}

/**
 * All fixtures, resolved with each team's name + short_code, ordered by kickoff.
 *
 * `matches` and `franchises` are both anon-readable, but embedding two FKs to
 * the same table is fiddly, so we fetch franchises into a map and join in JS
 * (same approach as getPublicFranchises).
 */
export async function getFixtures(): Promise<Fixture[]> {
  const supabase = createPublicClient();

  const [{ data: matches, error: mErr }, { data: franchises, error: fErr }] =
    await Promise.all([
      supabase
        .from("matches")
        .select(
          "id, match_number, pool, stage, status, scheduled_at, ground, franchise_a_id, franchise_b_id, winner_id, result_margin, result_type, result_note",
        )
        .order("scheduled_at", { ascending: true }),
      supabase.from("franchises").select("id, name, short_code, logo_url"),
    ]);

  if (mErr) {
    console.error("getFixtures matches:", mErr.message);
    return [];
  }
  if (fErr) {
    console.error("getFixtures franchises:", fErr.message);
    return [];
  }

  const teamById = new Map<string, FixtureTeam>();
  for (const f of franchises ?? []) {
    teamById.set(f.id, {
      id: f.id,
      name: f.name,
      short_code: f.short_code,
      logo_url: f.logo_url,
    });
  }
  const unknown = (id: string): FixtureTeam => ({
    id,
    name: "TBD",
    short_code: null,
    logo_url: null,
  });

  return (matches ?? []).map((m) => ({
    id: m.id,
    match_number: m.match_number,
    pool: toPoolKey(m.pool),
    stage: m.stage,
    status: m.status as MatchStatus,
    scheduled_at: m.scheduled_at,
    ground: m.ground,
    teamA: teamById.get(m.franchise_a_id) ?? unknown(m.franchise_a_id),
    teamB: teamById.get(m.franchise_b_id) ?? unknown(m.franchise_b_id),
    winner_id: m.winner_id,
    result_margin: m.result_margin,
    result_type: (m.result_type as ResultType | null) ?? null,
    result_note: m.result_note,
  }));
}
