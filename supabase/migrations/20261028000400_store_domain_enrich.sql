-- Support for scripts/benefits/enrich-domains.mjs (service role only).
alter table public.stores add column domain_tried_at timestamptz;

-- Chains/brands with benefits but no website, most benefits first. Skips single-branch in-store
-- discount lists (max-mobile, calextra) and stores already tried in the last 30 days.
create or replace function public.stores_needing_domain(p_limit int default 2000)
returns table (id uuid, name_he text, name_en text, aliases text[], hint text)
language sql stable security definer set search_path = public as $$
  select s.id, s.name_he, s.name_en, s.aliases,
    (select left(string_agg(distinct b.title, ' | '), 160) from benefits b where b.store_id = s.id and b.active) as hint
  from stores s
  where cardinality(s.domains) = 0
    and (s.domain_tried_at is null or s.domain_tried_at < now() - interval '30 days')
    and exists (select 1 from benefits b where b.store_id = s.id and b.active
                and b.source_id not like 'max-mobile:%' and b.source_id not like 'calextra:%' and b.created_by is null)
  order by (select count(*) from benefits b where b.store_id = s.id and b.active) desc
  limit p_limit
$$;

create or replace function public.mark_domain_tried(p_ids uuid[]) returns void
language sql security definer set search_path = public as $$
  update stores set domain_tried_at = now() where id = any(p_ids)
$$;

revoke execute on function public.stores_needing_domain(int) from public, anon, authenticated;
revoke execute on function public.mark_domain_tried(uuid[]) from public, anon, authenticated;
