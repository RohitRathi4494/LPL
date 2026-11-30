-- =============================================================================
-- Ballpark — WhatsApp notification log (Pabbly Connect)
--
-- One row per WhatsApp send ATTEMPT (success or failure). Two jobs:
--   1. Duplicate protection — before sending registration_received /
--      registration_approved / registration_rejected the server skips the send
--      if a SUCCESSFUL row already exists for that (player_id, event). auction_sold
--      is de-duplicated per-sale by the server, not by this uniqueness.
--   2. Audit — a record of what was sent and whether Pabbly accepted it.
--
-- Written ONLY by trusted server code via the service-role client (which bypasses
-- RLS). RLS is enabled with NO policies (default-deny), and the anon/authenticated
-- Data-API grants are revoked, so the Data API can neither read nor write it.
-- =============================================================================

create table if not exists public.whatsapp_log (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.players(id) on delete cascade,
  event text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);

-- Fast dedup lookups by (player, event).
create index if not exists whatsapp_log_player_event_idx
  on public.whatsapp_log (player_id, event);

-- RLS on, default-deny: no policies means anon/authenticated get nothing; the
-- service-role client (server-only) bypasses RLS to read/write.
alter table public.whatsapp_log enable row level security;

-- The baseline grant migration sets DEFAULT PRIVILEGES that would otherwise
-- auto-grant this new table to anon/authenticated. Revoke them so the table is
-- locked down at the grant level too (belt-and-braces with default-deny RLS).
revoke all on public.whatsapp_log from anon, authenticated;
