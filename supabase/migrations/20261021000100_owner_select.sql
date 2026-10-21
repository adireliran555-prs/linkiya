-- RETURNING after insert runs before the owner-member trigger row is visible to is_member()
drop policy collections_select on public.collections;
create policy collections_select on public.collections for select using (owner_id = auth.uid() or public.is_member(id));
