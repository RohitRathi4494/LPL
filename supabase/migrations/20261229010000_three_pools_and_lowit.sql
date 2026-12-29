-- LPL plays 3 pools of 4: allow pool 'C' alongside the inherited 'A' / 'B'.
alter table public.franchises drop constraint if exists franchises_pool_check;
alter table public.franchises
  add constraint franchises_pool_check check (pool in ('A', 'B', 'C'));
alter table public.matches drop constraint if exists matches_pool_check;
alter table public.matches
  add constraint matches_pool_check check (pool in ('A', 'B', 'C'));

-- Correct a sponsor name.
update public.sponsors set name = 'LOWIT' where name = 'IOWIT';
