-- Public bucket for over-the-air app updates (written by CI with the service role).
insert into storage.buckets (id, name, public) values ('updates', 'updates', true) on conflict do nothing;
