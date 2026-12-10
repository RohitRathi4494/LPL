-- =============================================================================
-- LPL Season 1 — auction economy & category alignment.
--
-- Aligns `league_settings` (the nothing-hardcoded rule, CLAUDE.md §2) with the
-- finalised LPL auction rules so the admin Auction Setup + console reflect them:
--   * Categories renamed Marquee -> Superstar (A / B unchanged). The computed
--     strings in lib/categorization.ts match this ("Superstar").
--   * Base prices:  Superstar 20,000 / Category A 12,000 / Category B 8,000.
--   * Bid steps:    Superstar  4,000 / Category A  3,000 / Category B 2,000.
--   * Team purse (default_purse) 2,00,000, with a single 50,000 top-up
--     (topup_1 = 50,000; the second top-up is disabled -> topup_2 = 0).
--   * Registered squad: min 16, max 20.
--   * Playing 12 (matchday_size) category caps: Superstar 3 / A 3 / B 6.
--   * Up to 4 players aged 28–35 in the playing 12 (young_player_cap = 4).
--
-- Process-only rules — NOT schema-enforced, applied manually by the auctioneer
-- on the existing console (stored here only as a comment for the record):
--   * Per-player bid ceiling 75,000. Once bidding crosses 75,000 the player is
--     allotted by a toss/chit; the admin then records the winning team and the
--     final sold price manually.
--   * A team may buy at most 4 Superstar and 4 Category A players.
--
-- Runs AFTER 20261207000000_drop_ground_showcase_tables.sql. Pre-launch: the
-- auction is in `setup`, so no live bids/squads are affected.
-- =============================================================================

-- 1. Category set, prices, purse, squad sizes and caps -> LPL Season 1.
update public.league_settings
  set categories           = '["Superstar","Category A","Category B"]'::jsonb,
      base_price           = '{"Superstar":20000,"Category A":12000,"Category B":8000}'::jsonb,
      step_price           = '{"Superstar":4000,"Category A":3000,"Category B":2000}'::jsonb,
      owner_base_price     = '{"Superstar":0,"Category A":0,"Category B":0}'::jsonb,
      retention_base_price = '{"Superstar":0,"Category A":0,"Category B":0}'::jsonb,
      legend_base_price    = '{"Superstar":0,"Category A":0,"Category B":0}'::jsonb,
      default_purse        = 200000,          -- team wallet / purse
      topup_1              = 50000,            -- single 50,000 top-up if required
      topup_2              = 0,                -- second top-up disabled for LPL
      squad_min            = 16,               -- minimum registered squad
      squad_max            = 20,               -- maximum registered squad
      matchday_size        = 12,               -- playing 12
      young_player_cap     = 4,                -- up to 4 aged 28–35 in the playing 12
      core_category_cap     = '{"Superstar":1,"Category A":2,"Category B":2}'::jsonb,
      matchday_category_cap = '{"Superstar":3,"Category A":3,"Category B":6}'::jsonb
  where true;  -- singleton row; `where true` satisfies the safe-update guard

-- 2. Migrate any already-classified players off the old "Marquee" label.
update public.players
  set preferred_category = 'Superstar'
  where preferred_category = 'Marquee';

update public.players
  set assigned_category = 'Superstar'
  where assigned_category = 'Marquee';

-- 3. Re-seed each franchise wallet to the new default purse and clear top-up
--    flags (pre-launch; keeps purse_remaining in sync with purse_total).
update public.franchises f
  set purse_total     = s.default_purse,
      purse_remaining = s.default_purse,
      topup_1_used    = false,
      topup_2_used    = false
  from public.league_settings s
  where true;
