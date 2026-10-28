-- add_user_benefit: also remember the shop's website, so links from it match the store next time.
drop function if exists public.add_user_benefit(text, text, uuid, text, numeric, numeric, text, boolean, boolean, text);

create or replace function public.add_user_benefit(
  p_club text, p_store_name text, p_store_id uuid default null,
  p_kind text default 'percent', p_value numeric default null, p_min numeric default null,
  p_channel text default 'both', p_pay_with boolean default false, p_no_stacking boolean default false,
  p_note text default null, p_domain text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_store uuid := p_store_id;
  v_alias text;
  v_dom text := nullif(lower(regexp_replace(coalesce(p_domain, ''), '^(https?://)?(www\.|m\.)?([^/]+).*$', '\3')), '');
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from clubs where slug = p_club) then raise exception 'bad club'; end if;
  if p_kind not in ('percent', 'amount', 'other') or p_channel not in ('online', 'store', 'both') then raise exception 'bad args'; end if;
  if v_dom is not null and v_dom !~ '^[a-z0-9.-]+\.[a-z]{2,}$' then v_dom := null; end if;
  if v_store is null and v_dom is not null then
    select id into v_store from stores where v_dom = any(domains) limit 1;
  end if;
  if v_store is null then
    v_alias := lower(trim(p_store_name));
    if length(v_alias) < 2 then raise exception 'store required'; end if;
    select id into v_store from stores where v_alias = any(aliases) or lower(name_he) = v_alias or lower(name_en) = v_alias limit 1;
    if v_store is null then
      insert into stores (name_he, aliases, domains) values (trim(p_store_name), array[v_alias], case when v_dom is null then '{}' else array[v_dom] end)
      returning id into v_store;
    end if;
  end if;
  if v_dom is not null then
    update stores set domains = array_append(domains, v_dom) where id = v_store and not (v_dom = any(domains));
  end if;
  insert into benefits (club_slug, store_id, source_id, title, description, discount_kind, value, min_purchase,
                        channel, pay_with_club_card, no_stacking, created_by, confidence)
  values (p_club, v_store, 'user:' || gen_random_uuid(),
          case p_kind when 'percent' then coalesce(p_value, 0) || '% הנחה' when 'amount' then coalesce(p_value, 0) || ' ₪ הנחה' else 'הטבה' end,
          left(p_note, 500), p_kind, p_value, p_min, p_channel, p_pay_with, p_no_stacking, auth.uid(), 1)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.add_user_benefit(text, text, uuid, text, numeric, numeric, text, boolean, boolean, text, text) from public, anon;
grant execute on function public.add_user_benefit(text, text, uuid, text, numeric, numeric, text, boolean, boolean, text, text) to authenticated;
