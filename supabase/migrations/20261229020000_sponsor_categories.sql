-- Confirmed Season 1 sponsor categories and order. Order 3 is left free for a
-- sponsor (BP, Associate Partner) whose logo is still to come; it is added from
-- /admin/sponsors.
update public.sponsors set name = 'IOWIT' where name = 'LOWIT';

insert into public.sponsors (name, tier, logo_url, display_order)
select 'DPauls.com', 'Brand Partner', '/landing/sponsors/dpauls.webp', 10
where not exists (select 1 from public.sponsors where name = 'DPauls.com');

update public.sponsors s
  set tier = v.tier, display_order = v.display_order
from (values
  ('KEI Wires & Cables',  'Title',                 1),
  ('Digital Ishtihaar',   'Associate Partner',     2),
  ('Rejuglow by Mohrish', 'Award Partner',         4),
  ('Ayouthveda',          'Gifting Partner',       5),
  ('Heraldebike',         'Co-Associate Partner',  6),
  ('IOWIT',               'Co-Associate Partner',  7),
  ('Urban Sports',        'Apparel Partner',       8),
  ('Menaro',              'Award Partner',         9),
  ('DPauls.com',          'Brand Partner',        10)
) as v(name, tier, display_order)
where s.name = v.name;
