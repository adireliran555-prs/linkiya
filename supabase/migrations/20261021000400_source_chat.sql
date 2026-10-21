-- Remember which WhatsApp group a collection was imported from, so re-exporting the
-- same group later adds only the new links.
alter table public.collections add column source_chat text;
grant update (source_chat) on public.collections to authenticated;
create index on public.collections (owner_id, source_chat);
