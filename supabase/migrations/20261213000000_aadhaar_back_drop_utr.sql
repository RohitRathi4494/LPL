-- =============================================================================
-- LPL — Aadhaar front + back photos; UTR no longer collected
--
-- * Registration now takes a photo of the Aadhaar FRONT (required, stored in the
--   existing `aadhaar_doc_key`) and optionally the BACK (new
--   `aadhaar_back_doc_key`). Both are private R2 object keys, deleted when the
--   admin marks the player's Aadhaar verified.
-- * The UPI transaction id (UTR) is no longer asked for — the payment screenshot
--   is the proof. `payment_utr` stays (nullable) for older registrations.
--
-- Not added to `players_public`, so the new key is never anon-readable.
-- =============================================================================

alter table public.players
  add column if not exists aadhaar_back_doc_key text;
