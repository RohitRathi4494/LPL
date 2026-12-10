/**
 * Automatic player-category assignment from self-reported stats.
 *
 * Rules transcribed from the LPL Season 1 category definitions. To adjust a
 * threshold, edit it HERE — this is the single source of truth for the logic.
 * The category VALUES themselves live in `league_settings.categories`; the
 * strings returned here must match those exactly: "Superstar" / "Category A" /
 * "Category B". The public landing page's "Category checker" mirrors this logic.
 *
 * LPL classification criteria (a player is placed in the HIGHEST category any one
 * discipline earns; Superstar and Category A both require 250+ matches):
 *   SUPERSTAR  — Batting: average above 40 AND 20,000+ career runs
 *                OR Bowling: 600+ wickets AND economy under 7
 *   CATEGORY A — Batting: average 35+
 *                OR Bowling: 300+ wickets AND economy 7.5 or better
 *   CATEGORY B — everyone who meets neither Superstar nor Category A.
 *
 * A non-bowler simply fails the bowling checks (0/NA wickets, NA economy → the
 * comparisons are false), and a non-batter fails the batting checks, so a player
 * is only ever lifted by a discipline they actually have numbers for.
 */

export type ComputedCategory = "Superstar" | "Category A" | "Category B";

/** Stats the categoriser reads (all stored as free text, may be "NA"/blank). */
export type CategoryStats = {
  matches_played?: string | null;
  runs_scored?: string | null;
  batting_average?: string | null;
  batting_strike_rate?: string | null;
  wickets_taken?: string | null;
  economy?: string | null;
};

/** Parse a free-text stat to a number, or NaN. Comparisons with NaN are false,
 *  so a missing/"NA" stat naturally fails every threshold. */
function num(v: string | null | undefined): number {
  if (v == null) return NaN;
  const n = Number(String(v).replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

export function computeCategory(p: CategoryStats): ComputedCategory {
  const matches = num(p.matches_played);
  const avg = num(p.batting_average);
  const runs = num(p.runs_scored);
  const wkts = num(p.wickets_taken);
  const eco = num(p.economy);

  // Superstar and Category A both require a substantial career (250+ matches).
  // A missing matches count (NaN) fails this, dropping the player to Category B.
  const experienced = matches >= 250;

  // --- Superstar -----------------------------------------------------------
  //   Batting: average above 40 AND 20,000+ career runs
  //   Bowling: 600+ wickets AND economy under 7
  const battingSuperstar = avg > 40 && runs >= 20000;
  const bowlingSuperstar = wkts >= 600 && eco < 7;
  if (experienced && (battingSuperstar || bowlingSuperstar)) return "Superstar";

  // --- Category A ----------------------------------------------------------
  //   Batting: average 35+
  //   Bowling: 300+ wickets AND economy 7.5 or better
  const battingA = avg >= 35;
  const bowlingA = wkts >= 300 && eco <= 7.5;
  if (experienced && (battingA || bowlingA)) return "Category A";

  // --- Category B (does not meet Superstar or Category A) ------------------
  return "Category B";
}
