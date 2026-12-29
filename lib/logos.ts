/**
 * Validate a submitted `logo_url`. "" clears it (null); a site-relative path or
 * an https URL is accepted; anything else returns undefined so the caller can
 * report an error.
 */
export function parseLogoUrl(
  raw: FormDataEntryValue | null,
): string | null | undefined {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  if (/^\/[\w-]/.test(v)) return v;
  return /^https:\/\/\S+$/i.test(v) ? v : undefined;
}
