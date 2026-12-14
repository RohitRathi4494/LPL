# Vercel Hobby Usage Audit — LiveSport Premier League (LPL)

> **Status:** Phase 1 (audit only) complete — 2026-12-14. No code changed.
> **Scope:** Find everything in this codebase that consumes Vercel resources, estimate
> cost, and identify optimisations so the shared Hobby team stays well within limits —
> including a live auction / match day with 100–300 concurrent viewers.
> **Constraint:** 3 Next.js projects share ONE Vercel Hobby team. If any one exceeds a
> limit, Vercel pauses ALL 3 sites. Target for THIS project: ≤25% of each limit/month.

## Team-wide monthly limits & current usage (at audit time)

| Resource | Limit | Used (30 d) |
|---|---|---|
| **Fluid Active CPU** | 4 h | 1 h 30 m ← biggest risk |
| Function Invocations | 1 M | 114 K |
| CDN (Edge) Requests | 1 M | 148 K |
| Fast Origin Transfer | 10 GB | 0.78 GB |
| Fast Data Transfer | 100 GB | 5.35 GB |
| Fluid Provisioned Memory | 360 GB-hrs | 19.6 GB-hrs |
| Functions / Blob storage | 10 GB | 1.29 GB |
| Image Optimization transforms | 5 K | 1 |
| CDN Request CPU duration | 1 h | 28 s |

---

## Headline

**The biggest named risk — Active CPU during the auction — is already largely mitigated.**
The live auction and all public live screens (`/auction/display`, `/auction/ticker`) update via
**Supabase Realtime connected directly browser↔Supabase**, *not* through Vercel functions. So
200–300 spectators cost Vercel **one SSR render each on initial load, then zero for the next
3–4 hours**. No polling anywhere hits a Vercel route.

The real, findable costs are smaller and mostly *baseline* (every-request) rather than auction-specific:

1. **`proxy.ts` middleware runs on nearly every request** (incl. landing, `/api/*`, auction display)
   → the biggest pervasive invocation + CPU tax.
2. **All public pages are dynamic SSR** because the marketing layout + shared query helpers read
   `cookies()` for data that is public and rarely changes.
3. **The franchise-owner dashboard does a full `router.refresh()` (SSR round-trip) on every sale** —
   the one place where auction realtime *does* trigger Vercel work. ~85% of auction-day Active CPU,
   but only for the 12 owners.

Media is in good shape: `images.unoptimized: true` is set, player photos are compressed client-side
and served direct from R2 (not through Vercel), so **Image Optimization transforms ≈ 0**.

---

## 1. Rendering strategy

Infra fact: `lib/supabase/server.ts:15` calls `await cookies()`. **Any route that calls `createClient()`
directly or via a helper is forced into dynamic SSR.** No route uses `revalidate`, ISR, or `fetchCache`;
only two `force-dynamic` declarations exist.

| Route | Strategy | Why | Changes rarely? | ISR candidate? |
|---|---|---|---|---|
| `app/layout.tsx` | **Static** | fonts + metadata only | — | — |
| `app/(marketing)/layout.tsx` | **Dynamic** | `createClient()` in `auctionCompleted` (`:9`) + `getLeagueSettings()` (`:37`) read cookies → **forces all marketing children dynamic** | yes | **YES (keystone fix)** |
| `(marketing)/fixtures/page.tsx` | Dynamic | `getFixtures`/`getFranchiseGroups` + dynamic layout | yes (points table) | **YES** |
| `(marketing)/franchises/page.tsx` | Dynamic | `getPublicFranchises` + `getLeagueSettings` | yes (squads) | **YES** |
| `(marketing)/sponsors/page.tsx` | Dynamic | `getSponsorsByTier` + `getLeagueSettings` | yes (sponsors) | **YES** |
| `register/page.tsx` | Dynamic | explicit `force-dynamic` (`:14`) + `getLeagueSettings` | occasionally | marginal (wants live open/closed) |
| `pools/page.tsx` | Dynamic | `createClient()` | yes | low value (internal display) |
| `auction/display` + `auction/ticker` | Dynamic | `fetchAuctionSnapshot` (initial); then **realtime client-side** | live | **NO (correct as-is)** |
| `franchise/(dash)/page.tsx` | Dynamic | `requireFranchiseOwner` + per-user squad | — | NO (auth/per-user) |
| all `admin/(protected)/*` | Dynamic | `requireAdmin()` in layout; auth-gated | — | NO (auth) |

