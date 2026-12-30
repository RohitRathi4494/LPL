-- KEI Wires & Cables returns as Co-Powered By Partner, right after the title
-- sponsor. Everyone below moves down one, so the slot kept free for BP is now 4.
update public.sponsors set display_order = display_order + 1
where display_order >= 2
  and not exists (select 1 from public.sponsors where name = 'KEI Wires & Cables');

insert into public.sponsors (name, tier, logo_url, display_order)
select 'KEI Wires & Cables', 'Co-Powered By Partner', '/landing/sponsors/title-sponsor.webp', 2
where not exists (select 1 from public.sponsors where name = 'KEI Wires & Cables');
