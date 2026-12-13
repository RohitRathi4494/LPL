# BPCCL — Complete Portal Documentation

> **Purpose.** This is the single, complete reference for the **BallPark Corporate Cricket
> League (BPCCL) Season 1** platform. It is written so a new human developer **or** an AI
> coding agent can understand the entire working of the portal — every route, every
> feature, every table, every RPC, every server action, and every configuration knob —
> without needing to reverse-engineer the codebase first.
>
> **Heritage.** This platform was forked from the USCL (Urban Sports Champions League,
> Season 2) codebase and rebranded for BallPark. The shared *engine* (auction, registration
> core, RLS model, exports, franchise portal, pools) carries over unchanged in behaviour;
> brand facts, league numbers and the backend are BallPark's own. Historical USCL references
> survive in the dated SQL migration files (as applied history) — treat those as history.
> All *application* code reads brand facts from **`lib/league.config.ts`** and league numbers
> from the **`league_settings`** DB table.
>
> **Authority / freshness.** The body of this document was first produced on **2026-10-05**
> from the source files and given a full BallPark re-brand pass on **2026-12-01**. Where the
> live code diverges from older narrative in `CLAUDE.md`, **the code is authoritative** and
> the divergence is flagged inline. For anything not covered here, the source of truth is, in
> order: the migrations in `supabase/migrations/`, the code under `app/` + `lib/` +
> `components/`, then `CLAUDE.md`. **§13** is the reusable client-onboarding checklist; **§14**
> records the features this fork added on top of the inherited USCL engine.
>
> **Companion docs.** `CLAUDE.md` (project context + decision log + change history),
> `DATA_MODEL.md` (schema narrative), `PROJECT_PLAN.md` (phased roadmap),
> `PROMPTS.md` (build prompts), `SETUP.md` (environment setup), `README.md` (quickstart).

---

## Table of Contents

