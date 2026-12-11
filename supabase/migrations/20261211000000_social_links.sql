-- Public social links for the landing-page footer.
-- YouTube already exists as league_settings.youtube_channel_url; add Instagram.
-- Both are admin-editable at /admin/settings and read publicly via /api/social.
alter table public.league_settings
  add column if not exists instagram_url text;
