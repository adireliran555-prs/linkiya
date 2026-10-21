-- Never match stores by generic link hosts; text matching needs a 4+ char alias.
update public.stores set domains = array(
  select d from unnest(domains) d
  where d !~ '(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|tiktok\.com|youtube\.com|youtu\.be|linktr\.ee|bit\.ly|tinyurl\.com|wa\.me|whatsapp\.com|google\.com|goo\.gl|g\.page|waze\.com|t\.co|twitter\.com|x\.com|linkedin\.com|wix\.com|wixsite\.com|forms\.gle|apple\.com|onelink\.me|app\.link|rebrand\.ly|lnk\.to|ow\.ly|buff\.ly|cutt\.ly|max\.co\.il|cal-online\.co\.il|isracard\.co\.il|americanexpress\.co\.il|htzone\.co\.il|calextra\.co\.il|buyme\.co\.il|easy\.co\.il|10bis\.co\.il|wolt\.com)$'
);

create or replace function public.match_store(p_domain text, p_text text default null)
returns setof public.stores
language sql stable security invoker set search_path = public as $$
  with d as (
    select lower(regexp_replace(coalesce(p_domain, ''), '^(www|m|shop|store|he|il)\.', '')) as dom
  ),
  by_domain as (
    select s.* from public.stores s, d
    where d.dom <> '' and exists (select 1 from unnest(s.domains) x where d.dom = x or d.dom like '%.' || x)
  )
  select * from by_domain
  union all
  select s.* from public.stores s
  where not exists (select 1 from by_domain)
    and p_text is not null and exists (
      select 1 from unnest(s.aliases) a
      where length(a) >= 4 and (' ' || lower(p_text) || ' ') like '% ' || a || ' %'
    )
  limit 3
$$;
