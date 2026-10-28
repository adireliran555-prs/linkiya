-- Subfolders: a collection can live inside another. Access is inherited — members of a folder
-- see (and can edit, per role) everything inside it, at any depth.

alter table public.collections add column parent_id uuid references public.collections on delete cascade;
create index on public.collections (parent_id);
grant update (parent_id) on public.collections to authenticated;

-- Role of the caller on a collection: its own membership, else the nearest ancestor's.
create or replace function public.member_role(cid uuid) returns text
language sql stable security definer set search_path = public as $$
  with recursive chain(id, parent_id, depth) as (
    select id, parent_id, 0 from public.collections where id = cid
    union all
    select c.id, c.parent_id, chain.depth + 1
    from public.collections c join chain on c.id = chain.parent_id
    where chain.depth < 10
  )
  select m.role from chain
  join public.collection_members m on m.collection_id = chain.id and m.user_id = auth.uid()
  order by chain.depth
  limit 1
$$;

-- New folders may only be created inside a folder the caller can edit.
drop policy collections_insert on public.collections;
create policy collections_insert on public.collections for insert
  with check (owner_id = auth.uid() and (parent_id is null or public.can_edit(parent_id)));

-- The owner of any ancestor may delete a subfolder.
drop policy collections_delete on public.collections;
create policy collections_delete on public.collections for delete
  using (owner_id = auth.uid() or public.member_role(id) = 'owner');

-- Moving a folder: target must be editable and not the folder itself or one of its descendants.
create or replace function public.check_collection_parent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id then raise exception 'folder cannot contain itself'; end if;
  if tg_op = 'UPDATE' and new.parent_id is distinct from old.parent_id then
    if not public.can_edit(new.parent_id) then raise exception 'not allowed'; end if;
    if exists (
      with recursive up(id, parent_id, depth) as (
        select id, parent_id, 0 from public.collections where id = new.parent_id
        union all
        select c.id, c.parent_id, up.depth + 1 from public.collections c join up on c.id = up.parent_id where up.depth < 10
      ) select 1 from up where id = new.id
    ) then raise exception 'folder cannot move into its own subfolder'; end if;
  end if;
  return new;
end $$;
create trigger collections_parent_check before insert or update of parent_id on public.collections
  for each row execute function public.check_collection_parent();
