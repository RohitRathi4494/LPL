import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { sponsorLabel } from "@/lib/site";

/**
 * Teams + sponsors for the static landing page (/public/landing), which fetches
 * this on load. Admins edit them at /admin/franchises and /admin/sponsors. On an
 * error the page keeps its built-in list, so failures are never cached.
 */
export async function GET() {
  const supabase = createPublicClient();
  const [franchisesR, sponsorsR] = await Promise.all([
    supabase.from("franchises").select("name, logo_url").order("name"),
    supabase
      .from("sponsors")
      .select("name, tier, logo_url, website_url")
      .order("display_order")
      .order("name"),
  ]);
  const error = franchisesR.error ?? sponsorsR.error;
  if (error) {
    console.error("GET /api/landing:", error.message);
    return NextResponse.json(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return NextResponse.json(
    {
      franchises: (franchisesR.data ?? []).map((f) => ({
        name: f.name,
        logo: f.logo_url,
      })),
      sponsors: (sponsorsR.data ?? []).map((s) => ({
        name: s.name,
        label: sponsorLabel(s.tier),
        logo: s.logo_url,
        url: s.website_url,
      })),
    },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
