-- Store matching for a link, strongest signal first:
--   1. exact website (or a subdomain of it)
--   2. brand in the domain — "castro" from castro.co.il / shop.castro.com — equals a store alias
--   3. a known store name (4+ letters, whole word) appears in the page's site name / title
create or replace function public.match_store(p_domain text, p_text text default null)
returns setof public.stores
language plpgsql stable security invoker set search_path = public as $$
declare
  v_dom text := lower(regexp_replace(coalesce(p_domain, ''), '^(www|m|shop|store|he|il)\.', ''));
  v_token text := regexp_replace(split_part(v_dom, '.', 1), '-', ' ', 'g');
begin
  if v_dom <> '' then
    return query select s.* from stores s
      where exists (select 1 from unnest(s.domains) x where v_dom = x or v_dom like '%.' || x)
      limit 3;
    if found then return; end if;
  end if;
  if length(v_token) >= 3 then
    return query select s.* from stores s
      where v_token = any(s.aliases) or lower(s.name_en) = v_token or replace(v_token, ' ', '') = any(s.aliases)
      order by cardinality(s.domains) desc
      limit 3;
    if found then return; end if;
  end if;
  if p_text is not null and length(p_text) > 3 then
    return query select s.* from stores s
      where exists (select 1 from unnest(s.aliases) a where length(a) >= 4 and (' ' || lower(p_text) || ' ') like '% ' || a || ' %')
      order by (select count(*) from benefits b where b.store_id = s.id and b.active) desc
      limit 3;
  end if;
end $$;
grant execute on function public.match_store(text, text) to authenticated;
revoke execute on function public.match_store(text, text) from public, anon;
