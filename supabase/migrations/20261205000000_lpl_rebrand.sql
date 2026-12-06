-- =============================================================================
-- LPL Season 1 — league rules & franchise re-seed (LiveSport Premier League).
--
-- Rebrands the league NUMBERS to the LPL Season 1 Tournament Deck. Brand *copy*
-- and asset paths live in `lib/league.config.ts`; league *numbers* live here in
-- `league_settings` (the nothing-hardcoded rule, CLAUDE.md §2).
--
-- LPL Season 1 facts (from the tournament deck):
--   * 12 teams, split into 3 pools of 4.
--   * Each team plays 3 league matches; top 2 per pool + 2 best third-placed
--     teams go to the quarter-finals. (Pools/fixtures are managed in the admin
--     portal; only the franchise COUNT is a setting.)
--   * Age: 28+ as of 1 December 2026. Up to 3 players aged 28–34 per squad in the
--     playing XII; the rest must be 35 or older.
--   * Playing squad on match day: 12 (`matchday_size`).
--   * Registration fee: ₹500 to be listed in the auction (a further ₹2,500 is
--     paid by a player only once picked — that selection fee is a code constant,
--     AUCTION_SELECTION_FEE in lib/registration.ts, not a settings column).
--
-- Runs AFTER the Ballpark baseline + all later migrations. Mirrors the baseline's
-- guarded delete-then-reseed so the franchise count moves cleanly from 8 → 12.
-- =============================================================================

-- 1. League numbers → LPL Season 1.
update public.league_settings
  set season            = 'Season 1',
      franchise_count   = 12,              -- 12 teams (3 pools of 4)
      registration_fee  = 500,             -- ₹500 to be listed in the auction
      min_age           = 28,              -- registration floor
      senior_age        = 35,              -- eligibility age (rest of squad)
      young_player_cap  = 3,               -- up to 3 players aged 28–34 per team
      age_as_of         = '2026-12-01',    -- age assessed as of 1 Dec 2026
      matchday_size     = 12,              -- playing XII
      -- matchday-12 category guidance (not auto-enforced; admin-editable).
      matchday_category_cap = '{"Marquee":1,"Category A":6,"Category B":5}'::jsonb
  where true;  -- singleton row; `where true` satisfies the safe-update guard

-- 2. Re-seed franchises to the 12-team LPL field. Clear every franchise-/player-
--    referencing child first (same FK order as the Ballpark baseline — matches +
--    innings use ON DELETE RESTRICT, so they MUST precede franchises), reset the
--    auction_state singleton, then reseed Team 1…12. Pre-launch reset.
delete from public.balls where true;
delete from public.innings where true;
delete from public.bids where true;
delete from public.squad_members where true;
delete from public.squads where true;
delete from public.auction_log where true;
delete from public.wishlists where true;
delete from public.matches where true;
delete from public.franchises where true;

update public.auction_state
  set status = 'setup',
      current_player_id = null,
      current_category = null,
      current_bid = null,
      current_bid_franchise_id = null,
      current_result = null,
      current_result_franchise_id = null,
      current_result_amount = null,
      current_result_via_rtm = false,
      round = 1,
      updated_at = now()
  where true;

insert into public.franchises (name, short_code, purse_total, purse_remaining)
select 'Team ' || g, 'T' || g, s.default_purse, s.default_purse
from public.league_settings s
cross join generate_series(1, s.franchise_count) as g;
