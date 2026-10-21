-- QA hardening: ownership takeover, forced membership, invite abuse, account deletion,
-- spoofed authorship, and RPCs callable without login.

-- 1. owner_id can't be changed by editors: only these columns are updatable.
revoke update on public.collections from authenticated, anon;
grant update (name, emoji, color, updated_at) on public.collections to authenticated;

-- 2. Owners may change a member's role only — never user_id/collection_id, never to owner.
revoke update on public.collection_members from authenticated, anon;
grant update (role) on public.collection_members to authenticated;
drop policy members_update on public.collection_members;
create policy members_update on public.collection_members for update
  using (public.member_role(collection_id) = 'owner' and user_id <> auth.uid())
  with check (role in ('editor', 'viewer'));

-- Owner can't delete their own owner row (would orphan the collection).
drop policy members_delete on public.collection_members;
create policy members_delete on public.collection_members for delete
  using ((user_id = auth.uid() and role <> 'owner') or (public.member_role(collection_id) = 'owner' and user_id <> auth.uid()));

-- 3. Invites only via create_invite(); removing a member kills the collection's live codes.
drop policy invites_insert on public.collection_invites;

create or replace function public.rotate_invites_on_removal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) then
    delete from public.collection_invites where collection_id = old.collection_id;
  end if;
  return old;
end $$;
create trigger members_removed after delete on public.collection_members
  for each row execute function public.rotate_invites_on_removal();

-- 4. created_by is always the caller.
create or replace function public.items_set_author() returns trigger language plpgsql as $$
begin
  new.created_by := auth.uid();
  return new;
end $$;
create trigger items_author before insert on public.items for each row
  when (auth.uid() is not null) execute function public.items_set_author();

-- 5. Deleting an account hands shared collections to the longest-standing member.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare r record; v_heir uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  for r in select id from public.collections where owner_id = auth.uid() loop
    select user_id into v_heir from public.collection_members
      where collection_id = r.id and user_id <> auth.uid()
      order by (role = 'editor') desc, joined_at limit 1;
    if v_heir is not null then
      update public.collections set owner_id = v_heir where id = r.id;
      update public.collection_members set role = 'owner' where collection_id = r.id and user_id = v_heir;
    end if;
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

-- 6. RPCs: EXECUTE is granted to PUBLIC by default — restrict to logged-in users.
revoke execute on function public.preview_invite(text) from public, anon;
revoke execute on function public.join_collection(text) from public, anon;
revoke execute on function public.create_invite(uuid, text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.preview_invite(text) to authenticated;
grant execute on function public.join_collection(text) to authenticated;
grant execute on function public.create_invite(uuid, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
