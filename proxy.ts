import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next.js 16 "proxy" convention (formerly "middleware"). Runs on every matched
// request to keep the Supabase auth session fresh — see lib/supabase/middleware.ts.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Session refresh is only needed to keep SIGNED-IN users (admins, auctioneers
     * and franchise owners) logged in. Those users only ever operate under the
     * route groups below — every auth-related screen (login, forgot/update/reset
     * password) already lives under /admin or /franchise, and the only auth-gated
     * public-looking route is /pools/edit (the admin pool editor; /pools itself is
     * a public read-only display and is intentionally NOT matched).
     *
     * Public pages (landing /, /register, /fixtures, /franchises, /sponsors, the
     * read-only /pools display, /auction/display, /auction/ticker and every
     * /api/* route) never have a session to refresh, so running the proxy on them
     * was pure overhead — an invocation + getUser() CPU on every public hit,
     * including each homepage load's /api/popup and /api/social sub-requests.
     *
     * Scoped route set: /admin, /franchise, /pools/edit.
     */
    "/admin/:path*",
    "/franchise/:path*",
    "/pools/edit/:path*",
  ],
};
