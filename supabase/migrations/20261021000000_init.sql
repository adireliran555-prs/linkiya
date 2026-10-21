-- Linkiya core schema: profiles, collections (shared groups), members, invites, items.

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- collections ----------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  emoji text not null default '📁',
  color text not null default '#7C5CFC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collection_members (
  collection_id uuid not null references public.collections on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'editor' check (role in ('owner', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (collection_id, user_id)
);
create index on public.collection_members (user_id);

create table public.collection_invites (
  code text primary key,
  collection_id uuid not null references public.collections on delete cascade,
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index on public.collection_invites (collection_id);

-- ---------- items ----------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections on delete cascade,
  created_by uuid default auth.uid() references auth.users on delete set null,
  kind text not null default 'link' check (kind in ('link', 'coupon', 'note')),
  url text,
  title text,
  description text,
  image_url text,
  site_name text,
  domain text,
  note text,
  coupon_code text,
  coupon_store text,
  expires_on date,
  pinned boolean not null default false,
  source text not null default 'app' check (source in ('app', 'share', 'whatsapp')),
  meta_status text not null default 'pending' check (meta_status in ('pending', 'done', 'failed')),
  shared_at timestamptz,            -- original date (e.g. from WhatsApp export)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.items (collection_id, created_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();
create trigger collections_touch before update on public.collections for each row execute function public.touch_updated_at();

-- owner becomes a member automatically
create or replace function public.add_owner_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.collection_members (collection_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end $$;
create trigger collections_owner_member after insert on public.collections
  for each row execute function public.add_owner_member();

-- ---------- helpers (security definer avoids RLS recursion) ----------
create or replace function public.member_role(cid uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.collection_members where collection_id = cid and user_id = auth.uid()
$$;

create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.member_role(cid) is not null
$$;

create or replace function public.can_edit(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.member_role(cid) in ('owner', 'editor'), false)
$$;

create or replace function public.shares_collection_with(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.collection_members a
    join public.collection_members b on a.collection_id = b.collection_id
    where a.user_id = auth.uid() and b.user_id = uid
  )
$$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.collection_members enable row level security;
alter table public.collection_invites enable row level security;
alter table public.items enable row level security;

create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.shares_collection_with(id));
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy collections_select on public.collections for select using (public.is_member(id));
create policy collections_insert on public.collections for insert with check (owner_id = auth.uid());
create policy collections_update on public.collections for update using (public.can_edit(id));
create policy collections_delete on public.collections for delete using (owner_id = auth.uid());

create policy members_select on public.collection_members for select using (public.is_member(collection_id));
-- leave a collection yourself, or owner removes someone
create policy members_delete on public.collection_members for delete
  using ((user_id = auth.uid() and role <> 'owner') or public.member_role(collection_id) = 'owner');
create policy members_update on public.collection_members for update
  using (public.member_role(collection_id) = 'owner') with check (role <> 'owner');

create policy invites_select on public.collection_invites for select using (public.can_edit(collection_id));
create policy invites_insert on public.collection_invites for insert
  with check (public.can_edit(collection_id) and created_by = auth.uid());
create policy invites_delete on public.collection_invites for delete using (public.can_edit(collection_id));

create policy items_select on public.items for select using (public.is_member(collection_id));
create policy items_insert on public.items for insert with check (public.can_edit(collection_id));
create policy items_update on public.items for update using (public.can_edit(collection_id)) with check (public.can_edit(collection_id));
create policy items_delete on public.items for delete using (public.can_edit(collection_id));

-- ---------- invite RPCs ----------
create or replace function public.create_invite(cid uuid, p_role text default 'editor') returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not public.can_edit(cid) then raise exception 'not allowed'; end if;
  -- reuse a live invite for the same role
  select code into v_code from public.collection_invites
    where collection_id = cid and role = p_role and expires_at > now() + interval '7 days' limit 1;
  if v_code is not null then return v_code; end if;
  loop
    -- 6 chars, no ambiguous letters
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
               from generate_series(1, 6));
    begin
      insert into public.collection_invites (code, collection_id, role, created_by) values (v_code, cid, p_role, auth.uid());
      return v_code;
    exception when unique_violation then -- retry
    end;
  end loop;
end $$;

create or replace function public.preview_invite(p_code text) returns table (collection_id uuid, name text, emoji text, color text, item_count bigint, member_count bigint, invited_by text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.emoji, c.color,
    (select count(*) from public.items i where i.collection_id = c.id),
    (select count(*) from public.collection_members m where m.collection_id = c.id),
    (select p.display_name from public.profiles p where p.id = inv.created_by)
  from public.collection_invites inv join public.collections c on c.id = inv.collection_id
  where inv.code = upper(trim(p_code)) and inv.expires_at > now()
$$;

create or replace function public.join_collection(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv public.collection_invites;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into v_inv from public.collection_invites where code = upper(trim(p_code)) and expires_at > now();
  if v_inv is null then raise exception 'invalid_code'; end if;
  insert into public.collection_members (collection_id, user_id, role)
    values (v_inv.collection_id, auth.uid(), v_inv.role)
    on conflict (collection_id, user_id) do nothing;
  return v_inv.collection_id;
end $$;

revoke execute on function public.preview_invite(text) from anon;
revoke execute on function public.join_collection(text) from anon;
revoke execute on function public.create_invite(uuid, text) from anon;

-- ---------- storage for thumbnails (Instagram/Facebook CDN links expire) ----------
insert into storage.buckets (id, name, public) values ('thumbs', 'thumbs', true) on conflict do nothing;

-- ---------- realtime ----------
alter publication supabase_realtime add table public.items, public.collections, public.collection_members;
