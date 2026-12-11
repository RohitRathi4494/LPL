import type { LeagueSettings } from "@/lib/types";
import { AUCTION_SELECTION_FEE } from "@/lib/registration";

/**
 * Placeholder tokens an admin can embed in popup copy (title, badge, body,
 * footnote, and stat tile value/label). They are substituted server-side in
 * /api/popup from the live `league_settings` row, so the popup always shows the
 * current fees / ages without editing the popup. Unknown tokens are left as-is.
 */
export const POPUP_TOKENS: { token: string; description: string }[] = [
  { token: "{{registration_fee}}", description: "Registration fee, e.g. ₹500" },
  { token: "{{selection_fee}}", description: "Auction selection fee, e.g. ₹2,500" },
  { token: "{{min_age}}", description: "Minimum age, e.g. 28" },
  { token: "{{min_age_plus}}", description: "Minimum age with +, e.g. 28+" },
  { token: "{{senior_age}}", description: "Senior age cutoff, e.g. 35" },
  { token: "{{age_as_of}}", description: "Age-eligibility date, e.g. 1 Dec 2026" },
  { token: "{{squad_min}}", description: "Minimum squad size" },
  { token: "{{squad_max}}", description: "Maximum squad size" },
  { token: "{{matchday_size}}", description: "Playing XI/matchday size" },
];

/** ₹ + Indian digit grouping. */
function rupee(n: number): string {
  return `₹${new Intl.NumberFormat("en-IN").format(n)}`;
}

/** "2026-12-01" -> "1 Dec 2026". Falls back to the raw string if unparseable. */
function humanDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Build the live {{token}} -> value map from league settings. */
export function buildPopupTokenMap(
  settings: LeagueSettings | null,
): Record<string, string> {
  const regFee = settings?.registration_fee ?? 500;
  const minAge = settings?.min_age ?? 28;
  const seniorAge = settings?.senior_age ?? 35;
  return {
    registration_fee: rupee(regFee),
    selection_fee: rupee(AUCTION_SELECTION_FEE),
    min_age: String(minAge),
    min_age_plus: `${minAge}+`,
    senior_age: String(seniorAge),
    age_as_of: humanDate(settings?.age_as_of ?? null),
    squad_min: String(settings?.squad_min ?? ""),
    squad_max: String(settings?.squad_max ?? ""),
    matchday_size: String(settings?.matchday_size ?? ""),
  };
}

/** Replace {{token}} occurrences; unknown tokens are left untouched. */
export function applyPopupTokens(
  text: string | null | undefined,
  map: Record<string, string>,
): string {
  if (!text) return "";
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (whole, key: string) => {
    const v = map[key.toLowerCase()];
    return v !== undefined && v !== "" ? v : whole;
  });
}
