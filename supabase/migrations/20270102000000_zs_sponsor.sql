-- ZS joins as an Award Partner, at the end of the sponsor list.
insert into public.sponsors (name, tier, logo_url, display_order)
select 'ZS', 'Award Partner', '/landing/sponsors/zs.webp',
       (select coalesce(max(display_order), 0) + 1 from public.sponsors)
where not exists (select 1 from public.sponsors where name = 'ZS');
