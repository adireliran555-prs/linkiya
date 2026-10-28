-- Merge stores that share a website (the ingest created one per source/branch name), and drop
-- stores with no benefits at all (leftovers from earlier ingest runs that shadowed real matches).
set local statement_timeout = '15min';

-- 1. Stores no benefit points at.
delete from public.stores s where not exists (select 1 from public.benefits b where b.store_id = s.id);

-- 2. Union-find-lite over shared domains: each store points at the oldest store it shares a domain
--    with; a few passes settle chains (A~B via one domain, B~C via another).
create temp table store_root as
  select id, id as root from public.stores;

do $$
declare n int;
begin
  for i in 1..6 loop
    with by_dom as (
      select u.dom, min(r.root::text)::uuid as root
      from public.stores s cross join lateral unnest(s.domains) as u(dom)
      join store_root r on r.id = s.id
      group by u.dom
    ), best as (
      select s.id, min(b.root::text)::uuid as root
      from public.stores s cross join lateral unnest(s.domains) as u(dom)
      join by_dom b on b.dom = u.dom
      group by s.id
    )
    update store_root r set root = best.root from best
    where r.id = best.id and best.root::text < r.root::text;
    get diagnostics n = row_count;
    exit when n = 0;
  end loop;
end $$;

-- 3. Fold aliases/domains into the root, repoint benefits, delete the rest.
update public.stores k set
  aliases = m.aliases,
  domains = m.domains
from (
  select r.root,
    array(select distinct a from public.stores s2 join store_root r2 on r2.id = s2.id, unnest(s2.aliases) a where r2.root = r.root) as aliases,
    array(select distinct x from public.stores s2 join store_root r2 on r2.id = s2.id, unnest(s2.domains) x where r2.root = r.root) as domains
  from store_root r where r.id <> r.root group by r.root
) m
where k.id = m.root;

update public.benefits b set store_id = r.root from store_root r where b.store_id = r.id and r.id <> r.root;
delete from public.stores s using store_root r where s.id = r.id and r.id <> r.root;
