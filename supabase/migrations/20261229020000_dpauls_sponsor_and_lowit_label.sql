-- DPauls.com joins as Powered By Partner, listed right after the title sponsor;
-- LOWIT becomes Co-Associate Partner. Both stay editable at /admin/sponsors.
update public.sponsors set display_order = display_order + 1
where display_order >= 2
  and not exists (select 1 from public.sponsors where name = 'DPauls.com');

insert into public.sponsors (name, tier, logo_url, display_order)
select 'DPauls.com', 'Powered By Partner', '/landing/sponsors/dpauls.webp', 2
where not exists (select 1 from public.sponsors where name = 'DPauls.com');

update public.sponsors set tier = 'Co-Associate Partner' where name = 'LOWIT';