**Finding:** fixtures / franchises / sponsors read only **public, anon-readable** data but render
dynamically on every hit. They can't become ISR until the shared marketing layout stops reading cookies
— a layout that opts dynamic forces its whole subtree dynamic. **Severity: Med.**

## 2. Polling & realtime (most important)

**No polling hits any Vercel route.** Every "live" feature uses Supabase Realtime (direct browser→Supabase)
or is a purely client-side UI timer.

| Location | Mechanism | Hits Vercel? | Pauses when hidden? |
|---|---|---|---|
| `lib/auction/use-auction.ts:43` (display, ticker, admin console) | Supabase `postgres_changes` on `auction_state`/`franchises`/`squad_members` → debounced **client-side** `fetchAuctionSnapshot` (direct to Supabase) | **No** | n/a (Supabase socket) |
| `components/franchise/franchise-dashboard.tsx:312` | Realtime → **`router.refresh()`** on every `squad_members`/own-franchise change | **YES — full SSR re-render** | No |
| `components/pools/pool-editor.tsx:71` | `setInterval` 4 s → Supabase **broadcast** (not a Vercel route) | No | No |
| `components/site/countdown.tsx:66`, `countdown-chip.tsx:35`, `auction-ticker.tsx:83` | `setInterval` updating UI text only | No | No |
| landing `/api/social`, `/api/popup` | **one-time** fetch on page load (not polled), both CDN-cached | Yes (cache-absorbed) | n/a |

**Backend:** Supabase (Postgres + Realtime + Auth) — already provides the subscription path that replaces
polling without Vercel functions, and the code uses it.

### Auction-day load model

Per-render estimates: `/auction/display` SSR ≈ 0.15 s CPU (5 parallel queries + mapping 300 players ×
12 franchises), ~60 KB gzipped RSC payload. Franchise dashboard `router.refresh()` ≈ 0.2 s CPU (re-fetches
full ~300-player `getApprovedPool` + wishlist + squad), ~100 KB RSC.

**Scenario A — 200 viewers × 3 h, ~180 sales:**
- Viewers (display): 200 loads + ~200 reloads = **400 SSR** → ×0.15 s = **60 s CPU**; realtime after = **0 Vercel**.
- 12 owners × 180 sales = **2,160 `router.refresh()` SSR** → ×0.2 s = **432 s = 7.2 min CPU**.
- **Total ≈ 8.4 min Active CPU, ~5–6K invocations, ~370 MB transfer.**

**Scenario B — 300 viewers × 4 h, ~200 sales:**
- Viewers: 600 SSR → **90 s = 1.5 min CPU**.
- Owners: 12 × 200 = 2,400 SSR → **480 s = 8 min CPU**.
- **Total ≈ 9.5 min Active CPU, ~6K invocations, ~10K CDN requests, ~460 MB transfer.**

**% of monthly limits for ONE auction (Scenario B):**

| Resource | One auction | % of shared limit | % of this project's 25% target |
|---|---|---|---|
| **Active CPU** | **~0.16 h** | **~4%** of 4 h | ~16% of 1 h |
| Invocations | ~6K | 0.6% of 1M | 2.4% |
| CDN requests | ~10K | 1% of 1M | 4% |
| Fast Data Transfer | ~0.46 GB | 0.46% of 100 GB | 1.8% |

**Conclusion:** the only resource an auction meaningfully moves is **Active CPU**, and **~85% of it
(≈8 of ~9.5 min) is the franchise-dashboard `router.refresh()` storm** — 12 owners, not the 200–300
viewers. 3 auctions ≈ **0.48 h CPU ≈ 12% of the shared 4 h / ~48% of this project's 1 h target.**
The public-viewer path is already cheap by design. **Severity: Med (concentrated, fixable).**

## 3. API routes / server actions

