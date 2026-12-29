-- =============================================================================
-- LPL Season 1 — real team names/logos + sponsors, both admin-editable.
--
-- Until now these existed only as static markup in public/landing/index.html
-- while the DB still held "Team 1…12" and no sponsors. From here on the DB is
-- the source of truth: /admin/franchises and /admin/sponsors.
--
-- Safe to re-run: teams are only touched while they still carry their
-- placeholder name, sponsors are only seeded into an empty table. Franchise rows
-- are UPDATED in place, so ids, purses and owner logins are untouched.
-- =============================================================================

-- 1. Sponsor labels become free text (Award Partner, Digital Partner, …).
alter table public.sponsors drop constraint if exists sponsors_tier_check;
alter table public.sponsors
  add constraint sponsors_tier_check check (char_length(tier) between 1 and 40);

-- 2. Team 1…12 → the real franchises.
update public.franchises f
  set name = v.name, short_code = v.short_code, logo_url = v.logo_url
from (values
  ('Team 1',  'Entertainers 11',                'E11', '/landing/logos/entertainers-11.webp'),
  ('Team 2',  'Friends XI',                     'FXI', '/landing/logos/friends-xi.webp'),
  ('Team 3',  'Hindustan Tiles',                'HTL', '/landing/logos/hindustan-tiles.webp'),
  ('Team 4',  'Lawyers United',                 'LU',  '/landing/logos/lawyers-united.webp'),
  ('Team 5',  'Prags Advisors',                 'PA',  '/landing/logos/prags-advisors.webp'),
  ('Team 6',  'The Vault XI',                   'VXI', '/landing/logos/the-vault-xi.webp'),
  ('Team 7',  'Haryana Titans x Urban Sports',  'HT',  '/landing/logos/haryana-titans-urban-sports.webp'),
  ('Team 8',  'Stallions MCG',                  'MCG', '/landing/logos/stallions-mcg.webp'),
  ('Team 9',  'Encalm Capitals',                'EC',  '/landing/logos/encalm-capitals.webp'),
  ('Team 10', 'India Power',                    'IP',  '/landing/logos/india-power.webp'),
  ('Team 11', 'Rewari Strike Force',            'RSF', '/landing/logos/rewari-strike-force.webp'),
  ('Team 12', 'KEI Wires & Cables',             'KEI', '/landing/logos/kei-wires-cables.webp')
) as v(placeholder, name, short_code, logo_url)
where f.name = v.placeholder;

-- 3. Sponsors.
insert into public.sponsors (name, tier, logo_url, display_order)
select v.name, v.tier, v.logo_url, v.display_order
from (values
  ('KEI Wires & Cables',   'Title',             '/landing/sponsors/title-sponsor.webp',    1),
  ('Rejuglow by Mohrish',  'Award Partner',     '/landing/sponsors/award-partner.webp',    2),
  ('Ayouthveda',           'Prize Partner',     '/landing/sponsors/prize-partner.webp',    3),
  ('Menaro',               'Skincare Partner',  '/landing/sponsors/skincare-partner.webp', 4),
  ('Urban Sports',         'Apparel Partner',   '/landing/sponsors/apparel-partner.webp',  5),
  ('Heraldebike',          'Associate Partner', '/landing/sponsors/heraldebike.webp',      6),
  ('Digital Ishtihaar',    'Digital Partner',   '/landing/sponsors/digital-partner.webp',  7),
  ('IOWIT',                'Associate Partner', '/landing/sponsors/iowit.webp',            8)
) as v(name, tier, logo_url, display_order)
where not exists (select 1 from public.sponsors);
