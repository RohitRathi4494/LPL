-- N2K Infra Pvt Ltd replaces KEI Wires & Cables as Title Sponsor. Only the
-- sponsor entry changes; the KEI franchise is untouched.
delete from public.sponsors where name = 'KEI Wires & Cables' and tier = 'Title';

insert into public.sponsors (name, tier, logo_url, display_order)
select 'N2K Infra Pvt Ltd', 'Title', '/landing/sponsors/n2k-infra.webp', 1
where not exists (select 1 from public.sponsors where name = 'N2K Infra Pvt Ltd');
