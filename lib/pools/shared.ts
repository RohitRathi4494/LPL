/** A team that can be dropped into a pool slot. */
export type PoolTeam = { code: string; name: string; logo: string };

/** The league's pools. These keys are also the DB values of `*.pool`. */
export const POOL_KEYS = ["A", "B", "C"] as const;
export type PoolKey = (typeof POOL_KEYS)[number];

/** Narrow an untrusted value to a pool key (anything else → null). */
export function toPoolKey(v: unknown): PoolKey | null {
  return POOL_KEYS.find((k) => k === v) ?? null;
}

/** Which team code sits in each ordered slot of each pool. */
export type Pools = Record<PoolKey, (string | null)[]>;

export const SLOTS_PER_POOL = 4;

/** Display names for the pools. */
export const POOL_LABELS: Record<PoolKey, string> = {
  A: "Pool A",
  B: "Pool B",
  C: "Pool C",
};

/** Build a value for every pool. */
export function mapPools<T>(fn: (key: PoolKey) => T): Record<PoolKey, T> {
  return { A: fn("A"), B: fn("B"), C: fn("C") };
}

export const EMPTY_POOLS: Pools = mapPools(() => Array(SLOTS_PER_POOL).fill(null));

/** Supabase Realtime broadcast channel — ephemeral sync, nothing is persisted. */
export const POOL_CHANNEL = "pool-creation";
/** Edit-side localStorage key so a refresh restores the arrangement. */
export const POOL_STORAGE_KEY = "lpl-pools-v2";

/** Build the draggable team list from franchise rows (a team needs a short code + logo). */
export function buildPoolTeams(
  franchises: { name: string; short_code: string | null; logo_url: string | null }[],
): PoolTeam[] {
  return franchises
    .map((f) => {
      const code = (f.short_code ?? "").toUpperCase();
      const logo = f.logo_url;
      if (!code || !logo) return null;
      return { code, name: f.name, logo };
    })
    .filter((t): t is PoolTeam => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Validate/normalise a loosely-typed pools payload (from storage / broadcast). */
export function normalisePools(raw: unknown, validCodes: Set<string>): Pools {
  const fix = (arr: unknown): (string | null)[] => {
    const out: (string | null)[] = Array(SLOTS_PER_POOL).fill(null);
    if (Array.isArray(arr)) {
      for (let i = 0; i < SLOTS_PER_POOL; i++) {
        const v = arr[i];
        if (typeof v === "string" && validCodes.has(v)) out[i] = v;
      }
    }
    return out;
  };
  const r = (raw ?? {}) as Partial<Record<PoolKey, unknown>>;
  // A team can only appear once across all pools — keep the first occurrence.
  const seen = new Set<string>();
  const dedupe = (arr: (string | null)[]) =>
    arr.map((c) => {
      if (c && !seen.has(c)) {
        seen.add(c);
        return c;
      }
      return null;
    });
  return mapPools((k) => dedupe(fix(r[k])));
}
