-- ===========================================================================
-- Site popup — an admin-managed promotional modal shown on the public landing
-- page (e.g. "Register for the auction"). Multiple popups can be drafted; the
-- public site shows the single ENABLED one that is currently within its
-- optional start/end window (newest wins). Admins manage them at /admin/popup.
-- ===========================================================================

create table if not exists public.site_popups (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  badge       text,                                   -- small pill above the title
  body        text,                                   -- one or two sentences
  stats       jsonb not null default '[]'::jsonb,     -- [{ "value": "₹500", "label": "Registration fee" }]
  cta_label   text not null default 'Register now',
  cta_href    text not null default '/register',
  footnote    text,                                   -- fine print under the button
  enabled     boolean not null default false,
  starts_at   timestamptz,                            -- null = no lower bound
  ends_at     timestamptz,                            -- null = no upper bound
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Keep updated_at fresh on every write.
create or replace function public.site_popups_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists site_popups_touch on public.site_popups;
create trigger site_popups_touch
  before update on public.site_popups
  for each row execute function public.site_popups_touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS — the public (anon) may read only a popup that is enabled AND inside its
-- window; admins read everything and write. Mirrors the faqs/ground_media
-- public-read + admin-write pattern.
-- ---------------------------------------------------------------------------
alter table public.site_popups enable row level security;

create policy "site_popups public read"
  on public.site_popups for select
  to anon, authenticated
  using (
    (
      enabled = true
      and (starts_at is null or starts_at <= now())
      and (ends_at   is null or ends_at   >= now())
    )
    or public.current_app_role() = 'admin'
  );

create policy "site_popups admin write"
  on public.site_popups for all
  to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- Data API (PostgREST) grants. Default privileges already cover new tables, but
-- grant explicitly to be safe — RLS above stays the real gate.
grant select, insert, update, delete on public.site_popups to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seed one LPL popup (enabled) so the site has a live popup immediately. Admins
-- can edit/disable it. Seeds only when the table is empty.
-- ---------------------------------------------------------------------------
insert into public.site_popups (title, badge, body, stats, cta_label, cta_href, footnote, enabled)
select
  'Register for the player auction',
  'Season 1 · Registration live',
  'LiveSport Premier League — a franchise corporate cricket league. Players aged {{min_age}}+ register for the live player auction. 12 teams, 3 pools, playing-12 format.',
  '[{"value":"{{registration_fee}}","label":"To register"},{"value":"{{selection_fee}}","label":"Only if selected"},{"value":"{{min_age_plus}}","label":"Eligibility age"}]'::jsonb,
  'Register now',
  '/register',
  'Open to working professionals aged {{min_age}}+ (as on {{age_as_of}}). A CricHeroes profile link is required at registration.',
  true
where not exists (select 1 from public.site_popups);
