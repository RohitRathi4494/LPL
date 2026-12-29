/**
 * Franchise presentation helpers.
 *
 * Franchise identity — name, short code AND logo — is owned by the `franchises`
 * DB table (`name`, `short_code`, `logo_url`) and edited at /admin/franchises.
 * Never hard-code a team name or crest path in the app: read `logo_url` and fall
 * back to `initialsOf(name)` when it is null.
 */

/** Initials fallback (e.g. "Bengal Tigers" → "BT") when no logo is available. */
export function initialsOf(name: string): string {
  return name
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
