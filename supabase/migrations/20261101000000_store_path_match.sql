-- Some chains live in a section of a sister brand's site (Autodepot = ace.co.il/autodepot).
-- A store's `domains` may hold "host/path" prefixes; those win over the bare host.

-- 1. Split Autodepot out of ACE (they were merged because both vouchers link to ace.co.il).
do $$
declare v_ace uuid; v_auto uuid;
begin
  select id into v_ace from stores where 'ace.co.il' = any(domains) limit 1;
  if v_ace is null then return; end if;
  insert into stores (name_he, name_en, aliases, domains)
  values ('אוטודיפו', 'Autodepot', array['אוטודיפו', 'autodepot', 'auto depot'], array['ace.co.il/autodepot', 'autodepot.co.il'])
  returning id into v_auto;
  update benefits set store_id = v_auto where store_id = v_ace and title ~* '(אוטודיפו|autodepot|auto depot)';
  update stores set name_he = 'אייס ACE', name_en = 'ACE',
    aliases = array(select a from unnest(aliases) a where a !~* '(אוטודיפו|autodepot|auto depot)')
  where id = v_ace;
end $$;

-- 2. Matching: path prefix → exact host → brand token in the host → store name in the page text.
drop function if exists public.match_store(text, text);
create or replace function public.match_store(p_domain text, p_text text default null, p_path text default null)
returns setof public.stores
language plpgsql stable security invoker set search_path = public as $$
declare
  v_dom text := lower(regexp_replace(coalesce(p_domain, ''), '^(www|m|shop|store|he|il)\.', ''));
  v_full text := v_dom || lower(coalesce(p_path, ''));
  v_token text := regexp_replace(split_part(v_dom, '.', 1), '-', ' ', 'g');
begin
  if v_dom <> '' then
    return query select s.* from stores s
      where exists (select 1 from unnest(s.domains) x where position('/' in x) > 0 and (v_full = x or v_full like x || '/%'))
      limit 3;
    if found then return; end if;
    return query select s.* from stores s
      where exists (select 1 from unnest(s.domains) x where position('/' in x) = 0 and (v_dom = x or v_dom like '%.' || x))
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
grant execute on function public.match_store(text, text, text) to authenticated;
revoke execute on function public.match_store(text, text, text) from public, anon;