| Route / action | Freq | Heavy work | Through-function transfer | Cache | Rate limit |
|---|---|---|---|---|---|
| `api/popup/route.ts` | public, per landing load | light (token replace); `force-dynamic`+cookies | no | `s-maxage=60` ✓ | none |
| `api/social/route.ts` | public, per load | negligible; cookie-dynamic via `getLeagueSettings` | no | `s-maxage=300` ✓ | none |
| `api/ics/route.ts` | public | trivial string build | ~1 KB | **NONE ✗** (deterministic — should cache) | none |
| `api/register/upload-doc/route.ts` | **public write** | buffers file, AWS SDK PUT to private R2 | **yes — bytes proxied (ingress+egress) = Fast Origin Transfer** | n/a | **none ✗** |
| `register/actions.ts submitRegistration` | **public write** | insert retry loop + **awaited nodemailer** (`:370`) + **awaited 8 s Pabbly fetch** (`:378`) | no | n/a | **none ✗** |
| `register/photo-actions.ts uploadPhoto` | **public write** | buffers image → R2 public PUT | **yes — bytes proxied** | n/a | **none ✗** |
| `admin/exports/[dataset]/route.ts` | admin | **ExcelJS in-function**; `select("*")` on players (`workbook.ts:82`); `squad_members` fetched **3×** for `all` (`:382/:393/:407`); `listUsers({perPage:1000})` | workbook buffer streamed | `no-store` | admin-gated ✓ |
| `franchise/{pool,wishlist}-export` | owner | ExcelJS; `select("*")`; wishlist fetch not parallelized | buffer streamed | `no-store` | owner-gated ✓ |
| `admin/announcements`, `registrations bulkApprove` | admin | **batched-8 awaited nodemailer + Pabbly** per recipient | no | n/a | admin-gated ✓ |

Heavy work locations: **ExcelJS → Vercel function** (admin/owner only, low volume). **Image compression →
browser** (good; no `sharp` in deployed code). **Nodemailer/Pabbly → Vercel function, awaited** (inflates
duration on the public registration path). No bcrypt (delegated to Supabase Auth). **Severity: Med** for
the public-write cluster, **Low** for admin exports.

## 4. Middleware (`proxy.ts`)

Matcher: `"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"`.

**Excludes** `_next/static`, `_next/image`, favicon, image extensions — but **runs on**: landing `/`,
`/register`, `/fixtures`, `/franchises`, `/sponsors`, `/auction/display`, `/auction/ticker`, `/pools`,
**every `/api/*` route**, `robots.txt`, `sitemap.xml`, `llms.txt`, `.ics`. Each run constructs a Supabase
client and calls `supabase.auth.getUser()` (`lib/supabase/middleware.ts:39`).

Session refresh is only needed to keep **admins and franchise owners** logged in — users who only operate
under `/admin` and `/franchise`. Running it on the entire public surface is pure overhead: an invocation +
~5–15 ms CPU on **every public hit**, including each of the 300 auction viewers' page loads. **Biggest
baseline (non-auction) tax. Severity: High** (pervasive, trivial fix). Fix: restrict matcher to
`/admin/:path*` + `/franchise/:path*`.

## 5. Images & media — *in good shape*

- **`images.unoptimized: true`** (`next.config.ts:56`). Image Optimization transforms ≈ **0**. If *off*,
  ~300 player photos × ~4 size buckets × ~2 formats ≈ **2,000–2,400 transforms/month** (~half the 5K
  allotment). **Keep `unoptimized`.**
- Player photos: compressed **client-side** (`lib/images/compress.ts` — canvas, max edge **500 px**,
  target **~120 KB**, WebP) → **Cloudflare R2**, served **directly from the R2 public URL**
  (`max-age=31536000, immutable`). Bytes go R2→browser — **not through Vercel, not the optimizer.**
  Sponsor logos/crests same pattern (`FRANCHISE_META` empty → initials fallback, zero crest requests today).
- Private docs (Aadhaar/payment): compressed client-side but **proxied through `api/register/upload-doc`**
  (deliberate, for mobile reliability) — small (<1 MB), one-time; minor Fast Origin Transfer.
- **Largest `public/` assets:** `landing/logo.png` **454 KB** (referenced 4×), byte-identical twin
  `brand/lpl-logo.png` 454 KB, `brand/lpl-logo.jpeg` 215 KB (3rd copy), `brand/og.png` 325 KB. `public/`
  total ≈ 2.4 MB, ~1 MB duplicate logo copies. No videos. three.js + Google Fonts load from **external
  CDNs** (not Vercel).
