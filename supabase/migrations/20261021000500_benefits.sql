-- Membership/credit-card clubs, stores, and the discounts each club gives at each store.
-- Catalog tables are written only by the ingest pipeline (service role); users read them.

create table public.clubs (
  slug text primary key,
  name_he text not null,
  name_en text,
  type text not null default 'consumer_club'
    check (type in ('credit_card', 'consumer_club', 'workers', 'army', 'students', 'telecom', 'bank', 'insurance', 'retail', 'other')),
  color text,
  site text,
  card_tied text,                -- e.g. Hever benefits require paying with a Hever card
  sort int not null default 100,
  active boolean not null default true
);

create table public.user_clubs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  club_slug text not null references public.clubs on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, club_slug)
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name_he text not null,
  name_en text,
  domains text[] not null default '{}',   -- zara.com, zara.co.il …
  aliases text[] not null default '{}',   -- normalised names used for matching ("זארה", "zara")
  category text,
  logo_url text,
  created_at timestamptz not null default now()
);
create index stores_domains_idx on public.stores using gin (domains);
create index stores_aliases_idx on public.stores using gin (aliases);

create table public.benefits (
  id uuid primary key default gen_random_uuid(),
  club_slug text not null references public.clubs on delete cascade,
  store_id uuid references public.stores on delete cascade,
  source_id text not null,                  -- the club's own id/url for upserts
  title text not null,
  description text,
  terms text,                               -- raw fine print
  source_url text,
  -- Structured rules (extracted from the fine print):
  discount_kind text not null default 'other'
    check (discount_kind in ('percent', 'amount', 'fixed_price', 'points', 'gift', 'other')),
  value numeric,                            -- 10 (=10%) / 50 (=₪50 off) / 199 (=fixed price)
  min_purchase numeric,
  max_discount numeric,
  channel text not null default 'both' check (channel in ('online', 'store', 'both')),
  pay_with_club_card boolean not null default false,
  coupon_code text,
  no_stacking boolean not null default false,   -- "אין כפל מבצעים/הטבות"
  excludes_sale_items boolean not null default false,
  conditions text[] not null default '{}',      -- short Hebrew bullets for the UI
  valid_until date,
  confidence numeric,                           -- extraction confidence 0..1
  content_hash text,                            -- skip re-extraction when unchanged
  last_seen_at timestamptz not null default now(),
  active boolean not null default true,
  unique (club_slug, source_id)
);
create index benefits_store_idx on public.benefits (store_id) where active;

-- Optional price on saved product links (from og/product meta).
alter table public.items add column price numeric, add column currency text;
grant update (price, currency) on public.items to authenticated;

alter table public.clubs enable row level security;
alter table public.user_clubs enable row level security;
alter table public.stores enable row level security;
alter table public.benefits enable row level security;

create policy clubs_read on public.clubs for select to authenticated using (true);
create policy stores_read on public.stores for select to authenticated using (true);
create policy benefits_read on public.benefits for select to authenticated using (active);
create policy user_clubs_select on public.user_clubs for select using (user_id = auth.uid());
create policy user_clubs_insert on public.user_clubs for insert with check (user_id = auth.uid());
create policy user_clubs_delete on public.user_clubs for delete using (user_id = auth.uid());

-- Find the store for a link (by domain, falling back to a name/alias found in text).
create or replace function public.match_store(p_domain text, p_text text default null)
returns setof public.stores
language sql stable security invoker set search_path = public as $$
  with d as (
    select lower(regexp_replace(coalesce(p_domain, ''), '^(www|m|shop|store)\.', '')) as dom
  )
  select s.* from public.stores s, d
  where d.dom <> '' and exists (
    select 1 from unnest(s.domains) x where d.dom = x or d.dom like '%.' || x
  )
  union
  select s.* from public.stores s
  where p_text is not null and length(p_text) > 1 and exists (
    select 1 from unnest(s.aliases) a
    where length(a) >= 3 and position(a in lower(p_text)) > 0
  )
  limit 3
$$;
grant execute on function public.match_store(text, text) to authenticated;
revoke execute on function public.match_store(text, text) from public, anon;