1. [What This Project Is](#1-what-this-project-is)
2. [Scale & Key Numbers](#2-scale--key-numbers)
3. [Roles & Access Model](#3-roles--access-model)
4. [Repository Map](#4-repository-map)
5. [Data Model (Supabase / Postgres)](#5-data-model-supabase--postgres)
6. [Public Site & Player Registration](#6-public-site--player-registration)
7. [Admin Portal](#7-admin-portal)
8. [Auction System](#8-auction-system)
9. [Franchise Owner Portal & Pool Creation](#9-franchise-owner-portal--pool-creation)
10. [Infrastructure, Config & Design System](#10-infrastructure-config--design-system)
11. [Not Yet Built & Known Gaps](#11-not-yet-built--known-gaps)
12. [Developer Setup & Workflow](#12-developer-setup--workflow)
13. [Client Onboarding Checklist (Phase-wise)](#13-client-onboarding-checklist-phase-wise)
14. [Delta — Features Added in the Ballpark (BPCCL) Fork](#14-delta--features-added-in-the-ballpark-bpccl-fork)

---

## 1. What This Project Is

A full digital platform for the **BallPark Corporate Cricket League (BPCCL) Season 1**, a
franchise cricket league in which corporate/company-backed teams compete, played at **The
BallPark**. Mock-currency auction (no real money changes hands in the draft).

**Real-world process the platform supports, in order:**

1. **Sponsor promotion** — sponsors are pitched/onboarded offline; the site showcases them.
2. **Player registration** — players self-register via a public form, pay the fee by UPI, and
   submit a CricHeroes profile link + identity/payment docs among other details.
3. **Admin review & categorization** — admins review each registrant, verify identity +
   payment, assign a category (**Marquee / Category A / Category B**), and approve or reject.
4. **Auction setup** — owners, retentions, and a legend slot are locked per franchise;
   per-category base prices and RTM eligibility are configured.
5. **Live auction** — all franchises bid (verbally in the room; the software is the
   system-of-record + projector/stream display). Squads are built from the approved pool.
6. **Team lists released** — squads are published publicly once the auction concludes.
7. **Match scheduling → live matches** — fixtures + per-group points table are **built** (§14); live
   ball-by-ball scoring + public scorecards are **not yet built** (§11).

> **Current phase.** BallPark Season 1 is in the **pre-launch / registration** stage: the DB
> ships with the baseline placeholders (8 `Team N` franchises, registration **open**, dates
> not yet announced). The home page, `/register`, `/ballpark`, `/fixtures` and the portals are
> all live; real franchise names, crests, finalised numbers and dates are entered through the
> admin portal + `lib/league.config.ts` as they're confirmed (see §13).

**CricHeroes constraint.** There is no official CricHeroes API. Players submit their
CricHeroes profile URL as plain text; admins open it manually to inform category
assignment. Live scoring (when built) is this platform's own engine — it does **not**
scrape or mirror CricHeroes.

---

## 2. Scale & Key Numbers

All of these are **configurable** (stored in the single `league_settings` row, admin-editable),
**not hardcoded**. BallPark Season 1 baseline values (placeholders set by the baseline +
`bpccl_league_rules` migrations — change them in the admin portal before going live):

| Setting | Baseline value | Notes |
|---|---|---|
| Franchises | **8** (placeholder) | `franchise_count`; baseline seeds `Team 1…N` / `T1…TN`. Set the real count + names. |
| Auction currency | Mock "points" (plain integers) | No real money in the auction. |
| Starting purse per franchise | `default_purse` (migrated default) | Admin-editable; confirm the real purse. |
| Top-ups | `topup_1` then `topup_2` | One-time each; confirm amounts. |
| Squad min / max | **17 / 20** | `squad_max` enforced in SQL; `squad_min` advisory (console label only). |
| Matchday size | **13** (`matchday_size`) | Composition caps stored, not yet auto-enforced (§14). |
| Categories | **Marquee, Category A, Category B** | `league_settings.categories` (auction bidding order). |
| Registration fee | **₹500** | Paid by **UPI** at registration (UTR + screenshot captured); `registration_fee`. |
| Age rule | **35+ as of `age_as_of` (1 Jan 2027)**; up to 3 aged 30–34 per team | `min_age`=30, `senior_age`=35, `young_player_cap`=3. |
| RTM | 1 per eligible (Season-1) franchise, max 2 against any one team | `rtm_per_franchise`, `rtm_max_against`. |
| Registration open? | **true** (open) | `registration_open`; flip false post-auction. |

> **"Legend" vs player categories.** The three *player categories* are Marquee / A / B. The word
> "legend" still appears in the **engine** as an *acquisition type* (`squad_members.acquisition_type
> = 'legend'`) and a per-slot price (`legend_base_price`) — i.e. the one "legend" lock slot per team
> in Auction Setup. That is a squad-building slot, **not** a player category.

---

## 3. Roles & Access Model

Access is role-based. Roles live in `profiles.role` (`CHECK in ('admin','franchise_owner','auctioneer','scorer')`).
**Players never get an account** — registration is a frictionless public form.

| Role | Access |
|---|---|
| **Public visitor** | Home, sponsors, registration form, public franchise/squad pages, (future) fixtures & live scorecards, the pool-creation display, the auction big screen & stream ticker. |
| **League Admin** | Everything — registration review, category assignment, franchise management, auction setup & console, all-squads, notify-players email, exports, pools editor. |
| **Franchise Owner** | Their own franchise portal (pool browsing, private wishlist, their built squad with contacts). Read-only elsewhere. No bidding console (bidding is verbal). |
| **Auctioneer** | The auction console (may be the same person as Admin). |
| **Scorer** | (Future) ball-by-ball scoring console for assigned matches. |

**Enforcement is two-layered:**

- **App layer** — guards in `lib/auth.ts`: `requireAdmin()`, `requireFranchiseOwner()`,
  `getCurrentProfile()`. Route-group layouts call these (e.g. `app/admin/(protected)/layout.tsx`
  gates every admin page). Server actions re-verify `getUser()` + role.
- **Database layer (authoritative)** — Postgres **Row Level Security** on every table, driven
  by SECURITY DEFINER helpers `current_app_role()`, `current_franchise_id()`, `is_auction_staff()`.
  Even if an app guard were bypassed, RLS blocks unauthorized reads/writes.

> **Route handlers bypass layouts.** Any `route.ts` (exports, franchise CSV/XLSX, password
> reset) re-implements its guard inline because it is not wrapped by the `(protected)` layout.

---

## 5. Data Model (Supabase / Postgres)

All money/purse/price/bid values are **plain integers in "mock-currency units"** (no decimals,
no real money). Nothing league-configurable is hardcoded in application code — it all lives in
the single `league_settings` row and is admin-editable. RLS is enabled on every table from the
initial migration.

### Role model (SQL helpers)

Three SECURITY DEFINER helpers drive every policy and RPC gate:

- **`current_app_role() → text`** — `select role from profiles where id = auth.uid()`.
  SECURITY DEFINER so a policy on `profiles` doesn't recurse. Granted to `anon, authenticated`.
  Returns NULL for anon.
- **`current_franchise_id() → uuid`** — `select franchise_id from profiles where id = auth.uid()`.
  Granted to `anon, authenticated`. NULL for admins (they have no franchise).
- **`is_auction_staff() → boolean`** — `select coalesce(current_app_role() in ('admin','auctioneer'), false)`.
  Granted to `authenticated`. The `coalesce(..., false)` was a **security fix** (migration
  `20260827040000`): previously a NULL role made `not is_auction_staff()` evaluate to NULL,
  letting anon slip past the guard inside SECURITY DEFINER RPCs.

### 5.1 Tables

#### `league_settings` — single-row table of configurable league numbers

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` | — |
| `season` | text | NOT NULL | Season label. DDL default is inherited (`'Season 2'`); the **BallPark baseline sets it to `'Season 1'`** |
| `franchise_count` | int | NOT NULL (→14) | Number of franchises (**live 14**; default originally 16) |
| `purse_per_franchise` | int | NOT NULL (→175000) | Legacy starting purse |
| `squad_min_per_franchise` | int | NOT NULL (→17) | Legacy min squad (superseded by `squad_min`) |
| `squad_max_per_franchise` | int | NOT NULL (→22) | Legacy max squad (superseded by `squad_max`) |
| `categories` | jsonb | NOT NULL | **BallPark: `["Marquee","Category A","Category B"]`** (auction bidding order) |
| `base_price` | jsonb | NOT NULL | Auction opening price per category. **Seed all 0** — admin sets real values from the setup UI |
| `bid_increment` | int | NOT NULL, `20` | Legacy global bid step |
| `created_at` | timestamptz | NOT NULL, `now()` | Every RPC picks "the" settings row via `order by created_at asc limit 1` |
| `registration_fee` | int | NOT NULL | **BallPark: ₹500.** Paid by UPI at registration (UTR + screenshot captured) |
| `default_purse` | int | NOT NULL | Purse each franchise starts/resets to (migrated default; confirm real value) |
| `topup_1` | int | NOT NULL | Top-up 1 amount (one-time) |
| `topup_2` | int | NOT NULL | Top-up 2 amount (one-time) |
| `squad_min` | int | NOT NULL (→17) | Min squad (console label; **not enforced** by RPCs — advisory) |
| `squad_max` | int | NOT NULL (→20) | Max squad — **enforced by `sell_player`/`sell_player_rtm`** |
| `retention_base_price` | jsonb | NOT NULL | Per-category retention lock price (seed all 0) |
| `owner_base_price` | jsonb | NOT NULL | Per-category owner lock price (seed all 0) |
| `legend_base_price` | jsonb | NOT NULL | Per-category legend-slot lock price (seed all 0) |
| `step_price` | jsonb | NOT NULL, `'{}'` | Per-category live-bid step. BallPark seed `{"Marquee":1000,"Category A":500,"Category B":500}` |
| `registration_closes_at` | timestamptz | nullable | **BallPark: NULL** (not yet announced) |
| `auction_day_at` | timestamptz | nullable | **BallPark: NULL** (not yet announced) |
| `season_starts_at` | timestamptz | nullable | Exact season start once locked (currently NULL) |
| `season_starts_note` | text | nullable | **BallPark: NULL** |
| `registration_open` | boolean | NOT NULL, `true` | **BallPark: `true`** (open; flip false post-auction) |
| `rtm_per_franchise` | int | NOT NULL, `1` | RTMs each eligible (Season-1) team may spend |
| `rtm_max_against` | int | NOT NULL, `2` | Max RTMs usable against any one team |
| *(BallPark-added)* `matchday_size`, `young_player_cap`, `age_as_of`, `min_age`, `senior_age`, `core_category_cap`, `matchday_category_cap`, `upi_id`, `upi_qr_url`, `ground_*`, `hero_video_r2_key`, `hero_poster_r2_key`, `stat_*`, `youtube_channel_url`, `legends_also_trained`, `removal_contact_email` | — | — | Rules, UPI collection + ground/trust fields added in this fork — see **§14**. |

Seeded with one row (`insert ... where not exists`); the **BallPark baseline migration** then resets
the row to Season-1 values.

> **Two parallel squad-size column pairs exist.** `squad_min` / `squad_max` are the **live**
> ones used by the RPCs and snapshot; `squad_min_per_franchise` / `squad_max_per_franchise`
> are legacy but still present. `squad_max` is the only squad bound actually enforced in SQL.

#### `profiles` — auth-linked RBAC (extends `auth.users`)

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK → `auth.users(id)` CASCADE | Auth user |
| `full_name` | text | nullable | — |
| `role` | text | NOT NULL, CHECK `in ('admin','franchise_owner','auctioneer','scorer')` | RBAC role |
| `franchise_id` | uuid | nullable → `franchises(id)` SET NULL | Only for `franchise_owner` |
| `created_at` | timestamptz | NOT NULL, `now()` | — |

#### `franchises`

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` | — |
| `name` | text | NOT NULL | Team name |
| `short_code` | text | nullable | e.g. "GS" |
| `logo_url` | text | nullable | — |
| `owner_name` | text | nullable | Legacy single-owner text (owners now derived from `squad_members`) |
| `purse_total` | int | NOT NULL | Total purse (rises with top-ups) |
| `purse_remaining` | int | NOT NULL | Remaining purse (decremented on locks/sales) |
| `created_at` | timestamptz | NOT NULL, `now()` | — |
| `topup_1_used` | boolean | NOT NULL, `false` | Top-up 1 applied |
| `topup_2_used` | boolean | NOT NULL, `false` | Top-up 2 applied |
| `played_season_1` | boolean | NOT NULL, `false` | Existing (Season-1) team → eligible for RTM |
| `rtm_used` | int | NOT NULL, `0` | RTMs this team has spent |
| `rtm_against_count` | int | NOT NULL, `0` | RTMs used against this team |

Seeded by the **BallPark baseline migration** with `generate_series(1, franchise_count)` as
**"Team N"/"TN"** (8 placeholder teams). Rename + add crests via the admin portal. *(BallPark
also adds `pool` — group A=Boundary/B=Wicket — and manual `nrr` for the points table; see §14.)*

#### `players` — the registration pool

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` | — |
| `full_name` | text | NOT NULL | Title-cased on submit + backfilled via `initcap()` |
| `phone` | text | NOT NULL | Indexed; duplicate-check source |
| `email` | text | nullable | Personal email (confirmation goes here) |
| `age` | int | NOT NULL | Populated from DOB at submit; admin-editable; Oct–Dec 1991 cohort forced to 35 |
| `dob` | date | nullable | Date of birth |
| `locality` | text | nullable | Legacy (not collected by v2 form) |
| `role` | text | **nullable**, CHECK list | Legacy single role (made nullable in v2; NULL satisfies the CHECK) |
| `roles` | text[] | NOT NULL, `'{}'` | Multi-select playing roles (v2) |
| `batting_style` | text | nullable | Mostly empty (derived from `roles` in app) |
| `bowling_style` | text | nullable | Mostly empty (derived from `roles`) |
| `previous_team` | text | nullable | Legacy |
| `cricheroes_url` | text | nullable | CricHeroes profile link |
| `linkedin_url` | text | nullable | — |
| `preferred_category` | text | nullable | Self-assessed (legacy) |
| `assigned_category` | text | nullable | Admin/auto-assigned category (drives base prices) |
| `status` | text | NOT NULL, `'pending'`, CHECK `in ('pending','approved','rejected')` | Review status |
| `rejection_reason` | text | nullable | Recorded by admin, emailed to player |
| `photo_url` | text | nullable | Player photo (public bucket) |
| `medical_injury` | text | nullable | Legacy |
| `achievements` | text | nullable | Legacy |
| `company` | text | nullable | Employer |
| `work_email` | text | nullable | — |
| `tshirt_size` | text | nullable | v2 |
| `lower_size` | text | nullable | v2 |
| `jersey_number` | text | nullable | v2 |
| `jersey_name` | text | nullable | v2 |
| `registration_fee_agreed` | boolean | NOT NULL, `false` | Mandatory fee-agreement checkbox |
| `registration_code` | text | nullable, UNIQUE | `BPCCL1-XXXXXX` code (prefix from `league.config.ts`) |
| `matches_played`, `runs_scored`, `batting_average`, `batting_strike_rate`, `wickets_taken`, `bowling_strike_rate`, `economy` | text (×7) | nullable | Self-reported career stats stored as **text** (allows "NA"); admin-editable |
| `photo_url` | text | nullable | Player photo **public URL**. **Now served from Cloudflare R2** (`pub-…r2.dev`); Supabase `player-photos` is the fallback target only. (Listed earlier among v2 fields.) |
| `aadhaar_verified` | boolean | NOT NULL, `false` | **Admin identity-verification flag** (replaces storing the Aadhaar image). Backfilled `true` for prior uploaders. |
| `aadhaar_last4` | text | nullable | Optional last-4-digits reference (admin-entered); the image is never stored. |
| `aadhaar_path` | text | nullable | **Deprecated/emptied.** Was the object path in the private `player-aadhaar` bucket; all values nulled + files deleted (2026-10-23). Column kept, no longer written. |
| `aadhaar_reminded_at` | timestamptz | nullable | **Deprecated.** Legacy reminder-sent stamp; the reminder flow was removed. |
| `submitted_at` | timestamptz | NOT NULL, `now()` | — |
| `reviewed_at` | timestamptz | nullable | — |
| `reviewed_by` | uuid | nullable → `profiles(id)` SET NULL | Reviewing admin |
| *(BallPark-added)* `aadhaar_doc_key`, `payment_screenshot_key` (private R2 keys), `payment_utr` (UNIQUE), `payment_amount`, `payment_verified` (+`_at`/`_by`), `consent_at`, `sleeve_type`, `professional_cricket_history`, `medical_history` | mixed | — | UPI payment capture + private identity/payment docs + kit/history fields added in this fork — see **§14**. None are exposed on `players_public`. |

Indexes: `players_status_idx (status)`, `players_phone_idx (phone)`, unique `players_registration_code_key`,
unique `players_payment_utr_key` (BallPark; `payment_utr` where not null).

> **Registration guard (BallPark).** A `BEFORE INSERT` trigger `players_registration_guard()` forces
> every review/verification field (`status`, `assigned_category`, `reviewed_*`, `rejection_reason`,
> `aadhaar_verified`, `payment_verified*`) to safe defaults unless the inserter is auction staff — so a
> public (anon) registration can never self-approve. See §14.

#### `auction_state` — single current-state row the room subscribes to

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `status` | text | NOT NULL (→`'setup'`), CHECK `in ('setup','in_progress','paused','completed')` | Auction lifecycle |
| `current_player_id` | uuid | nullable → `players(id)` SET NULL | Player on the block |
| `current_category` | text | nullable | Category flow currently being auctioned |
| `current_bid` | int | nullable | Live tracked bid |
| `current_bid_franchise_id` | uuid | nullable → `franchises(id)` SET NULL | Current highest bidder |
| `current_result` | text | nullable, CHECK `null or in ('sold','unsold')` | On-block sale result for the big screen |
| `current_result_franchise_id` | uuid | nullable → `franchises(id)` SET NULL | Winning team of last result |
| `current_result_amount` | int | nullable | Sold amount |
| `current_result_via_rtm` | boolean | NOT NULL, `false` | Last sale was via RTM (drives "Sold via RTM" tag) |
| `round` | int | NOT NULL, `1` | Supports a second round for unsold |
| `updated_at` | timestamptz | NOT NULL, `now()` | — |

Seeded with one row.

#### `squad_members` — single source of truth for team membership

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `franchise_id` | uuid | NOT NULL → `franchises(id)` CASCADE | Team |
| `player_id` | uuid | NOT NULL, **UNIQUE** → `players(id)` CASCADE | Player (sold once) |
| `acquisition_type` | text | NOT NULL, CHECK `in ('owner','retention','legend','auction')` | How acquired |
| `price` | int | NOT NULL, `0` | Amount deducted from purse |
| `category_at_acquisition` | text | nullable | Player's category when acquired |
| `display_as_owner` | boolean | NOT NULL, `false` | Portal shows a legend-slotted owner as Owner (type untouched) |
| `display_order` | int | nullable | **Manual sort key** (lower first; NULL → default type-rank ordering) |
| `created_at` | timestamptz | NOT NULL, `now()` | — |

Index `squad_members_franchise_idx (franchise_id)`.

#### `auction_log` — append-only history (audit + Undo)

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `action` | text | NOT NULL, CHECK (see enums) | What happened |
| `player_id` | uuid | nullable → `players(id)` SET NULL | — |
| `franchise_id` | uuid | nullable → `franchises(id)` SET NULL | — |
| `amount` | int | nullable | Price/refund/top-up amount |
| `payload` | jsonb | NOT NULL, `'{}'` | Snapshot so Undo can reverse precisely (e.g. `squad_member_id`, `category`, `which`, `primary_franchise_id`, `price_paid`/`refund`) |
| `undone_at` | timestamptz | nullable | Set when this action is undone |
| `created_at` | timestamptz | NOT NULL, `now()` | — |

Index `auction_log_created_idx (created_at desc)`.

#### `sponsors`

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `name` | text | NOT NULL | — |
| `tier` | text | nullable, CHECK (see enums) | Sponsorship tier |
| `logo_url` | text | nullable | e.g. `/sponsors/no-belly.png` |
| `website_url` | text | nullable | — |
| `display_order` | int | NOT NULL, `0` | Sort |

**BallPark: no seeded sponsors** — the baseline migration wipes all inherited USCL sponsor rows.
Sponsors are entered through the admin portal. Tiers (`SPONSOR_TIERS`, `lib/site.ts`): Title,
Co-title, Associate, **Style Partner**, Statistics Partner, Healthcare Partner, Media Partner,
Ground Partner.

#### `sponsor_enquiries`

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `contact_name` | text | NOT NULL | — |
| `company` | text | NOT NULL | — |
| `email` | text | NOT NULL | — |
| `phone` | text | nullable | — |
| `tier_interest` | text | nullable | Free text / tier |
| `message` | text | nullable | — |
| `status` | text | NOT NULL, `'new'`, CHECK `in ('new','contacted','closed')` | Triage |
| `created_at` | timestamptz | NOT NULL, `now()` | — |

Index `sponsor_enquiries_status_idx (status)`.

#### `wishlists` — per-franchise private shortlist

| Column | Type | Null/Default | Meaning |
|---|---|---|---|
| `id` | uuid | PK | — |
| `franchise_id` | uuid | NOT NULL → `franchises(id)` CASCADE | — |
| `player_id` | uuid | NOT NULL → `players(id)` CASCADE | — |
| `target_amount` | int | nullable | Max they'd bid |
| `remarks` | text | nullable | Private notes |
| `created_at`, `updated_at` | timestamptz | NOT NULL, `now()` | — |
| | | **UNIQUE (franchise_id, player_id)** | One entry per player per team |

Index `wishlists_franchise_idx (franchise_id)`.

#### Legacy / future-feature tables (created but not used by the current flow)

- **`bids`** — `player_id`, `franchise_id`, `amount`, `created_at`. From the original
  click-to-bid engine; the v2 verbal auction doesn't write it. Published to Realtime.
- **`squads`** — `franchise_id`, `player_id` UNIQUE, `sold_price`, `round`, `created_at`.
  The original sale table; **superseded by `squad_members`**. Published to Realtime.
- **`matches`** — `match_number`, `franchise_a_id`/`franchise_b_id` (RESTRICT), `scheduled_at`,
  `ground` (inherited DDL default 'Champions Den, Bandhwari' — set per-fixture in the admin UI),
  `status` (`scheduled|live|completed|abandoned`),
  `toss_winner_id`, `winner_id` (SET NULL), `result_note`. Fixtures module not yet built.
- **`innings`** — `match_id`, `batting_franchise_id`, `innings_number`, `total_runs`,
  `total_wickets`, `overs`. Published to Realtime.
- **`balls`** — ball-by-ball detail (`over_number`, `ball_number`, batter/bowler ids, `runs`,
  `is_wicket`/`is_wide`/`is_noball`/`is_bye`/`is_legbye`, `wicket_type`). Published to Realtime.

### 5.2 RPCs / Postgres functions

All are `SECURITY DEFINER` with `set search_path = public`. Unless noted, auction RPCs gate with
`if not is_auction_staff()` (admin/auctioneer only) and return `jsonb` of shape
`{ok: bool, error?: text, ...}`. They read settings via `order by created_at asc limit 1` and
lock `auction_state`/`franchises` rows with `for update`.

- **`check_phone_registered(p_phone text) → integer`** — returns `count(*)` of players with that
  phone. Granted `anon, authenticated`. Powers the soft duplicate-phone warning.
- **`lock_squad_member(p_franchise uuid, p_player uuid, p_type text) → jsonb`** — pre-auction
  setup lock. `p_type in ('owner','retention','legend')`; player must be `approved`; enforces
  per-type caps (**3 owners / 2 retentions / 1 legend**); charges the matching per-category
  schedule (`owner_base_price`/`retention_base_price`/`legend_base_price`[category]); checks
  purse; inserts a `squad_members` row (unique-violation → "already belongs to a franchise");
  decrements purse; logs `owner_locked`/`retention_locked`/`legend_locked`. Returns `{ok,price}`.
- **`unlock_squad_member(p_player uuid) → jsonb`** — removes a setup lock. Rejects
  `acquisition_type='auction'` ("use Undo on the live console"). Deletes the member, restores
  purse, logs an `undo` row.
- **`sell_player(p_player uuid, p_franchise uuid, p_amount int) → jsonb`** — finalise an auction
  sale. Requires `status='in_progress'`, valid amount, approved player, franchise squad
  `< squad_max` (**enforces squad_max**), sufficient purse. Inserts `squad_members(acquisition_type='auction')`,
  decrements purse, logs `sold`, sets `auction_state` result (`current_result='sold'`, franchise,
  amount, `via_rtm=false`).
- **`sell_player_rtm(p_player uuid, p_rtm_franchise uuid, p_primary_franchise uuid, p_amount int) → jsonb`**
  — award via Right-To-Match. Requires in_progress; RTM team ≠ primary; approved player; primary
  team's `rtm_against_count < rtm_max_against`; RTM team `played_season_1=true` and
  `rtm_used < rtm_per_franchise`; RTM team squad `< squad_max` and enough purse. Inserts auction
  member to RTM team, decrements its purse + `rtm_used+1`, increments primary's `rtm_against_count`,
  logs `sold_rtm`, sets `auction_state.current_result_via_rtm=true`.
- **`mark_player_unsold(p_player uuid) → jsonb`** — requires in_progress; no purse change; logs
  `unsold`; sets `auction_state.current_result='unsold'`, clears result franchise/amount/via_rtm.
- **`apply_topup(p_franchise uuid, p_which int) → jsonb`** — `p_which in (1,2)`. Rejects if already
  used; adds amount to both `purse_total` and `purse_remaining`, sets `topup_N_used=true`; logs
  `topup_applied`. Returns `{ok,amount}`.
- **`release_player(p_player uuid) → jsonb`** — manual release (70% refund). Requires in_progress;
  player must sit in an `acquisition_type='auction'` slot (owner/retention/legend rejected).
  Computes `floor(price*0.7)`, deletes the member (player returns to the derived pool), adds refund
  to `purse_remaining`, logs `released`. **Not reversible.** Returns `{ok,refund,price_paid}`.
- **`post_release_player(p_player uuid) → jsonb`** — post-auction release of an auction pick.
  Staff-gated, **not** status-gated. Deletes the member, **refunds the full price** to
  `purse_remaining`, logs `post_released`. (Contrast `release_player`'s in-auction 70% penalty.)
- **`post_add_player(p_franchise uuid, p_player uuid) → jsonb`** — post-auction add of an unsold
  approved player at their **category base price** (`base_price[assigned_category]`). Requires the
  player not already in a squad, `squadCount < squad_max`, and `purse_remaining >= base_price`.
  Inserts `squad_members(acquisition_type='auction', price=base_price)`, decrements purse, logs
  `post_added`.
- **`post_replace_player(p_franchise uuid, p_out_player uuid, p_in_player uuid) → jsonb`** —
  post-auction swap. Validates the outgoing player is an `auction` pick on that franchise and the
  incoming player is approved + unsold. The incoming player **inherits the outgoing price** (spend +
  squad size unchanged). Logs `post_replaced`.
- **`undo_last_action() → jsonb`** — reverses the most recent not-yet-undone action in
  `('sold','sold_rtm','unsold','owner_locked','retention_locked','legend_locked','topup_applied')`.
  **Boundary guard**: if the newest live action is `released` or any post-auction edit
  (`post_released`/`post_added`/`post_replaced`), it refuses ("cannot be undone") rather than skipping
  past it. Reversals: sold/locks → delete member + restore purse
  (+ clear on-block result if current); sold_rtm → also `rtm_used-1` and primary's
  `rtm_against_count-1`; topup_applied → subtract from both purses + clear used flag; unsold →
  clear the on-block result. Marks the original row `undone_at=now()` and appends an `undo` row.
- **`reset_auction() → jsonb`** — **current behaviour keeps the setup**: deletes only
  `squad_members where acquisition_type='auction'`; deletes only `auction_log` rows in
  `('sold','sold_rtm','unsold','topup_applied','undo')` (keeps owner/retention/legend locks); per
  franchise sets `purse_total=default_purse`, `purse_remaining = default_purse − sum(remaining
  members' price)`, clears top-up flags + RTM counters; resets `auction_state` to `setup` and
  clears on-block + live-bid columns. All bulk statements carry explicit `where ...`/`where true`
  to satisfy Supabase's safe-update (supautils) guard.
- **`attach_aadhaar(...)`** — **DROPPED** (migration `20261023000000`). Was the self-service
  Aadhaar-image attach RPC; Aadhaar images are no longer stored. Identity is now recorded by admins
  via `players.aadhaar_verified` + `aadhaar_last4` (written through the normal admin `players` update
  RLS, no RPC).
- **`my_squad_contacts() → table(player_id uuid, phone text)`** — derives the caller's `franchise_id`
  from `profiles`; returns only that franchise's squad members' phones. `revoke from public,anon` +
  grant `authenticated`. Lets owners see their own players' phones without exposing the pool.
- **`current_app_role()`, `current_franchise_id()`, `is_auction_staff()`** — see Role model above.

**Dropped functions:** `place_bid()` and `sell_current_player()` (the original click-to-bid
engine) were dropped in the Auction Room v2 migration.

### 5.3 RLS policies

Default-deny (RLS on, no matching policy → denied). Pattern per table:

| Table | Read | Write |
|---|---|---|
| `league_settings` | public | admin only |
| `franchises` | public | admin only |
| `profiles` | own row or admin | admin only |
| `players` | **admin only** (no public SELECT) | public **INSERT** (registration, `with check(true)`); admin update; admin delete |
| `auction_state` | public | auctioneer/admin |
| `bids` | public | owner INSERT own franchise only; auctioneer/admin manage all |
| `squads` | public | auctioneer/admin |
| `squad_members` | public | admin/auctioneer (`for all`) |
| `auction_log` | public | admin/auctioneer |
| `matches` | public | admin only |
| `innings`, `balls` | public | scorer/admin |
| `sponsors` | public | admin only |
| `sponsor_enquiries` | **admin only** | public **INSERT** only; admin update |
| `wishlists` | owner of that franchise + **admin read** | owner of that franchise (`for all`) |

> Because the public has no SELECT on `players`/`sponsor_enquiries`, the insert forms must
> insert **without** `.select()` (a returning insert would be blocked).

**Storage (BallPark — Cloudflare R2, public + private flows):**

- **Cloudflare R2 (public bucket)** — **primary store for player photos** + brand/ground media +
  legend/reel posters. S3-compatible (AWS SDK → `https://<account>.r2.cloudflarestorage.com`);
  public read via the r2.dev managed domain (`R2_PUBLIC_URL`, e.g. `https://pub-…r2.dev`). Uploads go
  through the `uploadPhoto` server action + `lib/storage` abstraction; `players.photo_url` holds the
  resulting public URL. Env: `R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET/PUBLIC_URL`
  (bucket name is the client's own — set via `R2_BUCKET`).
- **Cloudflare R2 (private flow)** — masked **Aadhaar** images + **payment screenshots** are stored
  **key-only** (`players.aadhaar_doc_key` / `payment_screenshot_key`); never a public URL. Admins view
  them through a short-lived **presigned URL** (`@aws-sdk/s3-request-presigner`) and delete the Aadhaar
  object once verified. See §14.
- **Supabase Storage** — **fallback only** for player photos when R2 isn't configured
  (`PHOTO_STORAGE_PROVIDER`). The USCL-era `player-aadhaar` Supabase bucket is not used by this fork.

### 5.4 Realtime (publication `supabase_realtime`)

Published tables: `auction_state`, `bids`, `innings`, `balls` (initial), `franchises`, `squads`
(auction engine), `squad_members`, `auction_log` (auction v2). The owner portal subscribes to
`squad_members` + its own `franchises` row; the big screen / console / ticker subscribe to
`auction_state`, `franchises`, `squad_members`.

### 5.5 Views

- **`players_public`** (anon + authenticated; `status='approved'` only) — safe, no-PII. Exposes:
  `id, full_name, photo_url, role, assigned_category, roles, batting_style, bowling_style,
  matches_played, runs_scored, batting_average, batting_strike_rate, wickets_taken,
  bowling_strike_rate, economy, cricheroes_url, age, jersey_number`. Hides phone/email/dob/
  medical/company.
- **`players_pool`** (authenticated only; revoked from anon; `status='approved'` only) — the
  franchise-owner evaluation view. Exposes: `id, full_name, photo_url, age, assigned_category,
  roles, matches_played, runs_scored, batting_average, batting_strike_rate, wickets_taken,
  bowling_strike_rate, economy, cricheroes_url`. `lib/types.ts` aliases `PoolPlayer` to this view.

### 5.6 Enums / CHECK constraints

- `players.status`: `pending | approved | rejected`
- `players.role` (nullable): `Batsman | Fast Bowler | Spin Bowler | Batting All Rounder | Bowling All Rounder | Wicket-Keeper Batsman`
- `profiles.role`: `admin | franchise_owner | auctioneer | scorer`
- `squad_members.acquisition_type`: `owner | retention | legend | auction`
- `auction_state.status`: `setup | in_progress | paused | completed`
- `auction_state.current_result`: NULL or `sold | unsold`
- `auction_log.action`: `sold | sold_rtm | unsold | topup_applied | retention_locked | owner_locked | legend_locked | released | post_released | post_added | post_replaced | undo`
- `sponsors.tier`: `Title | Co-title | Associate | Ground Partner | Media Partner | Statistics Partner | Healthcare Partner`
- `sponsor_enquiries.status`: `new | contacted | closed`
- `matches.status`: `scheduled | live | completed | abandoned`
- Player categories (data, not a DB enum — in `league_settings.categories`): **BallPark: `Marquee, Category A, Category B`** (USCL was `Legend, Category A+, Category A, Category B`)

### 5.7 Migration timeline

| Migration | Change |
|---|---|
| `20260814041142_initial_schema` | All core tables, RLS helpers, RLS on every table, Realtime on auction_state/bids/innings/balls, seed league_settings |
| `20260814043154_sponsor_enquiries` | `sponsor_enquiries` table + public-insert/admin-read RLS |
| `20260814044846_registration_helpers` | `check_phone_registered()` RPC |
| `20260814051256_player_registration_fields` | +dob/photo_url/linkedin_url/medical_injury/achievements; new role CHECK list; `player-photos` public bucket |
| `20260814054816_auction_engine` | `players_public` view; seed auction_state + placeholder franchises; Realtime on franchises/squads; `place_bid()` + `sell_current_player()` RPCs |
| `20260816145956_registration_form_v2` | +registration_fee; +tshirt/lower/jersey fields + registration_fee_agreed; `players.role` nullable |
| `20260816165226_registration_company_and_review_reason` | +company/work_email/rejection_reason |
| `20260820120000_player_categories_purse_stats` | Categories→Grade A+/A/B/Legend, purse→175000, base_price keys re-pointed; +roles[] and 7 text stat columns |
| `20260820140000_franchise_wishlist_pool` | `players_pool` view; `wishlists` table + owner-scoped RLS |
| `20260820160000_registration_codes_and_squad_size` | +registration_code (unique); squad size →17–22 (legacy columns) |
| `20260820170000_league_settings_dates` | +registration_closes_at/auction_day_at/season_starts_at/season_starts_note; seed dates |
| `20260820180000_rename_grade_to_category` | "Grade"→"Category" in defaults, live categories/base_price, and player category columns |
| `20260827000000_auction_room_v2` | Auction economy settings; franchise top-up flags; auction_state on-block/result cols + status vocab→setup; `squad_members` + `auction_log` tables + RLS; widen players_public; Realtime; drop old bid RPCs; add is_auction_staff/lock_squad_member/sell_player/mark_player_unsold/apply_topup/undo_last_action |
| `20260827010000_unlock_squad_member` | `unlock_squad_member()` RPC |
| `20260827020000_reset_auction_to_setup` | One-time data fix: auction_state → setup |
| `20260827030000_reset_auction` | `reset_auction()` RPC (full wipe) |
| `20260827040000_fix_auction_staff_guard` | Security fix: `is_auction_staff()` coalesce→false; harden reset_auction DELETEs |
| `20260827050000_owner_base_price` | +owner_base_price jsonb; lock charges owner vs retention schedule |
| `20260827060000_backfill_categories` | One-time backfill of assigned_category from stats |
| `20260828000000_players_public_cricheroes` | +cricheroes_url on players_public |
| `20260829000000_player_aadhaar` | +aadhaar_path; private `player-aadhaar` bucket + policies |
| `20260829010000_attach_aadhaar` | `attach_aadhaar()` RPC |
| `20260829020000_aadhaar_reminded_at` | +aadhaar_reminded_at |
| `20260903000000_auction_step_price` | +step_price jsonb; seed per-category steps |
| `20260909000000_remove_two_franchises` | Delete Franchise 16 + Chandigarh RDX; franchise_count→14 |
| `20260909010000_remove_chandigarh_rdx` | Case-insensitive delete of RDX missed by prior |
| `20260911000000_auction_date_oct3` | auction_day_at → 3 Oct 2026 09:00 IST |
| `20260915000000_auction_rtm` | RTM columns + settings + sell_player_rtm() + updates to sell/unsold/undo/reset |
| `20260917000000_extend_registration_oct20` | registration_closes_at → 20 Oct (erroneous) |
| `20260917010000_fix_registration_sep20` | Correct registration_closes_at → 20 Sep 2026 |
| `20260918000000_fix_reset_auction_safe_update` | reset_auction with `where true` (safe-update guard) |
| `20260918010000_reset_auction_keep_setup` | reset_auction now clears only auction picks; recomputes purses |
| `20260920000000_auction_legend_lock` | +legend_base_price; acquisition_type +legend; log +legend_locked; cap-1 legend lock; undo handles legend |
| `20260930000000_seed_sponsors` | Seed No-Belly (Title), Fitsol + Stabl (Associate) |
| `20261001000000_titlecase_player_names` | Backfill full_name via initcap() |
| `20261001010000_bigscreen_age_and_media_partner` | players_public +age/jersey_number; sponsor tier +Media Partner; seed The Stump Showw |
| `20261002000000_admin_read_wishlists` | +admin read policy on wishlists |
| `20261002010000_squad_max_22` | squad_max → 22 |
| `20261002020000_age_override_q4_1991` | Players born Oct–Dec 1991 → age 35 |
| `20261002030000_squad_max_20` | squad_max → 20 |
| `20261002040000_add_stats_healthcare_partners` | sponsor tiers +Statistics/Healthcare Partner; seed CricVideos + Stergic |
| `20261002050000_topups_50k_25k` | topup_1 → 50000, topup_2 → 25000 |
| `20261002060000_squad_member_display_as_owner` | +squad_members.display_as_owner |
| `20261003000000_auction_release_player` | log +released; release_player() RPC (70% refund); undo release-boundary guard |
| `20261003010000_squad_min_17` | squad_min → 17 |
| `20261003020000_squad_max_22` | squad_max → 22 (final) |
| `20261004000000_registration_open_flag` | +registration_open (set false) |
| `20261004010000_my_squad_contacts` | my_squad_contacts() RPC (owner-scoped phones) |
| `20261005000000_squad_member_display_order` | +squad_members.display_order (manual squad ordering) |
| `20261006000000_post_auction_squad_edits` | log +post_released/post_added/post_replaced; post_release_player/post_add_player/post_replace_player RPCs; undo boundary guard widened |
| `20261023000000_aadhaar_verification` | +aadhaar_verified (bool, default false) +aadhaar_last4 (text); backfill verified=true where aadhaar_path set; **drop attach_aadhaar() RPC**. (USCL stopped storing Aadhaar images; BallPark reintroduces a private key-only flow — §14.) |

> **BallPark migrations (after the above).** The fork adds, in order: `…_ballpark_baseline` (brand
> reset — wipes inherited seed data, resets `league_settings`, seeds `Team 1…N`), then
> `…_player_docs_and_payment`, `…_grant_data_api_access`, `…_bpccl_league_rules`,
> `…_grant_service_role`, `…_ground_and_trust`, `…_legends_and_reels`,
> `…_restore_players_public_insert_policy`, `…_player_sleeve_type`, `…_set_registration_fee_500`,
> `…_player_optional_history`, `…_whatsapp_log`, plus the fixtures set (`…_fixtures_match_fields`,
> `…_franchise_group`, `…_franchise_nrr`) and `…_style_partner_que_universe` / `…_season_start_nov14`.
> The **baseline must stay the brand-reset migration**; keep any new migration after it. See **§14**
> for what each adds, and `supabase/migrations/` for the authoritative DDL.

---

## 6. Public Site & Player Registration

> Design note: the live public code uses the BallPark **navy + championship-gold** editorial
> theme (see §10), drawn from the crest. Legacy VELYXO/green token names survive only as CSS
> aliases so the not-yet-rethemed portals keep working. Trust the CSS.

### 6.1 Public routes

All public pages are **async server components** reading from Supabase via `lib/queries/*`
(anon RLS). Two route groups:

- **`app/(marketing)`** — wrapped by `app/(marketing)/layout.tsx`: a `bg-navy-950` column of
  `SiteHeader` → `main` → `SiteFooter`. The layout computes `showFixtures = auctionCompleted()` (the
  **Fixtures** nav/footer link only appears publicly once `auction_state.status = 'completed'`) and the
  footer's "next up" date from the earliest future key date in `league_settings`.
- **`app/register`** — a **separate standalone layout** (`register/layout.tsx`): minimal chrome
  (`BrandMark` + "League site ↗" link + venue footer), deliberately decoupled from the marketing
  nav/ticker so `/register` is a shareable focused landing page.

| URL | Page file | Shows | Data source |
|---|---|---|---|
| `/` | `(marketing)/page.tsx` | Home (hero, stats, Founders, Venue, Franchises marquee, Sponsors, FAQ) | `getLeagueSettings`, `getSponsors`, `getPublicFranchises`, `leagueConfig` |
| `/ballpark` | `(marketing)/ballpark/page.tsx` | The ground story: hero video, gallery, Legends, Reels, client wall, ground facts, FAQ | `getLeagueSettings`, ground/legends/reels/clients/faqs queries (§14) |
| `/franchises` | `(marketing)/franchises/page.tsx` | Grid of all franchises with crest, owners, and published squad (no prices) | `getPublicFranchises`, `getLeagueSettings`, `FRANCHISE_META` |
| `/fixtures` | `(marketing)/fixtures/page.tsx` | Schedule by day + per-group (Boundary/Wicket) points table | `matches`, `franchises` (pool + NRR) |
| `/sponsors` | `(marketing)/sponsors/page.tsx` | Sponsor tiers + enquiry form | `getSponsorsByTier`, `getLeagueSettings` |
| `/shop` | `(marketing)/shop/page.tsx` | Merchandise page | — |
| `/register` | `register/page.tsx` | Registration form **or** closed-state notice (gated on `registration_open`) | `getLeagueSettings` |

`navLinks` (`lib/site.ts`): Home, Venue (`/#venue`), Sponsors, Franchises, **Fixtures** — all real
routes (Fixtures is no longer a `soon` stub), though the header/footer only surface the Fixtures link
once the auction is `completed` (see the layout's `showFixtures`).

### 6.2 Home page (BallPark — registration/pre-season state)

`app/(marketing)/page.tsx` (`force-dynamic`). Loads, in parallel: `getLeagueSettings`, `getSponsors`,
`getPublicFranchises`, `getVisibleFaqs`, `getGroundPhotos`, `getVisibleReels`, plus a head-count of
`players_public`. `open = registration_open !== false` drives the hero CTA/badge throughout. Sections,
top → bottom (many are **conditional** — a section renders only when its data exists):

- `<SeasonEventsJsonLd settings={settings} />` injected first (schema.org graph).
- **Hero** — full-bleed `leagueConfig.logos.hero` (`/hero-sky.jpg`) over `bg-navy-950`; a
  **Registrations Open/Closed** status pill (gold pulse when open); crest (`logos.main`) top-right;
  H1 = `site.name`; eyebrow `shortName season`; tagline split so its last sentence drops to its own
  line; venue line (`site.venue.full`, MapPin); a **`RollButton`** → `/register` reading **"Register
  Now"** (open) / **"View Teams"** (closed); a **`CountdownChip`** to the next upcoming date when open;
  and hero social icons (Instagram / LinkedIn / WhatsApp from `leagueConfig.socials`, each shown only if set).
- **Marquee strip** — `PLAY HARD · NETWORK HARDER · ONE AUCTION · {teamCount} TEAMS · WHERE CORPORATE
  CRICKET BEGINS`.
- **About** (`#about`) — script eyebrow "Where Work Meets the Game"; a league-purpose heading; the
  **handbook** CTA (`leagueConfig.handbookUrl`, hidden if empty); company chips (`leagueConfig.companies`);
  and an `AvatarStack` of the live pool count (shown only when ≥ 50).
- **Founders** (`FoundersSection`) — renders `leagueConfig.founders` (photos from `public/founders/`);
  empty array hides the whole section.
- **Format** (`#format`) — "How it works"; **stat counters** from `league_settings` (Franchises /
  Squad cap / Play each match — a null/0 value is **hidden**, never shown as 0); Register CTA when open;
  an **Accordion** of the 5 steps (Register → Get categorised **[Marquee / Category A / Category B]** →
  Player auction → League stage [T20, two groups, points table] → Playoffs); plus an auction-day image
  caption when `auction_day_at` is set.
- **Key Dates** (`#dates`, only when ≥ 1 date set) — "SEASON 01"; date tiles for Registration closes /
  Player auction / Season starts, each with an **add-to-calendar** (`/api/ics`) link.
- **Sponsors** (only when sponsors exist) — a grayscale logo marquee + "Become a sponsor" link.
- **Gallery** (`#gallery`, only when ground photos exist) — `ImageAutoSlider` of `getGroundPhotos()`.
- **Reels** (only when reels exist) — `ReelsSection` + the YouTube channel link.
- **FAQ** (`#faq`, only when visible FAQs exist) — `Accordion` of the `faqs` table, with `{{age_rule}}`
  / `{{fee_clause}}` tokens resolved from settings (so ₹0 is never shown).

> Two sections — a **Teams** grid and a gold **final CTA** — are present in the source but gated behind
> `{false && …}`, i.e. **hidden until real franchises / sponsors are in place** (flip the flag to show).

### 6.3 Registration form (`/register`)

**Gate:** `registrationOpen = settings?.registration_open !== false`. When open: hero + 3 step
cards + `RegistrationForm` + fee footnote. When closed: "Registrations Closed" hero + a "The
squads are out" section + "View the Squads" link; the form is **not rendered**. The server action
**also hard-gates**, so a direct POST while closed is refused.

The form (`components/site/registration-form.tsx`, client, `useActionState(submitRegistration)`)
has **controlled** inputs (React 19 auto-resets uncontrolled fields after an action). A hidden
`confirm_duplicate` field drives the duplicate-override flow.

**Fields** (`*` = required). *(Note: the live form collects MORE than older docs list — Company,
Work Email, Player Photo, Aadhaar, and 7 Career Stats are all present and required.)*

*Personal Details:*
- **Full Name** `full_name` * — server title-cases via `toTitleCase()`.
- **Date of Birth** `dob` * — `type=date`; drives age; **30+ eligibility** enforced.
- **Contact Number** `phone` * — normalized + validated (10–13 digits, optional leading `+`).
- **Email ID** `email` * — validated against `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`; confirmation goes here.
- **Company** `company` * — free text.
- **Work Email** `work_email` * — validated as an email (a personal email is accepted; the
  company-domain helper `isWorkEmail()` exists but is **not** enforced).
- **CricHeroes Profile Link** `cricheroes_url` * — normalized URL.
- **LinkedIn Profile Link** `linkedin_url` * — normalized URL.
- **Player Photo** `photo_url` * — `PhotoUpload` **compresses in the browser** (≤500px, WebP,
  ~120 KB via `lib/images/compress.ts`) then calls the `uploadPhoto` server action, which stores it
  via `lib/storage` on **Cloudflare R2** (Supabase fallback). The returned public URL goes into a
  hidden field. Full-res originals are never uploaded.
- **Aadhaar Front** `aadhaar_doc_key` * and **Aadhaar Back** `aadhaar_back_doc_key` (optional; LPL,
  Dec 2026) — photos uploaded to the **private** R2 bucket; only the object **keys** are stored. The
  admin views each via a short-lived presigned URL; both are deleted once Aadhaar is marked verified.
  (The old "masked Aadhaar" instruction was dropped.) See §14.
- **UPI payment** (BallPark) — the form shows the league's **UPI id + QR** (`league_settings.upi_id` /
  `upi_qr_url`, with `DEFAULT_UPI_ID` / `DEFAULT_UPI_QR_URL` fallbacks). The player pays the ₹fee and
  uploads a **payment screenshot** `payment_screenshot_key` * (private R2, key-only); the **amount**
  `payment_amount` is stamped server-side. The UTR (`payment_utr`) is **no longer collected** (LPL,
  Dec 2026) — the column stays for older registrations and the admin panel shows it only when present.

*Playing Profile:*
- **Playing Role** `roles` (multi) * — from `ROLE_GROUPS` (Batting / Bowling / All Rounder /
  Wicket Keeper): one pick per group, multiple across groups. Stored as `players.roles text[]`.
- **Career Stats** * — the 7 `STAT_FIELDS`, all required, free text (so "NA" is valid), each
  ≤20 chars: `matches_played, runs_scored, batting_average, batting_strike_rate, wickets_taken,
  bowling_strike_rate, economy`.

*Kit & Jersey:*
- **T-Shirt Size** `tshirt_size` * — select `["36","38","40","42","44","46"]` + "Other"
  → `tshirt_size_other`.
- **Lower Size** `lower_size` * — select `["30","32","34","36","38"]` + "Other" → `lower_size_other`.
- **Jersey Sleeve** `sleeve_type` * (BallPark) — select `SLEEVE_TYPES` = Half Sleeves / Full Sleeves.
- **Number on Jersey** `jersey_number` * — numeric `/^\d{1,3}$/`.
- **Name on Jersey** `jersey_name` * — text, ≤20 chars.

*Optional history (BallPark, private — not on `players_public`):*
- **Professional cricket history** `professional_cricket_history` — free text (board/state/pro cricket).
- **Medical history** `medical_history` — free text (handled under the DPDP note in the terms).

*Fee agreement:*
- **`consent`** * — mandatory checkbox agreeing to the ₹`registration_fee` fee; stored as
  `registration_fee_agreed: true` + a `consent_at` timestamp.

**Age computation (`lib/registration.ts`):** `MIN_AGE = 30`, `MAX_AGE = 75`. `computeAge(dobISO)` is
whole-year age **assessed as of `AGE_AS_OF` = 1 Jan 2027** (mirrors `league_settings.age_as_of`), so a
player's age/bucket doesn't drift with calendar time. (The USCL-era hard-coded "Q4-1991 → 35" override
is gone.) `AGE_BUCKETS` (`u35` = "30 – below 35"; `o35` = "35 & above") drive the admin/console filters.
`isValidIndianMobile()` additionally enforces a deliverable Indian mobile (for WhatsApp via Pabbly).

**Registration code:** `BPCCL1-` (from `leagueConfig.registrationCodePrefix`) + 6 chars from Crockford
base32 (no I/L/O/U). Unique index; the action **retries on unique_violation**.

**Duplicate-phone check:** before insert (unless confirming), calls `check_phone_registered(p_phone)`.
If > 0, returns `status:"duplicate"` → the form shows a "Submit Anyway" button that re-submits with
`confirm_duplicate=true`. It is a **warning, not a hard block**.

**Submit action flow (`app/register/actions.ts › submitRegistration`):**
1. **Hard gate** on `registration_open`.
2. Trim/normalize all fields; title-case name; normalize URLs; resolve sizes.
3. Validate → return field errors if any.
4. Duplicate-phone RPC.
5. Insert `players` row with a generated `registration_code` in the retry loop. **No `.select()`**
   (RLS allows INSERT but not SELECT on `players`).
6. Fire `confirmationEmail(full_name, registrationCode)` best-effort (email failure never breaks
   registration).
7. Return `status:"success"` → the form renders a "You're In" success panel.

### 6.4 Categorization logic (`lib/categorization.ts`)

`computeCategory(stats)` returns `"Marquee" | "Category A" | "Category B"` — an admin **suggestion**
from self-reported stats, transcribed from the BPCCL "Player Classifications" sheet. `num()` parses
free text (NA/blank → NaN → fails every threshold). A player is evaluated against batting **and**
bowling and gets the **highest** category either earns:

- **Marquee** if batting `avg ≥ 45 & sr ≥ 165`; OR bowling `eco < 7 & wkts ≥ 450`.
- **Category A** (if not Marquee): batting `avg ≥ 35 & sr ≥ 140`; OR bowling `eco < 8 & wkts ≥ 350`.
- **Category B** otherwise.

Thresholds live in `lib/categorization.ts` (edit there to change the rubric). Category strings must
match `league_settings.categories` exactly. The `legend` **acquisition slot** (§2) is a separate,
manual squad-building concept — not an auto-assigned player category.

> Related: `deriveStyleFromRoles(roles)` maps the grouped `roles` → batting hand, bowling type,
> and a concise skill (All Rounder / Wicket Keeper / Bowler / Batsman), used by the auction big
> screen because `batting_style`/`bowling_style` are empty for every registrant.

### 6.5 Aadhaar + payment verification (BallPark — private key-only storage)

> This supersedes the USCL "verified flag only, no image" model. BallPark **does** collect a masked
> Aadhaar image and a payment screenshot, but stores them safely (private bucket, key-only).

At registration the player uploads a **masked Aadhaar** image and a **payment screenshot** to the
**private** R2 bucket; only the object **keys** are stored (`players.aadhaar_doc_key`,
`payment_screenshot_key`) — never a public URL. On the review page (`/admin/registrations/[id]`) an
admin:
- opens each doc via a short-lived **presigned URL**,
- records identity: `aadhaar_verified` (bool) + optional `aadhaar_last4`,
- records payment: `payment_verified` (bool, with `payment_verified_at` / `_by`), cross-checking the
  submitted `payment_utr` (UNIQUE — a reused UTR is caught) + `payment_amount`,
- and **deletes the Aadhaar object** from R2 once identity is confirmed.

The registrations list filters on verified/unverified. The legacy USCL `aadhaar_path` /
`aadhaar_reminded_at` columns remain but are empty and unwritten. See §14 for the storage + guard detail.

### 6.6 Sponsors page (`/sponsors`)

- **Tiers** (`SPONSOR_TIERS`): Title, Co-title, Associate, **Style Partner**, Statistics Partner,
  Healthcare Partner, Media Partner, Ground Partner.
- **Loading**: `getSponsorsByTier()` groups `getSponsors()` (ordered by `display_order` then name)
  into the canonical order; the page **filters out empty tiers**. Each tier renders a heading +
  tagline + grid of `SponsorCard`s (featured for Title/Co-title). Empty DB → "Partner line-up will
  be announced soon."
- **`SponsorCard`**: shows `logo_url` via `next/image`, else the name as a wordmark. If `website_url`
  is set the card is an external link with a "Visit ↗" affordance.
- **Enquiry form** (`SponsorEnquiryForm` → `submitSponsorEnquiry`): Your Name *, Company *, Email *,
  Phone, Tier of Interest (select), Message. Inserts into `sponsor_enquiries` (no `.select()`;
  gracefully handles table-missing). Emails the inbox set by **`SPONSOR_ENQUIRY_TO`** — there is
  **no hard-coded default**, so if that env var is unset the enquiry is stored but **not emailed** (a
  warning is logged). Sent via `sponsorEnquiryEmail()` with reply-to = the sponsor, best-effort.

### 6.7 Brand config (`lib/league.config.ts`) + site re-export (`lib/site.ts`)

**`lib/league.config.ts` is the single source of truth for brand facts** (BallPark). It holds: `name`
("BallPark Corporate Cricket League"), `shortName` ("BPCCL"), `season` ("Season 1"), `tagline`,
`vision`, `founders[]` (name/role/message/photo), `venue` ({name "The BallPark", area/city "", full}),
`prodSiteUrl` ("https://www.bpccl.in"), `registrationCodePrefix` ("BPCCL1"), `contactEmail`, `contacts[]`,
`operator`, `logos` (main/email `/brand/bpccl-logo.png`, hero `/hero-sky.jpg`, ground `/ground.png`,
`bigScreenBackground` `/auction-bg.png`, `poolsBackground` `/pool-bg.png`), `socials`, `contactPhone`,
`supportWhatsApp`, `venueCoordinates`, `companies[]`, and `handbookUrl`. Placeholders are marked `TODO`.

- **`lib/site.ts`** re-exports a `site` object from `leagueConfig` (so existing `import { site }` call
  sites keep working). It owns only `navLinks`, `PROD_SITE_URL`, `getSiteUrl()`, `SPONSOR_TIERS`.
- **`navLinks`** — Home, Venue (`/#venue`), Sponsors, Franchises, Fixtures (all live).
- **`PROD_SITE_URL = leagueConfig.prodSiteUrl` = `https://www.bpccl.in`** (www is canonical).
  `getSiteUrl()`: `NEXT_PUBLIC_SITE_URL` → prod domain on any Vercel env → `http://localhost:3000`.
- **`SPONSOR_TIERS`** / `SponsorTier` type (includes **Style Partner**).
- League *numbers* live in `league_settings`, never here.

### 6.8 Shared site components (`components/site/`)

- **`site-header.tsx`** (client) — sticky header: `BrandMark` + nav + **Franchise Login** /
  **Admin Login** + a **"Register to Play"** CTA. Collapses to a hamburger below `xl`.
- **`site-footer.tsx`** (async) — brand, franchise count, venue, two link columns, copyright.
- **`brand-mark.tsx`** — crest (`leagueConfig.logos.main` = `/brand/bpccl-logo.png`) + `shortName`
  ("BPCCL") + season lockup; `href={null}` for a non-clickable lockup.
- **`ticker.tsx`** — CSS-only scrolling strip (track rendered twice), paused under reduced-motion.
- **`franchise-marquee.tsx`** — auto-scrolling crest strip of all franchises; crest/accent from
  `FRANCHISE_META`; pauses on hover; static grid under reduced-motion.
- **`reveal.tsx`** (client, GSAP) — scroll-reveal wrapper using an IntersectionObserver (not
  ScrollTrigger) + a 200 ms safety pass; renders final state immediately under reduced-motion.
- **`section-heading.tsx`** — mono kicker + condensed uppercase title + `crease-rule` underline.
- **`structured-data.tsx`** — `OrganizationJsonLd` (root layout) + `SeasonEventsJsonLd` (home).

> **BallPark home uses a redesigned component set** (`components/site/primitives.tsx` + friends):
> `Eyebrow`, `DisplayWordmark`, `RollButton`, `Marquee`, `BallGlyph`, `Chip`, `AvatarStack`, `DateTile`,
> `GlassCaption`, plus `Accordion`, `StatCounter`, `CountdownChip`, `FoundersSection`, `ReelsSection`,
> `ImageAutoSlider`, and `social-icons`. The older USCL-era `ticker` / `section-heading` / `countdown` /
> `status-badge` components may be superseded — trust the imports in `app/(marketing)/page.tsx`.

### 6.9 Key public data-access functions

- `getLeagueSettings()` / `settingsCategories()` (`lib/queries/settings.ts`).
- `getPublicFranchises()` (`lib/queries/franchises.ts`) — joins `franchises` + `squad_members` +
  `players_public` **in JS** (players isn't anon-readable). Returns `{id, name, short_code,
  owner_name, owners: string[], squad: {name, category, type}[]}` — **no prices**. Owners = the
  setup `owner` locks (a `display_as_owner` member counts as owner), falling back to `owner_name`.
  Squad sorted by `display_order` then type rank (owner→legend→retention→auction) then name.
- `getSponsors()` / `getSponsorsByTier()` (`lib/queries/sponsors.ts`).
- The registration-side of `lib/queries/players.ts` is admin-only (see §7).

---

## 7. Admin Portal

The admin portal lives under `app/admin/`: a public `login` route and an auth-gated `(protected)`
route group. All pages are server components; interactivity is isolated into `"use client"`
components in `components/admin/`. Write paths are mostly Server Actions that re-verify the session
and rely on RLS; a few use the service-role admin client for auth-admin operations.

### 7.1 Admin authentication

- **`/admin/login`** — if already an admin, redirects to `/admin/registrations`. `?error=forbidden`
  shows a notice. Renders `BrandMark` + `LoginForm`. noindex.
- **`LoginForm`** (`login-form.tsx`) — `useActionState(login)`, email + password.
- **`login` action** (`app/admin/auth-actions.ts`) — `signInWithPassword`; **after** success,
  re-reads `profiles.role`; if missing or not `admin`, signs the user back out ("This account
  doesn't have admin access."). On success redirects to `/admin/registrations`.
- **`signOut` action** — signs out, redirect to `/admin/login`.
- **`requireAdmin()`** (`lib/auth.ts`) — no user → `/admin/login`; missing/non-admin profile →
  `/admin/login?error=forbidden`; else returns the `Profile`. Siblings: `getCurrentProfile()`,
  `requireFranchiseOwner()`.
- **Protected layout** calls `requireAdmin()` so every `(protected)` page is admin-gated. (Route
  handlers bypass this and re-guard inline.)
- **Role gating** ultimately rests on RLS via `current_app_role()`.
- **Admin account creation is manual** (no self-serve sign-up): create the Auth user, then insert
  `profiles.role='admin'`. Until that profile row exists, login signs the user back out.

### 7.2 Admin navigation (`AdminNav`)

Defined in the protected layout as **grouped** nav (`AdminNavGroup[]`); responsive (horizontal `md+`,
hamburger below); highlights the active link via `usePathname()`. BallPark groups:

| Group | Items (href) | Notes |
|---|---|---|
| **Players** | Registrations (`/admin/registrations`), Notify Players (`/admin/announcements`) | Review + composable email |
| **Auction** | Auction Setup (`/admin/auction-setup`), Auction (`/admin/auction`), Squads (`/admin/squads`), Post-Auction (`/admin/post-auction`) | §§8, 7.9 |
| **Teams** | Franchises (`/admin/franchises`), Pools (`/pools/edit`) | Team names/codes + owner logins; pool draw editor §9 Part B |
| **Venue & Showcase** | Ground (`/admin/ground`) | Ground media / legends / reels / clients / facts / FAQ (BallPark, §14) |
| — | Exports (`/admin/exports`) | XLSX downloads |
| **Season** | Fixtures (`/admin/fixtures`), Scoring (`/admin/scoring`, `soon`) | Fixtures is live; scoring still a stub |

### 7.3 Registrations review (`/admin/registrations`)

**List page** — all state from `searchParams`: `status, q, category, role, stats, aadhaar, age,
sort, size` (25/50/100, default 25), `page`. Fetches `getRegistrationCounts()`, `getRegistrations()`,
`getLeagueSettings()` in parallel.

- **Status tabs**: All / Pending / Approved / Rejected with live counts.
- **Header actions**: `AutoAssignButton`. (The `AadhaarReminderButton` was removed — 2026-10-23.)
- **Search** (`RegistrationsSearch`) — debounced 350 ms, writes `?q=`, resets to page 1 (name/phone/email).
- **Filters** (`RegistrationsFilters`): Category (from settings), Role (`ROLE_GROUPS` label),
  Stats ("Has NA stats" / "All stats filled"), Aadhaar (**verified / unverified** — reads
  `aadhaar_verified`), Age (`u35` / `o35`), Sort (Newest / Age asc / Age desc).
- **Pagination** (`PageSizeSelect` + pager) with sticky URLs via `buildHref()`.

**`getRegistrations`** (`lib/queries/players.ts`, admin-only) builds a `players` select with
`count:"exact"` + `.range()`. Applies all filters (role via `.overlaps("roles", group.roles)`;
`stats=na` via an `.or()` of each stat NA-ish or null; `stats=complete` via per-stat not-null +
not-ilike-N%A; age via gte/lt from the bucket; search sanitized then `.or(name/phone/email ilike)`).
Returns `{rows,total,page,pageSize,pageCount}`. `getRegistrationCounts` = head counts per status.
`getPlayer(id)` = single row.

**Registrations table** (`registrations-table.tsx`, client): columns checkbox / Player (expand +
"CH" CricHeroes link) / Contact / Email / Age / Submitted / Status badge / Category / actions
(Review link + delete). Review links carry the list querystring. Row expansion reveals full
`PlayerDetails`. Multi-select bulk bar: "Approve N selected" (`bulkApprovePlayers`). (The "Email
Aadhaar reminder" bulk action was removed — 2026-10-23.)

**Detail page `/admin/registrations/[id]`**: `getPlayer` + `getLeagueSettings`; computes
`suggestedCategory = computeCategory(player)`. Left column:
profile + details grid with an **inline age editor** (`EditAgeForm`), **editable career stats**
(`EditStatsForm`), links, and the **Aadhaar verification control** (`AadhaarVerification` — verified
toggle + optional last-4). Right column (sticky): `ReviewForm` (approve/reject/assign
category), "Move back to pending" (`ResetStatusButton`), and a delete danger zone.

**Server actions (`registrations/actions.ts`)** — all re-check `getUser()`; IDs validated against
`UUID_RE`:

- **`reviewPlayer`** — approve (auto-computes category if none; validates against settings) or
  reject (requires a reason). Updates status/category/reason/reviewed stamp. Emails `approvalEmail`
  or `rejectionEmail` (best-effort). Revalidates + redirects.
- **`bulkApprovePlayers`** — bulk approve; auto-assigns categories to those lacking one; emails the
  newly-approved in batches of 8. Returns `{approved}`.
- **`deletePlayer`** — delete by PK (strict UUID), cascades; optional `redirect_to`.
- **`resetToPending`** — back to pending, clears reason/reviewed fields (keeps category).
- **`editPlayerStats`** — whitelists only `STAT_FIELDS`; empty → NULL.
- **`editPlayerAge`** — validates whole number 1–120; updates **only** `players.age` (DOB untouched).
- **`autoAssignCategories`** — categorizes all players lacking a category (manual ones untouched).
- **`setAadhaarVerification`** — records the admin's Aadhaar identity check: sets `aadhaar_verified`
  (bool) + optional `aadhaar_last4` (exactly 4 digits or blank). The image is never stored.
  (Replaced the removed `emailAadhaarReminders` / `emailAadhaarRemindersToSelected` /
  `sendAadhaarReminders` + `aadhaarReminderEmail` — 2026-10-23.)

### 7.4 Franchises management (`/admin/franchises`)

Loads franchises + `profiles` where `role='franchise_owner'`; **if `SUPABASE_SERVICE_ROLE_KEY` is
set**, uses `createAdminClient().auth.admin.listUsers()` to resolve owner login emails (else shows a
yellow "add the service_role key" banner; names/owners still editable). Renders `FranchiseManager`
(a grid of `FranchiseCard`s).

- **`updateFranchise`** — validate UUID + non-empty name; `short_code` → null if blank; update via RLS.
- **`setFranchiseOwnerLogin`** — **requires the service-role key**. Validates email + password ≥8;
  `auth.admin.createUser({email,password,email_confirm:true})` (or finds + resets if the email
  exists); upserts `profiles {id, role:'franchise_owner', franchise_id}`.
  - **Requires a valid `SUPABASE_SERVICE_ROLE_KEY`** — if the GoTrue admin API rejects the key, owner
    logins can't be created/listed; create them via SQL / the Supabase dashboard until a valid key is
    in place. (A `grant_service_role` migration ships in this fork; see §14.)

### 7.5 All Squads (`/admin/squads`)

Fetches franchises + `squad_members` (with joined `players(full_name, assigned_category, phone)`) +
approved players. Per-franchise card: header, stat row (**Spent / Remaining / Purse / Top-ups**),
then a table **Seq / Player / Category / Type / Bid**. Rows sorted by manual `display_order` (lower
first), falling back to type rank (owner→legend→retention→auction) then bid desc. `display_as_owner`
shows as "owner". League totals in the subtitle. An **Unsold Players** section lists approved players
not in any squad with **Contact** (tel:) links.

**Manual sequence ("Seq") feature** — `SquadOrderInput` (`squad-order-input.tsx`): an inline number
input per member, saving on blur/Enter only if changed (✓/!/… feedback). Lower numbers sort first on
this page **and** the public `/franchises` page; blank clears the override. **`setSquadOrder`**
(`squads/actions.ts`): blank → null, else integer 0–999; updates `squad_members.display_order` via
the staff-write RLS policy; revalidates `/admin/squads` + `/franchises`.

### 7.6 Notify Players (`/admin/announcements`)

Loads `getLeagueSettings()` (for `registration_fee`) + `getSquadRecipients()` (all squad members);
computes `smtpConfigured`. Renders `AnnouncementComposer`.

- **`getSquadRecipients(playerIds?)`** (`lib/queries/announcements.ts`) — joins `squad_members` →
  `players(full_name,email,registration_code,assigned_category)` + `franchises(name,short_code)`;
  names title-cased. Optional `playerIds` restricts the set (used by the send action to re-fetch
  authoritative data, not trusting the client).
- **`AnnouncementComposer`** (client) — editable Subject / Heading / Body pre-filled from
  `DEFAULT_ANNOUNCEMENT` (congrats + fee reminder); clickable **placeholder chips**
  (`{{player_name}}`, `{{franchise_name}}`, `{{franchise_code}}`, `{{category}}`, `{{price}}`,
  `{{registration_fee}}`, `{{registration_code}}`) insert at the caret; a **live preview** against a
  sample recipient; a **recipient picker** grouped by franchise (all/none per team; players without
  an email are disabled); and a **two-step "Review & send"**. SMTP-off warning banner when unconfigured.
- **`sendAnnouncement`** (`announcements/actions.ts`) — validates templates non-empty + ≥1 id;
  re-checks `getUser()`; re-fetches recipients server-side; per recipient with an email (batches of
  8) builds vars via `buildAnnouncementVars(r, fee)`, substitutes via `fillPlaceholders`, wraps in
  the branded shell via `renderAnnouncementHtml`, and `sendEmail`. Returns `{sent, skipped, failed,
  noEmail}`.
- **Shared lib** `lib/email/announcement.ts` (client+server safe): `fillPlaceholders` (tolerant of
  `{{ spaced }}` tokens; leaves unknown tokens untouched so typos are visible), `buildAnnouncementVars`,
  `DEFAULT_ANNOUNCEMENT`, `ANNOUNCEMENT_PLACEHOLDERS`.

### 7.7 Exports (`/admin/exports` + `/admin/exports/[dataset]`)

Index page shows a **Full export** link + one card per dataset (with row counts):

| Dataset | Content |
|---|---|
| registrations | Every player, full detail (~35 columns) |
| franchises | All teams: purse spent/remaining, squad counts, owner login |
| auction-setup | Pre-auction locks (owner/retention/legend) |
| auction-results | Full built squads with final prices |
| wishlists | Summary + combined + one tab per team |
| all | Registrations + Franchises + Setup + Results (wishlists excluded) |

**Route handler** `exports/[dataset]/route.ts` (GET): validates `dataset`; **re-implements the admin
guard inline** (`getUser()` → 401; `profiles.role==='admin'` → 403); calls `buildExport()` and streams
the xlsx (`Content-Disposition: attachment`, `Cache-Control: no-store`).

**Workbook builder** (`lib/exports/workbook.ts`, ExcelJS): `addSheet()` styles each sheet (frozen
bold header, fill, auto-filter, widths, money format `₹#,##0`). Franchise owner emails come from
`fetchOwnerEmails` (needs service key). The filename prefix is **`site.shortName` ("BPCCL")**, e.g.
`BPCCL-<Label>.xlsx`; the workbook creator is `"{name} {season}"`. Also exports `buildWishlistExport`
+ `buildPoolExport` (used by the franchise portal, §9).

### 7.8 Email system (`lib/email`)

**`send.ts`** — server-only Nodemailer SMTP. Env: `SMTP_HOST` (default smtp.gmail.com), `SMTP_PORT`
(default 465; secure when 465 else STARTTLS), `SMTP_USER`, `SMTP_PASSWORD` (Google App Password),
`EMAIL_FROM` (e.g. `"BPCCL <you@yourdomain.com>"`, falls back to `SMTP_USER`). **Graceful skip**: if
user/password unset, `sendEmail` returns `{ok:false, skipped:true}` instead of throwing. **Logo CID**:
reads `leagueConfig.logos.email` (`public/brand/bpccl-logo.png`) once and caches it as an inline
attachment with cid **`brand-logo`** (`BRAND_LOGO_CID`); templates reference `<img src="cid:brand-logo">`.
`sendEmail({to,subject,html,replyTo?}) → {ok,skipped?,error?}`.

**`templates.ts`** — inline-styled HTML. BallPark palette: navy `#0b1f4b`, soft-navy `#0e2a5e`, gold
`#D4AF37`, cream `#f4f0e6`, slate `#a9b3c9`, ball-red `#d62839`, page bg `#f4f0e6` (cream).

- **`shell(heading, bodyHtml, {preview})`** — the branded wrapper (hidden preheader, logo + shortName +
  season header, gold rule, body, footer). All headings/values HTML-escaped via `escapeHtml`.
- **`confirmationEmail(fullName, registrationCode?)`** — registration received, with ID callout.
- *(`aadhaarReminderEmail` removed — 2026-10-23, with the Aadhaar-image flow.)*
- **`sponsorEnquiryEmail(data)`** — internal notification to the partnerships inbox; caller sets
  reply-to = sponsor.
- **`approvalEmail(fullName, category)`** — "You're in the auction pool" + category callout.
- **`rejectionEmail(fullName, reason)`** — "Registration update" + the exact reason.
- **`auctionLiveEmail(fullName, youtubeUrl)`** — "The auction is live" + watch CTA (sent to approved
  players when the auction begins).
- **`renderAnnouncementHtml({heading, bodyText, preview})`** — wraps an admin-composed announcement;
  `formatBodyText` turns blank lines → `<p>`, single newlines → `<br/>`, all HTML-escaped.

### 7.9 Post-Auction Squad Edits (`/admin/post-auction`)

After the auction concludes, the admin fixes up squads on each franchise's behalf. Page →
`PostAuctionManager` (client, `useAuction` live snapshot + the approved pool from `players`). A
franchise selector opens a per-team panel (spend / remaining / purse, squad n/max, below-min flag).
Three operations, **auction-bought players only** (owner/retention/legend setup locks are protected):

- **Replace (swap)** — a per-row **Replace** button opens a searchable unsold picker; choosing a
  player calls **`post_replace_player(franchise, out_player, in_player)`**. The incoming player
  **inherits the outgoing player's exact price**, so the team's spend and squad size are unchanged.
- **Add (net addition)** — the **Add player** picker shows each unsold player's category **base
  price** + affordability; choosing one calls **`post_add_player(franchise, player)`**, which charges
  `league_settings.base_price[category]`, requires `purse_remaining >= base` and `squadCount < squad_max`.
- **Release (net removal)** — a per-row **Release** button (two-step confirm) calls
  **`post_release_player(player)`**, which **refunds the full price paid** (a clean post-auction
  correction, NOT the in-auction 70% penalty of `release_player`).

RPCs are called from the browser client (the admin is `is_auction_staff()`), then `refetch()`
updates the live view. They are **not status-gated** (run while the auction is `completed`) and are
**non-undoable** — `undo_last_action()` treats `post_released`/`post_added`/`post_replaced` as
boundaries (reverse a change by making the opposite edit). See §5.2 for the RPC definitions.

> Design defaults: standalone Release refunds the **full** price (not a penalty); Add uses the
> category **base price** (0 for any category still seeded 0 — set real values in Auction Setup first).

---

## 8. Auction System

### 8.1 Model & philosophy

The auction is **admin-driven, not click-to-bid**. Bidding happens **verbally in the room**; the
software is the **system of record + projector/stream display**, never a bidding engine. There is
**no per-franchise bidding console** — owners do not place bids through the app. A single auctioneer
operates the console, taps a running "live bid" as teams call out, then records the final sale.

Currency is **mock "points"** (integers; `formatMoney()` uses `Intl.NumberFormat("en-IN")`). Admin
surfaces render `₹`; the public big screen uses the 🪙 emoji and the stream ticker uses an inline SVG
coin (points, not cash).

**Lifecycle states** on the `auction_state` singleton (`status`): `setup → in_progress → paused →
completed`; **Reopen** `completed → in_progress`; **Reset** returns to `setup` keeping the setup.
Transitions are plain `auction_state.status` updates (`updateState()`); putting a player on the block
also forces `in_progress`.

### 8.2 Auction Setup — `/admin/auction-setup`

Page → `AuctionSetup` (subscribes via `useAuction`; loads the approved pool from `players`,
excluding anyone already locked). Each `SetupCard` has three `LockSection`s:

| Section | Cap | Acquisition type | Price source (per category) |
|---|---|---|---|
| Owners | 3 | `owner` | `owner_base_price[category]` |
| Retentions | 2 | `retention` | `retention_base_price[category]` |
| Legend | 1 | `legend` | `legend_base_price[category]` |

Each lock → `lock_squad_member(p_franchise, p_player, p_type)`; removal (✕) → `unlock_squad_member(p_player)`.
The player's per-category base price is deducted from purse; each lock counts toward the squad minimum.
Players picked via the `PlayerSearch` combobox.

- **`display_as_owner` flag** — the Legend section exposes an "Also an owner — show as Owner" checkbox,
  writing `squad_members.display_as_owner` directly (admin RLS). Only changes the portal label.
- **`Season1Panel`** — ticks `played_season_1` (RTM eligibility), writing `franchises.played_season_1`
  directly. Shows live RTM state (available/used, used-against counts).
- **`BasePricePanel`** — Owner / Retention / Legend × categories → saves `owner_base_price`,
  `retention_base_price`, `legend_base_price` to `league_settings` (admin RLS).
- **`BiddingPricePanel`** — Base / Step × categories → saves `base_price` (opening price) and
  `step_price` (live-bid tap increment).

### 8.3 Auctioneer console — `/admin/auction`

Page → `AuctioneerConsole` (subscribes via `useAuction`; loads its own pool from `players` incl. `age`,
`cricheroes_url`).

- **Category flow** — buttons for `settings.categories` (Legend → A+ → A → B). Sets
  `auction_state.current_category`.
- **Pool filters** — category (URL `?cat=`, sentinel `all`), age bucket (URL `?age=`, `u35`/`o35`),
  local text search. `available` excludes sold/locked and the on-block player. Each row → **"Put up"**
  (`putUp`) which sets `current_player_id`, clears prior result + live bid, forces `in_progress`.
- **Live Bid tracker (`LiveBidPanel`)** — one button per franchise with remaining purse + squad count (disabled
  when squad full; red when can't afford). First tap opens at the category **base price**; each tap
  raises by **step** (category `stepPrice`, fallback `bidIncrement`/1000) and reassigns the highest
  bidder. Corrections: `−step`, Clear, "Set exact ₹". Writes are **optimistic + fire-and-forget** into
  `auction_state.current_bid` / `current_bid_franchise_id` (no RPC) so rapid tapping isn't gated on
  round-trips.
- **Record Sale (`SellPanel`)** — amount + winning franchise **auto-follow the live bid** until edited
  ("Reset to live bid" restores). Guardrails: franchise selected, valid amount, squad `< squad_max`,
  sufficient purse; soft warning if still below `squad_min`. **Confirm Sale** → `sell_player`.
  **Mark Unsold** → `mark_player_unsold`.
- **RTM sale flow** — a "Player taken via RTM" toggle: the winning select becomes the **primary
  bidder**; a separate **RTM team** dropdown lists only `played_season_1 && rtm_used < rtm_per_franchise
  && ≠ primary`. Guardrails block if primary is at the against-cap or the RTM team is full / can't
  afford. **Confirm RTM Sale** → `sell_player_rtm`.
- **Purses & Top-ups (`TopupRow` per franchise)** — squad count `n/max · min`, purse bar, remaining;
  two **top-up** buttons → `apply_topup`; **Release** button (only with ≥1 auction pick) → two-step
  confirm showing the costliest auction pick, the 70% refund, the forfeited 30% → `release_player`
  (non-undoable).
- **Global controls** — **Undo** (`undo_last_action`, stops at a release boundary); **Start / Resume /
  Pause / Complete / Reopen** (status updates); **Reset** — two-step: warning banner **and** type
  `RESET` to enable → `reset_auction()` (keeps setup, clears only auction picks).
- All RPC calls go through `callRpc()` (busy + `{ok,error}` + refetch). Plain writes via
  `updateState()` / `setBid()`.

### 8.4 Big screen — `/auction/display`

Page server-fetches the snapshot **and** sponsors; renders `AuctionDisplay` — the venue projector
view (no login, read-only, live via `useAuction`). A CricAuction-style **16:9 stage** sized entirely
in **container-query units (cqh/cqw)** (`container-type: size`), letterboxing to fill any screen with
**no scroll**. Background `leagueConfig.logos.bigScreenBackground` (`/auction-bg.png`). Top → bottom:

- **Top bar** — crest (`leagueConfig.logos.main`) + `shortName` + "season · Live Player Auction"; centered
  "Live Auction" + pulsing dot + venue; **Title Sponsor** logo top-right.
- **Player profile box** (portrait photo inside at full height; silhouette fallback) — name; category +
  role chips; **Age / Skill / Batting / Bowling** (derived from `roles` via `deriveStyleFromRoles`,
  preferring DB columns if set); up to 6 career **stats** (Matches / Runs / Bat Avg / Bat SR / Wickets /
  Econ). Waiting placeholder when no player is up.
- **Current-bid strip** — live **Current Bid** (gold, 🪙 + bidder); **Sold** (green, "Sold" / "Sold ·
  RTM" + winner); **Unsold** (red); or "Awaiting Bids".
- **Recently sold feed** — last up-to-8 auction sales.
- **Purse board** — a grid of all franchises: crest, full name, 🪙 remaining, `Squad n/max`, a
  segmented dot progress bar; the leader gets a gold ring.
- **Sponsor strip** — logos across Associate / Statistics / Healthcare / Media tiers (white plate for
  dark logos).
- Overlays: **`SoldCelebration`** (confetti + "SOLD!" popup, GSAP, reduced-motion aware) and a
  **PAUSED** overlay (`fixed inset-0`, z-50).

### 8.5 Stream ticker — `/auction/ticker`

Page → `AuctionTicker`; its `layout.tsx` injects `html,body{background:transparent !important}` so only
the bar paints — for compositing as an **OBS/vMix Browser Source** over the YouTube video (noindex). A
transparent 16:9 lower-third in cqw/cqh units. Left → right:

- **CURRENT BID box** (white) — live `currentBid.amount` (or the player's **Base Value** = category
  `basePrice` before any bid); recolors to green **Sold** / "Sold · RTM" or grey **Unsold**. Amount
  prefixed with the inline SVG **`Coin`**.
- **Player card** — portrait popping above the bar + navy panel with name, a **Base Value** chip, the
  category chip, up to 3 role chips.
- **Team board** (all franchises) — **Team · Remaining · Max Bid**; shows `ROWS_VISIBLE=4` rows, auto-rotating every
  `ROTATE_MS=4500 ms`. The leading franchise is **pinned to the top row** (gold-ringed). **Max Bid =
  the live current bid, shown only on the leader row** (others show "—").
- **Idle brand strip** — when no player is up: crest · "`{shortName} {season}` · Live Auction" · LIVE dot
  (e.g. "BPCCL Season 1 · Live Auction").

The **`Coin`** is an inline gold-disc SVG (not the 🪙 emoji) because OBS/vMix CEF browser sources often
lack colour-emoji fonts.

### 8.6 Snapshot & realtime

**`lib/auction/snapshot.ts › fetchAuctionSnapshot(supabase)`** issues five parallel reads (latest
`auction_state`, earliest `league_settings`, all `franchises`, all `squad_members`, all `players_public`)
and assembles an **`AuctionSnapshot`**:

- `state` `{id, status, current_player_id, current_category}`.
- `currentPlayer` — resolved from `players_public`: `full_name, photo_url, assigned_category, age,
  jersey_number, role, roles[], batting_style, bowling_style, cricheroes_url`, plus `stats[]` (6
  career fields, blanks filtered).
- `currentBid` `{amount, franchise_id, franchise_name, franchise_short_code}`.
- `result` (`SaleResult`) `{status, franchise_*, amount, via_rtm}`.
- `franchises` (`FranchiseView[]`) — per team: purse + top-up flags + `played_season_1`, `rtm_used`,
  `rtm_against_count`, plus a derived `squad` (`SquadEntry[]`: `player_id, full_name, price,
  acquisition_type, category, display_as_owner`) and `squadCount`. Names joined in JS from `players_public`.
- `recentSales` — up to 8 auction members.
- `settings` — `categories[]`, `retentionBasePrice`, `ownerBasePrice`, `legendBasePrice`, `basePrice`,
  `stepPrice` (all per-category), `bidIncrement`, `defaultPurse` (175000), `squadMin` (17), `squadMax`
  (25 fallback), `topup1`/`topup2`, `rtmPerFranchise` (1), `rtmMaxAgainst` (2).

**`lib/auction/use-auction.ts › useAuction(initial)`** (client) subscribes to **one** Realtime channel
`"auction-room"` listening to `postgres_changes` (event `*`, schema `public`) on **three tables**:
`auction_state`, `franchises`, `squad_members`. Any change schedules a **150 ms debounced refetch** of
the whole snapshot (a monotonic `seqRef` prevents stale clobbering; on failure keeps the last good
snapshot). Returns `{ data, live, refetch }`.

**Data flow:** Console writes to `auction_state` (live bids, status, on-block player) or calls RPCs that
mutate `squad_members`/`franchises`/`auction_state` → Postgres change events → every `useAuction`
subscriber (console, big screen, ticker) debounce-refetches → the display/ticker re-render live. Live
bids additionally use an optimistic local override on the console.

### 8.7 `FRANCHISE_META` — `lib/franchises.ts`

A curated presentation layer keyed by franchise `short_code`. Each entry has `logo` (crest path in
`public/franchises/`, e.g. `T1 → /franchises/t1.png`), `region`, `tagline`, `accent` (hex). **In this
fork `FRANCHISE_META` is intentionally EMPTY** — the previous league's team artwork was removed during
setup, so every team renders with its **initials** (`initialsOf(name)`) + the default accent until real
BallPark crests are added. Franchise identity (name, purse) stays in the DB — this module only adds the
optional crest/marketing layer.

> Note: `current-player-card.tsx` and `purse-bars.tsx` are used by the **auctioneer console**, not the
> redesigned big screen (which renders its own CSS-module layout).

---

## 9. Franchise Owner Portal & Pool Creation

### PART A — Franchise Owner Portal

Lives under `app/franchise/`. Public auth pages sit directly there; the authenticated dashboard sits in
a route group `app/franchise/(dash)/` (so the dashboard is served at `/franchise`).

#### 9.1 Authentication & franchise linkage

An owner is a Supabase Auth user whose `profiles` row has `role='franchise_owner'` and a non-null
`franchise_id`. No self-signup — admins provision accounts. Guards (`lib/auth.ts`):

- `getCurrentProfile()` — the signed-in user's `profiles` row or null.
- `requireFranchiseOwner()` — the `(dash)` guard. Redirects to `/franchise/login` if no user;
  `?error=forbidden` if not a linked owner. Returns `{profile, franchise}`.
- `requireAdmin()` — used by the Pool editor.

- **`/franchise/login`** — if already a logged-in owner, redirects to `/franchise`. `?error=forbidden` /
  `?reset=success` show notices. `FranchiseLoginForm` → **`franchiseLogin`** action: signs in, verifies
  owner+franchise (else signs back out), redirects to `/franchise`.
- **`/franchise/forgot-password`** — `FranchiseRequestPasswordReset` form → **`franchiseRequestPasswordReset`**:
  `resetPasswordForEmail(email, {redirectTo: /franchise/reset-password})`; **privacy-preserving** —
  always returns `{sent:true}`.
- **`/franchise/reset-password`** — a **GET route handler** (so the code→session exchange can write auth
  cookies). On `error`/no `code` → `/franchise/forgot-password?error=expired`; else
  `exchangeCodeForSession(code)` → `/franchise/update-password`.
- **`/franchise/update-password`** — `UpdatePasswordForm` → **`franchiseUpdatePassword`**: password ≥8 +
  matching confirm + live session; `updateUser({password})`; signs out; redirects to
  `/franchise/login?reset=success`. Also linked from inside the dashboard ("Change password").
- **`franchiseSignOut`** — signs out, redirect to `/franchise/login`.

#### 9.2 Dashboard (`/franchise`)

**Layout** — `requireFranchiseOwner()`; sticky header (BrandMark, franchise name, "Change password",
sign-out). **Page** — `requireFranchiseOwner()` then `getApprovedPool()`, in parallel
`getWishlist(pool)`, `getSquad(franchise.id, pool)`, `getSoldPlayerIds()`.

**`FranchiseDashboard`** (client):
- **Summary tiles**: Purse Remaining (`remaining of total`), Squad (count + spent), Wishlist (count).
- **Three tabs** (`pool | wishlist | squad`): **"Unsold Players"** (tab key `pool`, renamed from
  "Player Pool"), **"Wishlist"**, **"My Squad"**.
- **Live updates — the `"franchise-live"` channel**: one Realtime channel with **two** subscriptions,
  both → `router.refresh()`: (1) `squad_members` event `*` (unfiltered) so sold players drop out and the
  squad updates live; (2) `franchises` event `*` **filtered to this team's own row** so the wallet
  reflects purse changes that don't touch `squad_members` — i.e. **top-ups and releases** (both only
  update `franchises`). This fixes a bug where wallets didn't update after a top-up/release.
- **Per-category tallies that double as filters** (`CategoryTally`): count chips for Legend / A+ / A / B
  (+ "Uncategorised"), plus "All". Clicking a chip filters; clicking active (or "All") clears. Each tab
  has independent category-filter state.
- **Unsold Players tab filters**: text search (name), role filter (`ROLE_GROUPS`), age filter
  (`AGE_BUCKETS`). Tally counts reflect the other (non-category) filters. `availablePool` = pool minus
  `soldIds`. A "Download pool (Excel)" link (→ `/franchise/pool-export`). Each card: avatar, name,
  category badge, age badge, role chips, stat line, CricHeroes link, and a **Wishlist toggle**.
- **Wishlist tab**: a tally + "Download Excel" (→ `/franchise/wishlist-export`), then `WishlistRow`s
  (player + **Target Amount** input + **Remarks** input + Save + remove). **Optimistic UI** via
  `useOptimistic`.
- **My Squad tab**: a table **Player / Category / Contact / Price / Type**. Type shows "owner" if
  `display_as_owner` else the raw type. **Contact** = `tel:` link; phone comes from `my_squad_contacts()`
  (RLS hides phone on the pool views).

#### 9.3 Server actions (`app/franchise/actions.ts`)

Wishlist actions resolve the caller's franchise via `currentFranchiseId()` (owner role required); IDs
validated against `UUID_RE`; RLS scopes `wishlists` to the owner's franchise.

| Action | Behavior |
|---|---|
| `franchiseLogin` | Sign in, verify owner+franchise else sign out; redirect `/franchise`. |
| `franchiseSignOut` | Sign out, redirect `/franchise/login`. |
| `franchiseRequestPasswordReset` | Send reset email; always `{sent:true}`. |
| `franchiseUpdatePassword` | ≥8 + match + live session; update password; sign out; redirect. |
| `addToWishlist(playerId)` | Upsert into `wishlists` (`onConflict`, ignore duplicates). Revalidate. |
| `updateWishlist(playerId, amount, remarks)` | Parse amount (whole/non-negative/blank→null); remarks ≤500; update row. Revalidate. |
| `removeFromWishlist(playerId)` | Delete the row. Revalidate. |

#### 9.4 Exports

Both are **GET route handlers** returning `.xlsx` (built via `workbook.ts`), guarded by
`requireFranchiseOwner()`:

- **`/franchise/wishlist-export`** — `getApprovedPool` + `getWishlist` → `buildWishlistExport`. Single
  "Wishlist" sheet. Filename `BPCCL-Wishlist-<slug>.xlsx` (prefix = `site.shortName`).
- **`/franchise/pool-export`** — `getApprovedPool` + `getSoldPlayerIds`, filtered to available players →
  `buildPoolExport`. Single "Player Pool" sheet. Filename `BPCCL-Player-Pool.xlsx`.

#### 9.5 Queries (`lib/queries/franchise.ts`)

- **`getApprovedPool(): PoolPlayer[]`** — `*` from the **`players_pool`** view ordered by name (phone
  NOT exposed).
- **`getSoldPlayerIds(): string[]`** — all `player_id`s in `squad_members` across all franchises.
- **`getWishlist(pool): WishlistEntry[]`** — `wishlists` (RLS-scoped) newest first, each joined in JS to
  its `PoolPlayer`.
- **`getSquad(franchiseId, pool): SquadEntry[]`** — `squad_members` for the franchise; separately calls
  **`my_squad_contacts()`** for phones (RLS hides phone on the pool views) and merges by id; maps
  `price → sold_price`.

### PART B — Pool Creation (`/pools` and `/pools/edit`)

A broadcast-styled screen for the pre-tournament draw: team crests dragged into two groups over a
designed backdrop. **No database** — arrangement lives in the editor's `localStorage` and syncs to the
display via an ephemeral Supabase Realtime **broadcast** channel.

- **Backdrop + slots**: `leagueConfig.logos.poolsBackground` (`public/pool-bg.png`) with circular
  drop-slots (`SLOTS_PER_POOL = 7` per group) absolutely positioned by percentage coordinates. Group
  keys `A`/`B`; display labels **"Boundary"** (A) and **"Wicket"** (B) (`POOL_LABELS`). *(The 7-per-group
  slot count is inherited; adjust `SLOTS_PER_POOL` + the slot coordinates for the real franchise count.)*
- **`lib/pools/shared.ts`**: `PoolTeam = {code, name, logo}`; `Pools = {A:(string|null)[]; B:(string|null)[]}`
  (each length 7); `SLOTS_PER_POOL=7`; `POOL_CHANNEL="pool-creation"`; `POOL_STORAGE_KEY="bccl-pools-v1"`;
  `SLOTS_A`/`SLOTS_B` (7 `{x,y}` % coords each); `buildPoolTeams(franchises)` (maps rows → PoolTeam via
  `FRANCHISE_META` crests, sorted by name); `normalisePools(raw, validCodes)` (coerces to 7 slots, keeps
  only valid codes, dedupes so a team appears once).
- **`PoolStage`** (`pool-stage.tsx` + `.module.css`) — shared by both views; a 16:9 container-query stage
  (never scrolls). A filled slot draws a dark radial disc (masking the baked-in "TEAM n" label) + the
  crest `<img>`. Interactive mode (editor only): dashed empty slots, gold drag-over highlight, draggable
  filled slots with a × remove badge, native HTML5 drag-and-drop (payload `"code|from|index"`).
- **`/pools/edit`** — `requireAdmin()` (full-bleed, outside admin chrome), noindex. `PoolEditor`: a
  control bar (title, live **Boundary n/7** / **Wicket n/7** counters, "Open display" link, Reset), the
  interactive stage, and a bottom **tray** of unplaced teams (itself a drop target to unassign). `placeTeam`
  handles place/swap; every mutation calls `apply(next)` which `setPools` + writes localStorage +
  **broadcasts**.
- **`/pools`** — public, read-only. `PoolDisplay` seeds from localStorage (same browser) then follows
  broadcasts.
- **Broadcast protocol** (channel `"pool-creation"`): the editor broadcasts a `state` event on every
  change + a **4 s heartbeat**, and replies to a `sync-request`; the display seeds from localStorage,
  subscribes, and on `SUBSCRIBED` sends a `sync-request` so the editor replies immediately.

> A cleaner empty-shield backdrop can replace `public/pool-bg.png` with no code change; nudge
> `SLOTS_A`/`SLOTS_B` if shield positions move.

---

## 10. Infrastructure, Config & Design System

> **Theme note:** the live `app/globals.css` is the BallPark **navy + championship-gold** editorial
> theme (crest-matched), on a **light** base. Legacy VELYXO/green + "royal crest" token names survive
> only as CSS **aliases** so the not-yet-rethemed admin/franchise portals keep working. The CSS is the
> source of truth.

### 10.1 Tech stack & versions (`package.json`: `ballpark-ccl` v0.1.0, private)

Node requirement lives only in `README.md` (**Node 20.18.1+**; 20.19+ / 22.13+ recommended). No
`engines` field, no `.nvmrc`.

**Dependencies:** `next` **16.3.1** (App Router; Next 16 `proxy.ts` convention; typed `LayoutProps`),
`react`/`react-dom` **19.2.8**, `@supabase/ssr` ^0.12.4, `@supabase/supabase-js` ^2.109.0, `@base-ui/react`
^1.7.0, `shadcn` ^4.18.0, `class-variance-authority` ^0.7.1, `clsx` ^2.1.1, `tailwind-merge` ^3.6.0,
`tw-animate-css` ^1.4.0, `gsap` ^3.15.0 + `@gsap/react` ^2.1.2, `lucide-react` ^1.31.0, `nodemailer`
^9.0.5, **`exceljs` ^4.4.0** (spreadsheet lib — **not** `xlsx`), and **`@aws-sdk/client-s3` +
`@aws-sdk/s3-request-presigner`** (R2 public uploads + private-doc presigned URLs).

**devDependencies:** `typescript` ^5, `@types/node` ^20, `@types/react` ^19, `@types/react-dom` ^19,
`@types/nodemailer` ^8.0.1, `tailwindcss` ^4 + `@tailwindcss/postcss` ^4 (Tailwind v4, PostCSS-plugin —
**no `tailwind.config.*`**), `eslint` ^9 + `eslint-config-next` 16.3.1, `supabase` ^2.114.0 (CLI).
Scripts also include `optimize-image` (`tsx scripts/optimize-image.mts`).

### 10.2 Scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `next dev` | Local dev (`localhost:3000`). Also rewrites the agent-files block in `CLAUDE.md`. |
| `build` | `next build` | Production build. |
| `start` | `next start` | Serve the production build. |
| `lint` | `eslint` | ESLint (flat config). |

No `typecheck` script (use `npx tsc --noEmit`), no test script. A `scripts/` dir holds ad-hoc tools
(e.g. `scripts/send-auction-email.mts`).

### 10.3 Environment variables

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Anon key (all access via RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Service role — **bypasses RLS**. Admin client, exports, franchise-owner login creation, email script |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical site URL override (staging) |
| `VERCEL` | Server (Vercel-injected) | Detects any Vercel deploy → resolves canonical to `PROD_SITE_URL` |
| `SMTP_HOST` | Server-only | SMTP host (default smtp.gmail.com) |
| `SMTP_PORT` | Server-only | SMTP port (default 465) |
| `SMTP_USER` | Server-only | SMTP username / Gmail; also the announcements SMTP check |
| `SMTP_PASSWORD` | Server-only | Gmail App Password (requires 2FA) |
| `EMAIL_FROM` | Server-only | Display sender (falls back to `SMTP_USER`) |
| `SPONSOR_ENQUIRY_TO` | Server-only | Recipient inbox for sponsor enquiries. **No hard-coded default** — unset ⇒ enquiry stored but not emailed |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` / `R2_PUBLIC_URL` | Server-only | Cloudflare R2 — player photos + media (public) and private Aadhaar/payment docs (presigned). |
| `PHOTO_STORAGE_PROVIDER` | Server-only | `r2` (default when R2 configured) or `supabase` (fallback). |
| WhatsApp (Pabbly) webhook env | Server-only | Pabbly Connect workflow URL(s) for WhatsApp sends (§14). |

Email is **optional** (unset SMTP vars → sends silently skipped). `.env.local` is gitignored;
`.env.example` is the committed template.

> **Service-role key:** a valid `SUPABASE_SERVICE_ROLE_KEY` is needed to create/list franchise-owner
> logins via the auth-admin API. If the admin API rejects the key, create owner logins via SQL / the
> Supabase dashboard until a valid key is in place.

### 10.4 Supabase clients (`lib/supabase/`)

All typed with `Database`:
- **`client.ts › createClient()`** — browser client (anon). Client Components + all Realtime.
- **`server.ts › createClient()`** (async) — server client reading/writing cookies (anon). Server
  Components, Route Handlers, Server Actions. Per-request.
- **`middleware.ts › updateSession(request)`** — refreshes the session each request via
  `auth.getUser()`. Nothing must run between client creation and `getUser()`.
- **`admin.ts › createAdminClient()`** — service-role client (`autoRefreshToken:false`,
  `persistSession:false`). **Bypasses RLS, server-only.**

### 10.5 Middleware / proxy (`proxy.ts`)

Next 16 renames middleware to **`proxy`**. Root `proxy.ts` delegates to `updateSession` (session refresh
only — no route protection here; guards live in layouts). Matcher excludes `_next/static`, `_next/image`,
`favicon.ico`, and image assets.

### 10.6 Design system (current `app/globals.css`)

A **light-base editorial** theme (BallPark), two-colour brand drawn from the crest: **navy + metallic
championship gold**, with **ball-red reserved for error/destructive only**. Tailwind v4 `@theme inline`
tokens driven by CSS variables. Imports: `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`.

**Brand scale** (use directly, e.g. `bg-navy-950`, `text-gold-400`): `--navy-950 #07142e`, `--navy-900
#0b1f4b`, `--navy-700 #163a8a`, `--gold-400 #D4AF37`, `--gold-600 #A16207`, `--gold-soft #ECD27A`,
`--ball-red #d62839`, `--cream-100 #f4f0e6`, `--ink-900 #0b1220`, `--muted-ink #5b6478` (muted on
light), `--muted-dusk #a9b3c9` (muted on dark). **Light base:** `--background #ffffff`, `--foreground
#0b1220`, `--card #ffffff`, `--radius 0.75rem`. **Back-compat aliasing:** legacy VELYXO/royal names are
repointed — `--color-lime`/`--color-chalk`/`--color-royal` etc. map onto the gold/cream/navy scale — so
the not-yet-rethemed portals keep rendering.

**Fonts** (via `next/font/google` in `app/layout.tsx`): **Archivo** (`--font-display`/`--font-heading`,
includes the `wdth` axis for editorial wordmarks), **Inter Tight** (`--font-sans`/`--font-mono`, body/UI),
and **Great Vibes** (`--font-script`, the cursive accent used by `.script-accent` in headings).

**Motif helpers:** `.editorial-heading`, `.display-wordmark`, `.eyebrow`, `.script-accent`, gold rules,
and glow utilities — all with reduced-motion fallbacks.

**GSAP:** `components/site/reveal.tsx` (scroll-reveal, IntersectionObserver, reduced-motion aware); the
convention is reused by the auction `sold-celebration`.

**Vendored skill:** `ui-ux-pro-max-skill-main/` (~23 MB) is **excluded** everywhere (gitignore, tsconfig,
ESLint) — not part of the build.

**shadcn (`components.json`):** `style: "base-nova"`, `rsc:true`, `tsx:true`, baseColor neutral, CSS vars
on, `iconLibrary:"lucide"`. The `Button` primitive wraps `@base-ui/react/button` + CVA (variants
default/outline/secondary/ghost/destructive/link; sizes default/xs/sm/lg/icon*).

### 10.7 Next config (`next.config.ts`)

- **`outputFileTracingIncludes`**: `{ "/**": ["./public/brand/bpccl-logo.png"] }` — ships the crest PNG
  with serverless functions so emails can embed it as an inline CID (keep in sync with
  `leagueConfig.logos.email`).
- **`images.remotePatterns`**: allows `https://*.supabase.co/storage/v1/object/public/**`,
  `https://**.r2.dev/**` (player photos/media on R2), **`https://i.ytimg.com/vi/**`** (YouTube
  lite-embed posters for reels/legends), and the custom `R2_PUBLIC_URL` host if set.
  `unoptimized: true` (images served as-is; no Vercel optimizer).
- **R2 env** (`.env.local`): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_BUCKET`, `R2_PUBLIC_URL` (+ optional `PHOTO_STORAGE_PROVIDER=r2|supabase`) drive
  `lib/storage` photo uploads. Dep: `@aws-sdk/client-s3`.
- **No redirects/headers.** www↔non-www and http→https canonicalization is intentionally **NOT** handled
  here (doing so caused an `ERR_TOO_MANY_REDIRECTS` outage). Canonicalization lives **only** in Vercel →
  Project Settings → Domains. The Vercel primary domain is the **www** host
  (`https://www.bpccl.in`; apex `bpccl.in` 301s to it), which must match `PROD_SITE_URL` (sourced from
  `leagueConfig.prodSiteUrl`).

### 10.8 Build & deploy

- **Hosting:** Vercel (app) + Supabase Cloud (Postgres/Auth/Realtime/Storage). No separate server; no
  Socket.io — Supabase Realtime is the only real-time layer.
- **Vercel env:** the same variables must be set in Vercel; canonical domain under Settings → Domains.
- **Migrations:** `npx supabase db push` applies `supabase/migrations/*.sql` to the remote DB.
- **Types workflow:** the intended command is `npx supabase gen types typescript --linked > lib/database.types.ts`,
  but **Docker is unavailable** here, so `lib/database.types.ts` is **hand-edited** to match each new
  migration's columns/RPCs. `lib/types.ts` re-exports convenience aliases from it.
- **Verification loop:** push to Supabase; run `npx tsc --noEmit` + `npx eslint`; verify locally; commit
  + push **directly to `main`** (no feature branch/PR, per user preference); record progress in `CLAUDE.md`.

### 10.9 Root layout (`app/layout.tsx`)

Loads **Archivo** + **Inter Tight** + **Great Vibes** (font CSS vars on `<html>`); `metadataBase =
new URL(getSiteUrl())`; default title `"{shortName} | {name}"` with template **`"%s | {shortName}"`**
(e.g. `%s | BPCCL`); description + keywords built from `site`; full OpenGraph (`en_IN`, image
`/brand/og.png`) + Twitter `summary_large_image`; renders `<OrganizationJsonLd />`. No React context
providers — auth/session is cookie-driven via the proxy.

### 10.10 `lib/utils.ts`, `lib/site.ts`, `lib/types.ts`

- **`lib/utils.ts`** — `cn(...) = twMerge(clsx(...))`.
- **`lib/league.config.ts`** — the single source of truth for brand copy + asset paths (§6.7).
- **`lib/site.ts`** — re-exports `site` from `leagueConfig`; owns `navLinks`, `PROD_SITE_URL`,
  `getSiteUrl()`, `SPONSOR_TIERS`.
- **`lib/types.ts`** — re-exports `Database` + `Tables<T>`/`TablesInsert<T>`/`TablesUpdate<T>` + named row
  aliases (`LeagueSettings, Franchise, Profile, Player, AuctionState, Bid, Squad, SquadMember, AuctionLog,
  Match, Innings, Ball, Sponsor, Wishlist`) + the view row `PoolPlayer` (`Views["players_pool"]`). Import
  row types from here, not from `database.types.ts` directly.

---

## 11. Not Yet Built & Known Gaps

**Not yet built (future phases):**
- **Live match scoring console + public live scorecard** — `innings` / `balls` tables + Realtime exist;
  `/admin/scoring` is a `soon` stub; `/live/[matchId]` is not implemented. *(Fixtures + per-group points
  table **are** built in this fork — §9/§14.)*
- **Auto-enforced composition caps** — Core-5 / matchday-13 category caps + the 30–34 per-team cap are
  stored in `league_settings` but enforced manually for now (§14).
- **Social/content hub** (auto-generated shareable graphics).
- Razorpay or any real-money payment flow (out of scope — registration fee is UPI; the auction is mock).

**Known gaps / gotchas for the next developer:**
1. **Service-role key** — creating franchise-owner logins via the auth-admin API needs a valid
   `SUPABASE_SERVICE_ROLE_KEY`; if it's missing/rejected, `/admin/franchises` shows a yellow banner and
   owner emails blank. Workaround: create owners via SQL / the Supabase dashboard.
2. **Email requires SMTP** — without `SMTP_USER`/`SMTP_PASSWORD`, all sends are silently skipped (surfaced
   in UI result strings + the announcements SMTP-off banner).
3. **`database.types.ts` is hand-maintained** (Docker unavailable → `supabase gen types` isn't run). When
   you add a migration, hand-edit the types to match.
4. **Base prices seed to 0** — owner/retention/legend/bidding base prices default to 0 per category; an
   admin must set real values from the setup UI or setup locks cost 0.
5. **`players` / `sponsor_enquiries` inserts omit `.select()`** — public RLS permits INSERT but not SELECT.
6. **`squad_min` is advisory** — only `squad_max` is enforced in SQL (`sell_player`/`sell_player_rtm`).
7. **Legacy tables/columns remain** — `bids`, `squads`, and the `*_per_franchise` settings columns are
   superseded but still present. The live auction uses `squad_members` + `auction_log`.
8. **Legacy VELYXO/royal token names are aliases** — the live theme is the BallPark navy/gold editorial
   system; old green names still resolve so un-rethemed portals work. Trust `globals.css`.
9. **Any all-rows `DELETE`/`UPDATE` in an RPC must carry an explicit `where true`** — Supabase's
   safe-update (supautils) guard rejects unqualified bulk statements even inside SECURITY DEFINER.
10. **Never add host redirects to `next.config.ts`** — canonicalization is Vercel-only (an outage was
    caused by doing otherwise). `PROD_SITE_URL` (`leagueConfig.prodSiteUrl` = `www.bpccl.in`) must match
    the Vercel primary (www) domain.
11. **Fresh Supabase projects need the grant migrations** — `grant_data_api_access` + `grant_service_role`
    (and the `restore_players_public_insert_policy`); without them PostgREST returns `42501` (§14).
12. **Base prices still seed to 0** — set real owner/retention/legend/base/step prices in Auction Setup
    before the auction, or setup locks cost 0.

---

## 12. Developer Setup & Workflow

**Prerequisites:** Node 20.18.1+ (20.19+ / 22.13+ recommended), a Supabase project, the Supabase CLI
(bundled as a devDependency).

**Local setup:**
1. `npm install`
2. Copy `.env.example` → `.env.local` and fill in: `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (for admin ops/exports/owner logins), the
   `SMTP_*` block (for email), the **`R2_*` block** (player photos + private docs), optionally
   `NEXT_PUBLIC_SITE_URL` / `SPONSOR_ENQUIRY_TO` / `PHOTO_STORAGE_PROVIDER`, and the Pabbly WhatsApp env.
3. Set brand facts in **`lib/league.config.ts`** (name, tagline, founders, venue, logos, prod URL, code
   prefix, contacts, handbook) and drop artwork into `public/` (see §6.7 / §13).
4. Apply migrations: `npx supabase db push` (links to the remote DB). The `…_ballpark_baseline` + grant
   migrations must be present; keep any new migration after the baseline.
5. Create the first admin: create the Auth user (dashboard), then insert its `profiles` row with
   `role='admin'`.
6. `npm run dev` → `http://localhost:3000`.

**Making changes (the established loop):**
1. Edit code / add a migration under `supabase/migrations/` (timestamped filename).
2. `npx supabase db push` to apply the migration remotely.
3. Hand-edit `lib/database.types.ts` to reflect any new columns/RPCs (Docker-based codegen isn't available).
4. `npx tsc --noEmit` and `npx eslint` — both must be clean.
5. Verify locally (run the dev server; drive the affected flow).
6. Commit and push **directly to `main`** (no feature branch/PR, per the user's preference). Co-author
   trailer as configured.
7. Record what changed in `CLAUDE.md` (the "Recent updates" log + the Current Status checklist).

**Key entry points when exploring the code:**
- Public: `app/(marketing)/`, `app/register/`, `components/site/`, `lib/queries/{franchises,sponsors,settings}.ts`, `lib/registration.ts`, `lib/categorization.ts`.
- Admin: `app/admin/(protected)/`, `components/admin/`, `lib/auth.ts`, `lib/queries/players.ts`, `lib/exports/workbook.ts`, `lib/email/`.
- Auction: `app/admin/(protected)/auction{,-setup}/`, `app/auction/{display,ticker}/`, `components/auction/`, `lib/auction/{snapshot,use-auction}.ts`, `lib/franchises.ts`.
- Franchise portal + pools: `app/franchise/`, `components/franchise/`, `lib/queries/franchise.ts`, `app/pools/`, `components/pools/`, `lib/pools/shared.ts`.
- Infra: `lib/supabase/*`, `lib/site.ts`, `lib/types.ts`, `next.config.ts`, `proxy.ts`, `app/globals.css`, `app/layout.tsx`.
- Data: `supabase/migrations/` (authoritative), `lib/database.types.ts`, `DATA_MODEL.md`.

---

## 13. Client Onboarding Checklist (Phase-wise)

> **Purpose.** This is the reusable playbook for standing up this platform for a **new league/client**.
> It lists, phase by phase, every input, asset, decision and credential you need to collect from the
> client (and from your own provisioning) to take a fresh fork from empty repo → live site. Use it as a
> literal checklist: each 📥 line is "something the client must give you"; each 🔧 line is "something you
> set up". Where a value lives in code vs the DB is noted so you know what's a code edit vs an
> admin-portal entry.
>
> **Two places configuration lives, always:**
> - **`lib/league.config.ts`** — static *brand copy + asset paths* (name, tagline, founders, venue,
>   contacts, socials, logo paths, prod URL, registration-code prefix, handbook link). Code edit + redeploy.
> - **`league_settings` (single DB row)** — all *league numbers + dates + rules + payment details*
>   (franchise count, purse, squad sizes, categories, prices, fees, dates, UPI id/QR, age rules, ground
>   fields). Admin-portal editable, no redeploy.
>
> Everything else (franchises, sponsors, clients, legends, reels, FAQs, ground media, fixtures) is
> **row data** entered through the admin portal or seeded via SQL.

### Phase 0 — Accounts, infrastructure & credentials (before any code)

🔧 Fork the repo; rename `package.json` name; confirm Node 20.18.1+.
📥 **Domain** — the client's production domain (apex + www decision). You set the **www** host as the
   Vercel primary; apex 301s to it. Goes in `lib/league.config.ts › prodSiteUrl` **and** Vercel → Domains
   **and** `NEXT_PUBLIC_SITE_URL`. (Never add host redirects in `next.config.ts` — Vercel only.)
🔧 **Supabase project** (new, dedicated — never reuse another league's). Collect:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - Push migrations: `npx supabase db push` (the `…_ballpark_baseline.sql`-style baseline must remain the
     brand reset; keep the Data-API grant + service-role grant migrations — a fresh project needs them or
     PostgREST returns `42501`).
🔧 **Cloudflare R2** — two buckets' worth of config: a **public** bucket (player photos, logos, ground
   media, legend/reel posters) and the **private** bucket flow (masked Aadhaar + payment screenshots).
   Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`
   (+ optional `PHOTO_STORAGE_PROVIDER`). Add the r2.dev host to `next.config.ts › images.remotePatterns`.
🔧 **Vercel project** — connect repo; set **all** env vars above in Vercel; set the primary domain.
📥 **SMTP mailbox** — client's sending mailbox (Gmail/Workspace). You need `SMTP_USER` + an **App
   Password** (`SMTP_PASSWORD`; requires 2FA on the account), optional `EMAIL_FROM`, and
   `SPONSOR_ENQUIRY_TO` (where sponsor enquiries land). Email is optional — unset = sends silently skip.
📥 **WhatsApp (Pabbly Connect)** — if using WhatsApp notifications: the client's Pabbly workflow webhook
   URL(s) + approved template names for `registration_received / approved / rejected / auction_sold`.
   (See `whatsapp_log` table — sends are logged + de-duplicated server-side.)
🔧 Create the **first admin**: create the Supabase Auth user, then insert its `profiles` row with
   `role='admin'`. Until that row exists, admin login signs the user straight back out.

### Phase 1 — Brand & identity (`lib/league.config.ts`, code edit)

📥 **League name** (`name`) + **short name/acronym** (`shortName`) + **season label** (`season`).
📥 **Tagline** (`tagline`) and **vision** paragraph (`vision`, 2–3 sentences; empty hides the intro).
📥 **Registration-code prefix** (`registrationCodePrefix`, e.g. `BPCCL1` → codes like `BPCCL1-7Q3K9M`).
📥 **Public contact email** (`contactEmail`) + **operating entity** (`operator`, schema.org publisher).
📥 **Footer contacts** (`contacts[]`: name + email + phone each).
📥 **Socials** (`socials`: instagram / linkedin / whatsapp — empty string hides each) + **contact phone**
   (`contactPhone`) + **support WhatsApp** (`supportWhatsApp`, a wa.me link) + **venue coordinates line**.
📥 **Founders** (`founders[]`: name, role, message, portrait) — empty array hides the whole Founders
   section. Portraits go in `public/founders/`.
📥 **Handbook link** (`handbookUrl`, e.g. a Drive view URL) — empty hides the "read the handbook" CTA.
📥 **Participating companies** (`companies[]`) for the "about" chips — empty hides them.
📥 **Logo + artwork assets** (paths in `logos`; drop files in `public/`):
   - `main` / `email` crest (PNG, transparent); `hero` (OG/share image); `ground` photo;
     `bigScreenBackground` (auction projector `/auction/display`); `poolsBackground` (`/pools`).
   - Also update `app/icon.png` (favicon) from the logo.

### Phase 2 — League rules & numbers (`league_settings`, admin portal / baseline migration)

📥 **Franchise count** (`franchise_count`) — the baseline seeds `Team 1…N` / `T1…TN` placeholders.
📥 **Starting purse** (`default_purse`) + **top-ups** (`topup_1`, `topup_2`).
📥 **Squad size** (`squad_min` advisory, `squad_max` **enforced in SQL**).
📥 **Player categories** (`categories` jsonb, auction bidding order — e.g. `["Marquee","Category A",
   "Category B"]`) and the per-category **price schedules**: `base_price` (auction opening),
   `step_price` (live-bid increment), `owner_base_price`, `retention_base_price`, `legend_base_price`.
   **All base prices seed to 0 — the client must give you real numbers or setup locks cost 0.**
   Auto-classification thresholds live in `lib/categorization.ts` (code edit if the rubric changes).
📥 **Age rules** — `min_age` (registration floor), `senior_age`, `age_as_of` (eligibility cutoff date),
   `young_player_cap` (per-team count of the younger bracket).
📥 **Composition caps (stored, NOT yet auto-enforced)** — `core_category_cap`, `matchday_category_cap`,
   `matchday_size`; owner/retention counts. Confirm the client's rules; enforcement is manual for now.
📥 **Registration fee** (`registration_fee`, ₹) + **UPI collection details** (`upi_id`, `upi_qr_url`) —
   shown on the registration form for the player to pay.
📥 **Key dates** (`registration_closes_at`, `auction_day_at`, `season_starts_at`, `season_starts_note`).
🔧 **`registration_open`** toggle — true while registering, flip false post-auction.

### Phase 3 — Public-site content (row data, admin portal; all consent/permission-gated)

> Rule enforced by DB CHECK constraints (not just UI): a person's row cannot be made **visible** until
> its **consent/permission flag** is confirmed. Collect written permission for every named person/logo.

📥 **Sponsors** (`sponsors`) — per sponsor: name, tier (Title/Co-title/Associate/Ground/Media/Statistics/
   Healthcare/Style Partner), logo, website. (Enquiries land in `sponsor_enquiries`.)
📥 **Client logo wall** (`clients`) — name, logo, website, category + **permission_confirmed**.
📥 **Ground/venue** (`league_settings` ground_* fields) — `ground_name`, `ground_tagline`,
   `ground_address`, `ground_map_url`, `ground_lat/lng`, `ground_whatsapp`, `youtube_channel_url`,
   hero video + poster R2 keys, and trust stats (`stat_clients`, `stat_years`, `stat_matches_hosted` —
   null hides each, never shows 0).
📥 **Ground media gallery** (`ground_media`, section `ground`) — photos (R2) with **alt text** required
   before a photo can be visible.
📥 **Ground facts** (`ground_facts`) — icon + value + label facility chips.
📥 **Legends** (`legends`) — notable players photographed at the ground: name, country (ISO-2),
   role, visit type/month, portrait (R2, alt text), optional YouTube clip + ≤140-char quote,
   **permission_confirmed** + note. One may be `is_featured`.
📥 **Reels** (`reels`) — hand-picked YouTube clips: youtube_id, format (short/video), person name/role,
   optional ≤90-char quote, poster, **permission_confirmed**.
📥 **FAQs** (`faqs`) — Q/A; answers may use tokens `{{age_rule}}`, `{{fee}}`, `{{fee_clause}}` resolved
   from `league_settings` (so ₹0 is never shown). A refund-policy FAQ ships hidden until the client
   provides real copy.
📥 **Shop** (`/shop`) — confirm whether merch is live and supply products/links if so.
📥 **`legends_also_trained`** (text[]) + **`removal_contact_email`** (takedown/removal requests).

### Phase 4 — Franchises & owners (admin portal)

📥 **Real franchise names + short codes** (replace `Team N`/`TN` placeholders) via `/admin/franchises`.
📥 **Franchise crests + marketing meta** (`lib/franchises.ts › FRANCHISE_META`, keyed by short_code:
   `logo`, `region`, `tagline`, `accent`). Crests go in `public/franchises/`. Code edit.
📥 **Franchise owner logins** — per team: email + initial password. Created via `/admin/franchises`
   (**needs a valid `SUPABASE_SERVICE_ROLE_KEY`**; if the admin API rejects the key, create owners via
   SQL / the Supabase dashboard). Each owner's `profiles` row gets `role='franchise_owner'` + `franchise_id`.
📥 **Group assignment** (`franchises.pool`: A=Boundary, B=Wicket) if the league uses groups.
📥 **`played_season_1`** flags per team (RTM eligibility) — set in Auction Setup.

### Phase 5 — Player registration (what players submit; client decides the terms)

> The public form (`/register`) is frictionless (no login). The client decides which terms apply; the
> fields themselves are fixed in `components/site/registration-form.tsx` + `app/register/actions.ts`.
> Collected per player: name, DOB (age rules apply), phone, email, company, work email, CricHeroes +
> LinkedIn URLs, **photo** (compressed to WebP → R2), **playing roles** (multi), **career stats** (7
> fields, free text), **kit**: t-shirt size, lower size, **sleeve type** (Half/Full), jersey number +
> name, optional **professional cricket history** + **medical history** (private), and:
> - **Masked Aadhaar** image → **private** R2 bucket (object key only stored; admin views via short-lived
>   presigned URL and deletes after verifying). Admin also records `aadhaar_verified` + optional last-4.
> - **UPI payment**: transaction id (**UTR**, unique) + amount + **payment screenshot** → private R2.
>   Admin verifies (`payment_verified`). A `BEFORE INSERT` guard forces all review/verification fields to
>   safe defaults on anon inserts — players can never self-approve.

📥 **Registration terms / consent copy** — eligibility declaration, fee clause, DPDP note for medical +
   Aadhaar data. The client owns this legal copy.
📥 **Confirm the fee + UPI id/QR** (Phase 2) actually resolve to the client's account.
🔧 Decide photo storage provider (R2 vs Supabase fallback) and verify uploads end-to-end.

### Phase 6 — Notifications (SMTP + WhatsApp)

🔧 Confirm SMTP sends work (approval/rejection/confirmation/announcement/auction-live emails use the
   branded shell with the inline-CID logo — update `outputFileTracingIncludes` to ship the right PNG).
📥 **Announcement defaults** — the client's standard congrats/fee-reminder copy (editable in
   `/admin/announcements`; placeholders like `{{player_name}}`, `{{franchise_name}}`, `{{price}}`).
🔧 Wire + test Pabbly WhatsApp templates if used; confirm de-dup via `whatsapp_log`.

### Phase 7 — Auction setup & live run (admin portal)

📥 **Per-category prices** finalised (Phase 2) — owner/retention/legend/base/step.
🔧 In **Auction Setup** (`/admin/auction-setup`): lock owners (3) / retentions (2) / legend (1) per team;
   set `played_season_1`; set RTM rules (`rtm_per_franchise`, `rtm_max_against`).
🔧 Dry-run the **console** (`/admin/auction`), the **big screen** (`/auction/display`), and the **OBS
   ticker** (`/auction/ticker`) before the live event. Confirm Realtime propagation.
📥 **YouTube live URL** for the auction-live email to approved players (if sending).

### Phase 8 — Post-auction & squad release (admin portal)

🔧 Use `/admin/post-auction` for corrections (replace / add at base price / release with full refund —
   non-undoable). Set **manual squad order** (`display_order`) in `/admin/squads` → reflected publicly.
🔧 Flip `registration_open=false`; home + `/register` switch to the post-auction "squads are out" state.
📥 Confirm squads are correct before publishing `/franchises` (public, no prices).

### Phase 9 — Fixtures & points table (admin portal)

📥 **Fixture list** — per match: the two teams, date/time, ground, stage (League/Qualifier/Final…),
   pool (A/B or NULL for knockouts). Entered in `/admin/fixtures`; public at `/fixtures`.
📥 **Results** — status + winner + margin (`result_margin` + `result_type` runs/wickets). Points derive
   automatically (win=2, tie/no-result=1).
📥 **NRR** per team (`franchises.nrr`) — entered manually (can't be derived from the result model); used
   as the tiebreaker after points → wins.

### Phase 10 — Go-live / SEO / handover

🔧 Verify canonical domain (www) in Vercel matches `prodSiteUrl` + `NEXT_PUBLIC_SITE_URL`; no
   `next.config.ts` redirects.
🔧 Check SEO surfaces: `robots.ts`, `sitemap.ts`, `public/llms.txt`, `public/.well-known/agents.json`,
   OpenGraph/Twitter cards, `OrganizationJsonLd` + `SeasonEventsJsonLd` — all read from the brand config.
🔧 Final pass: `npx tsc --noEmit` + `npx eslint` clean; drive each flow; hand the client the admin login
   + a short "how to edit league_settings / add sponsors / enter fixtures" note.

> **Quick "what I need from the client" one-liner.** Brand (names, tagline, vision, founders + photos,
> contacts, socials, handbook, logo/hero/ground artwork, franchise crests) · League numbers (count, purse,
> top-ups, squad sizes, categories + all prices, age rules, caps, dates) · Money (fee + UPI id/QR) ·
> Legal copy (registration terms, DPDP note, refund policy) · People content with **written permission**
> (sponsors, client logos, legends, reels, testimonials, ground photos + facts, FAQs) · Franchise names +
> codes + owner emails + groups · Fixtures + results + NRR · Credentials (domain, Supabase, R2, SMTP,
> WhatsApp/Pabbly, YouTube live URL).

---

## 14. Delta — Features Added in the Ballpark (BPCCL) Fork

> This fork diverged substantially from the USCL reference in §§1–12 above. The sections above remain
> accurate for the *shared* engine (auction, registration core, RLS model, exports, franchise portal,
> pools); this section records what is **new or changed** in the Ballpark fork so the reference isn't
> stale. Brand strings that §§6–10 attribute to USCL now come from **`lib/league.config.ts`** (see §13).

**Brand config (new).** `lib/league.config.ts` is the single source for brand copy/assets;
`lib/site.ts` re-exports it. Categories are now **Marquee / Category A / Category B** (not Legend/A+/A/B).
Default franchise count placeholder is **8** (`Team 1…N`); registration fee **₹500**; squad **17–20**.

**New public pages.** `/ballpark` (ground story, gallery, legends, reels, clients, trust stats, FAQ),
`/shop` (merch), `/fixtures` (now a **real** schedule + per-group points table, not a `soon` stub). Home
gains a **Founders** section driven by `league.config.ts`.

**Registration — payment + private docs (new, migration `…_player_docs_and_payment`).** Players now pay
the fee by **UPI** and submit **UTR + amount + payment screenshot** (private R2) and a **masked Aadhaar**
image (private R2, object-key only, admin views via presigned URL then deletes). New `players` columns:
`aadhaar_doc_key`, `payment_screenshot_key`, `payment_utr` (unique), `payment_amount`, `payment_verified`
(+`_at`/`_by`), `consent_at`. New `league_settings`: `upi_id`, `upi_qr_url`. A **`BEFORE INSERT` guard
trigger** (`players_registration_guard`) forces review/verification fields to safe defaults for anon
inserts. Also added: `sleeve_type`, optional `professional_cricket_history` + `medical_history`.

**League-rules settings (new, `…_bpccl_league_rules`).** `matchday_size`, `young_player_cap`, `age_as_of`,
`core_category_cap`, `matchday_category_cap` (the composition caps are **stored but not yet auto-enforced**).
Plus `min_age`/`senior_age` (`…_ground_and_trust`) as the single source for age copy.

**Ground / Trust / Legends / Reels (new tables, `…_ground_and_trust` + `…_legends_and_reels`).**
`ground_media`, `clients`, `ground_facts`, `faqs`, `legends`, `reels` — all admin-driven, **public read
gated to visible rows**, and **consent/permission enforced by CHECK constraints** (a row can't be made
visible until its consent flag is confirmed). `league_settings` gains the `ground_*`, hero-video,
trust-stat, `youtube_channel_url`, `legends_also_trained`, and `removal_contact_email` fields.

**Fixtures / groups / NRR (new).** `matches` gains `pool`, `stage`, `result_margin`, `result_type`;
`franchises` gains `pool` (A=Boundary/B=Wicket) and manual `nrr`. Points derive from status + winner.

**WhatsApp notifications (new, `…_whatsapp_log`).** `whatsapp_log` (service-role-only, default-deny RLS,
Data-API grants revoked) records + de-duplicates Pabbly Connect WhatsApp sends for
registration_received/approved/rejected and auction_sold.

**Supabase hardening (new, required for fresh projects).** `…_grant_data_api_access` +
`…_grant_service_role` grant table/sequence/routine privileges (RLS stays the real gate — new Supabase
projects no longer auto-expose `public` to anon/authenticated, else PostgREST returns `42501`).
`…_restore_players_public_insert_policy` re-adds the public registration INSERT policy.

**Aadhaar flow (changed).** The USCL "verified flag only, no image" model (§6.5) is superseded: the
Ballpark fork **does** collect a masked Aadhaar image, but into the **private** R2 bucket, key-only, with
admin presigned-view + delete-after-verify (see payment migration above).

> For the authoritative current schema, read the migrations after `…_ballpark_baseline.sql` in
> `supabase/migrations/` — they are the source of truth over any narrative here.

---

*End of document. Keep this file updated as features land — treat it as the living, complete reference
alongside `CLAUDE.md`'s change log.*