- **Not served but bloating deploys:** root `TEAMS/*.png` (up to **11.2 MB** each) and
  `LPL SEASON 1 TOURNAMENT DECK.pdf` **12.2 MB**. **Severity: Low.**

## 6. Cron jobs & background work

**No `vercel.json`, no crons, no scheduled functions.** WhatsApp is offloaded to an external Pabbly
webhook (not a Vercel cron). **Nothing to cost.** ✓

## 7. Caching headers

| Asset | Current | Should be |
|---|---|---|
| `api/social` | `s-maxage=300` | ✓ fine |
| `api/popup` | `s-maxage=60` | ✓ (could drop `force-dynamic`/cookies, raise to 300) |
| `api/ics` | **none** | `public, max-age=86400` (deterministic from query params) |
| fixtures/franchises/sponsors pages | dynamic, uncached | ISR `revalidate=300–3600` + on-demand `revalidatePath` on admin edits |
| R2 player photos | `immutable, 1yr` | ✓ excellent |
| `public/` static | Vercel default immutable hashing | ✓ |

## 8. Builds

No **Ignored Build Step** and no `vercel.json`. **Every commit builds** — including docs-only commits
(recent history has several doc/config-only commits, each triggering a full Next build). On Hobby, build
minutes are limited and builds are serial across the shared team. Add an Ignored Build Step (skip when only
`*.md`/docs changed). **Severity: Low–Med.**

## 9. Bots / abuse

- **Public write endpoints with zero rate limiting:** `api/register/upload-doc` (R2 PUT per hit),
  `register/actions.submitRegistration` (DB insert + **SMTP send** + **Pabbly fetch** per hit),
  `register/photo-actions.uploadPhoto` (R2 PUT). A script could spam these → invocations + CPU-seconds +
  R2 writes + outbound email. No Upstash/KV ratelimit in app code. **Severity: High.**
- Public GETs (`popup`, `social`, `ics`) are hammer-able but cached and cheap.
- `robots.ts` blocks `/admin /franchise /auction /api`; no heavy page is crawl-exposed. ✓

---

## Consolidated findings

| # | Finding | Resource | Est. monthly cost | Est. per auction day | Sev | Fix | Effort |
|---|---|---|---|---|---|---|---|
| 1 | Middleware runs on all public requests | Invocations + Active CPU | ~20–40K inv + ~5 min CPU (baseline) | +~600 inv/auction | **High** | Matcher → `/admin` + `/franchise` only | **XS** |
| 2 | Franchise dashboard full `router.refresh()` per sale | Active CPU + transfer | small off-day | **~8 min CPU + ~230 MB / auction** | **High** | Update from realtime payload / drop sold player client-side; or debounce + pause-when-hidden + narrow refetch | S–M |
| 3 | No rate limiting on 3 public writes | Invocations + CPU + email + R2 | abuse-dependent | abuse-dependent | **High** | Add IP/correlation rate limit | S |
| 4 | Public pages dynamic SSR (cookie-reading layout) | Active CPU + invocations | ~5–10 min CPU (baseline) | minor | **Med** | Anon non-cookie client in layout + helpers; `revalidate` + on-demand `revalidatePath` | M |
| 5 | Awaited email + 8 s Pabbly in `submitRegistration` | Active CPU (duration) | ~per-registration | n/a | **Med** | Fire-and-forget / move to webhook/queue | S |
| 6 | `api/ics` uncached | Invocations | small | small | Low | Add `Cache-Control` | XS |
| 7 | No Ignored Build Step | Build minutes | ~every commit | n/a | Med | Skip docs-only builds | XS |
| 8 | Exports `select("*")` + `squad_members` fetched 3× | CPU (admin) | low (admin only) | n/a | Low | Fetch once, narrow columns | S |
| 9 | 454 KB logo ×3 copies + multi-MB root originals | Data Transfer + deploy size | small | small | Low | Dedupe + shrink to WebP; stop deploying `TEAMS/` + deck PDF | S |

## Top 5 fixes by (resource saved ÷ effort)

1. **Narrow the middleware matcher to `/admin` + `/franchise`** (XS). Removes session-refresh invocation +
   CPU from *every* public request — landing, `/api/*`, and all 300 auction-viewer page loads. Biggest win
   per keystroke; near-zero risk (public pages never had a session to refresh).
