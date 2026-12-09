-- =============================================================================
-- Remove the Venue & Showcase feature (ground showcase + legends + reels).
--
-- The public /venue page and the /admin/ground ("Venue & Showcase") manager were
-- removed from the app, so these tables are no longer read or written anywhere.
-- `faqs` is intentionally KEPT (still wanted). CASCADE drops each table's RLS
-- policies, indexes and grants with it.
--
-- NOTE: the ground/showcase COLUMNS on league_settings (ground_name,
-- hero_video_r2_key, stat_clients, legends_also_trained, removal_contact_email,
-- youtube_channel_url, …) are left in place — harmless, unused, and dropping
-- columns is more invasive than this feature removal warrants.
-- =============================================================================

drop table if exists public.reels cascade;
drop table if exists public.legends cascade;
drop table if exists public.ground_media cascade;
drop table if exists public.ground_facts cascade;
drop table if exists public.clients cascade;
