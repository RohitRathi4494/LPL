import { NextResponse } from "next/server";
import { getLeagueSettings } from "@/lib/queries/settings";

/**
 * Public social links for the landing-page footer. The static landing page
 * (served from /public/landing) fetches this on load and reveals only the
 * icons that have a URL set. Admins edit the values at /admin/settings.
 */
export async function GET() {
  const settings = await getLeagueSettings();
  return NextResponse.json(
    {
      instagram: settings?.instagram_url ?? "",
      youtube: settings?.youtube_channel_url ?? "",
    },
    {
      headers: {
        // Cheap to serve, rarely changes — let the browser/CDN cache briefly.
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    },
  );
}
