import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildPopupTokenMap, applyPopupTokens } from "@/lib/popup/tokens";

export const dynamic = "force-dynamic";

type PopupStat = { value: string; label: string };

/**
 * Public site popup. The static landing page (served from /public/landing)
 * fetches this on load and shows the modal only if a popup is returned. Returns
 * the single currently-active popup — enabled AND within its optional
 * start/end window — or `null`. Admins edit popups at /admin/popup.
 *
 * The window is filtered explicitly here (not just via RLS) so the endpoint
 * always behaves publicly, even if an admin happens to be signed in.
 */
export async function GET() {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  // The active popup and league settings are independent reads.
  const [popupR, settingsR] = await Promise.all([
    supabase
      .from("site_popups")
      .select("id,title,badge,body,stats,cta_label,cta_href,footnote")
      .eq("enabled", true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gte.${nowIso}`)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("league_settings").select("*").limit(1).maybeSingle(),
  ]);

  const data = popupR.data;
  if (!data) {
    return NextResponse.json(null, {
      headers: { "Cache-Control": "public, max-age=30, s-maxage=60" },
    });
  }

  // Substitute {{token}} placeholders from live league_settings, so fee/age
  // tiles track the real numbers without re-editing the popup.
  const tok = buildPopupTokenMap(settingsR.data ?? null);
  const sub = (s: string | null | undefined) => applyPopupTokens(s, tok);

  const stats = (Array.isArray(data.stats) ? (data.stats as PopupStat[]) : [])
    .map((s) => ({ value: sub(s?.value), label: sub(s?.label) }))
    .filter((s) => s.value || s.label);

  return NextResponse.json(
    {
      id: data.id,
      title: sub(data.title),
      badge: sub(data.badge),
      body: sub(data.body),
      stats,
      cta_label: data.cta_label,
      cta_href: data.cta_href,
      footnote: sub(data.footnote),
    },
    { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } },
  );
}