2. **Add an Ignored Build Step** (XS). Stops docs/asset-only commits from consuming build minutes.
3. **Rate-limit the 3 public write endpoints** (S). Closes the only uncapped amplifier of CPU + invocations
   (and outbound email/R2 writes).
4. **Fix the franchise dashboard refresh** (S–M). Cuts ~8 min of Active CPU per auction — the dominant
   auction-day CPU item.
5. **Make fixtures/franchises/sponsors ISR** (M). Converts recurring public-page SSR cost into cache hits;
   pair with on-demand revalidation so admin edits still appear immediately.

(Plus two trivial riders: `api/ics` cache header, and dedupe/shrink the 454 KB logo + stop deploying the
root `TEAMS/` originals & 12 MB PDF.)

## Fixes that change user-visible behaviour (call-outs)

- **#2 Franchise dashboard:** switching from `router.refresh()` to applying the realtime payload
  client-side could make an owner's "sold players drop / purse updates" lag or diverge slightly from a full
  server re-fetch (e.g. a top-up that doesn't touch `squad_members`). The low-risk variant — **debounce the
  refresh (~1 s), pause when `document.hidden`, keep the full refetch** — preserves exact behaviour and
  still cuts CPU materially; the deeper variant (no SSR refetch at all) is faster but touches squad/purse
  display logic. **Needs a decision.**
- **#4 ISR public pages:** fixtures / franchises / sponsors / points table would reflect admin edits after
  the `revalidate` window (or instantly if `revalidatePath` is wired into admin save actions — recommended).
- **#5 Registration email decoupling:** confirmation email/WhatsApp would send a beat after the "registered"
  response instead of before it returns. Functionally identical to the user; marginally weaker delivery
  guarantee (mitigate with logging/retry).
- Everything else (#1, #3, #6, #7, #8, #9) is **invisible to users.**

---

## Phase 2 ground rules (not yet started)

- Work on branch `perf/vercel-limits`, one commit per approved fix.
- Do NOT change business logic, auction rules, pricing, auth, DB schema, or env vars unless explicitly approved.
- Do NOT delete data or files in storage.
- Keep the UI the same unless an approved change requires otherwise.
- Verify: `npm run build` passes; re-run the auction-day load model (before vs after); manually test the
  live auction flow, admin→public reflection, photo upload, and registration.

**Awaiting approval on which numbered items to implement, and the #2 variant choice.**

---

# Phase 2 — Implemented (branch `perf/vercel-limits`, 2026-12-14)

One commit per fix. #3 is a proposal only (not implemented — awaiting approval).

## What changed

| # | Commit | Effect |
|---|---|---|
| 1 | proxy matcher → `/admin`, `/franchise`, `/pools/edit` only | Session-refresh middleware no longer runs on any public request (landing, /register, /api/*, auction screens). Daily middleware CPU → ~0. |
| 2 | Franchise dashboard client refetch | `router.refresh()` (full SSR) on every sale replaced by a client-side Supabase refetch of identical data; events coalesced (1 refetch/sale), paused while tab hidden. ~0 Vercel SSR per sale. |
| 4 | Marketing ISR + popup cache | `/fixtures` `/franchises` `/sponsors` now ISR (cookie-free public client in layout + helpers); `/api/popup` dropped `force-dynamic`, now `s-maxage=300`. Admin saves call `revalidatePath` so edits still appear immediately. |
| 5 | Registration `after()` | Confirmation email + Pabbly WhatsApp moved off the request critical path (still guaranteed to run, still logged). |
| 6 | `/api/ics` `max-age=86400` | CDN-cached. |
| 7 | `scripts/vercel-ignore-build.sh` | Skips builds on docs-only commits (needs dashboard wiring — see below). |
| 8 | Exports | `squad_members`/franchises fetched once per export (was 3–4×); players `select("*")` → explicit columns. |
| 9 | Logo + `.vercelignore` | 465 KB logo ×2 → one 86 KB PNG; `TEAMS/` + 12 MB deck excluded from deploys (kept in repo). |

## Route rendering: before → after (`npm run build`, exit 0)

| Route | Before | After |
|---|---|---|
| `/fixtures` | ƒ Dynamic (cookie-forced SSR) | ○ **ISR, revalidate 5m** |
| `/franchises` | ƒ Dynamic | ○ **ISR, revalidate 5m** |
| `/sponsors` | ƒ Dynamic | ○ **ISR** (5m — floored by the shared layout's 300s) |
| `/api/popup` | ƒ `force-dynamic`, weak cache | ƒ handler, **CDN `s-maxage=300`** |
| `/api/social` | ƒ (cookie-dynamic) | ƒ handler, `s-maxage=300` (now cookie-free) |
| `/api/ics` | ƒ, no cache | ƒ handler, **`max-age=86400`** |
| Proxy (middleware) | ran on ALL non-asset requests | runs only on `/admin`, `/franchise`, `/pools/edit` |
| everything else | unchanged | unchanged (admin/franchise/auction stay ƒ by design) |

## CPU estimate: before → after

**Daily baseline (non-auction):** was ~3 min/day **and climbing with traffic** (every homepage visit = 3 middleware hits + dynamic SSR + a popup function call). After: middleware ≈ **0**; function baseline is ISR regenerations (~12/hr/page) + cache-miss popup/social only — **well under 1 min/day and FLAT with traffic** (the CDN absorbs growth). ✅ targets met (daily < 1 min; function CPU no longer scales with traffic).

**One auction day (Scenario B — 300 viewers × 4 h, 12 owners, ~200 sales):** was ~9.5 min Active CPU, ~8 min of it the 12 owners' `router.refresh()` storm (2,400 SSR). After: owner updates are client-side Supabase reads (0 Vercel) → auction-day Active CPU ≈ **~1.5 min** (just the viewers' initial `/auction/display` SSR, unchanged and already cheap). **~84% reduction.** Middleware also no longer runs on the ~600 viewer page loads.

## #3 — Rate limiting on the 3 public write endpoints (PROPOSAL — not implemented)

Targets: `api/register/upload-doc` (R2 PUT), `register/actions.submitRegistration` (DB insert + email + Pabbly), `register/photo-actions.uploadPhoto` (R2 PUT).

**Lightest option, no new paid service — a Postgres fixed-window limiter in the existing Supabase DB:**
- A `rate_limits` table keyed by `(bucket, ip_hash, window_start)` with a `count`, plus a `SECURITY DEFINER` RPC `rate_limit_hit(bucket text, ip_hash text, limit int, window_seconds int)` that upserts + returns whether the caller is over the limit. RLS: no direct client access; only the RPC (staff/anon-invokable) touches it.
- Each write endpoint hashes the caller IP (`x-forwarded-for`, already available via `headers()`) with a server secret and calls the RPC first; over-limit → `429` before any R2 PUT / email / Pabbly work.
- Suggested limits: uploads ~10/min/IP, registration submit ~5/min/IP + a softer daily cap. Tunable as constants.
- Cost: one fast indexed upsert per write (negligible), reuses Supabase, no Upstash/KV/paid add-on. A periodic cleanup of old windows can piggyback on any admin action or a simple `delete where window_start < now() - interval`.
- Alternative considered: Vercel's built-in WAF/rate-limit rules (no code, but the useful tier is paid) and in-memory limiting (useless on serverless — no shared state). The Postgres limiter is the lightest zero-new-service fit.

**Awaiting approval before implementing.**

## Must configure outside the code

1. **Vercel → Project → Settings → Git → Ignored Build Step** = `bash scripts/vercel-ignore-build.sh` (enables #7).
2. Nothing else — no env var, schema or Supabase change was made. ISR + the public client use the existing `NEXT_PUBLIC_SUPABASE_*` vars.

## Manual test checklist (runtime flows not drivable here)

- [ ] Live auction: a sale updates `/auction/display`, `/auction/ticker` and all 12 owner dashboards within ~1 s; owner purse/squad/pool correct; background (hidden) owner tab catches up on return.
- [ ] Admin edit → public reflection: change a fixture/result/franchise name/social link → `/fixtures` `/franchises` `/sponsors` update immediately (revalidatePath), and within 5 min without an edit.
- [ ] Registration: submit → success returns fast; confirmation email + WhatsApp still arrive (now a beat later); check logs for send errors.
- [ ] Photo + Aadhaar/payment doc upload still work.
- [ ] Admin + franchise login/logout and franchise password reset still keep sessions (middleware still covers these routes).
- [ ] Logo looks unchanged in header, register page, big screen, favicon, and the email inline logo.
