import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { cleanUrl, domainOf } from './links';
import { supabase, type Club, type Collection, type Item, type Member, type Profile } from './supabase';
import { enrichItem, type LinkMeta } from './unfurl';

type Data = { collections: Collection[]; members: Member[]; profiles: Profile[]; items: Item[] };
const EMPTY: Data = { collections: [], members: [], profiles: [], items: [] };
const cacheKey = (uid: string) => `linkiya.cache.v1.${uid}`;

export type NewItem = Partial<Omit<Item, 'id' | 'created_at' | 'updated_at'>> & { collection_id: string };

type Store = Data & {
  session: Session | null;
  ready: boolean; // auth state known
  loaded: boolean; // first data load done (cache or network)
  me: Profile | null;
  refresh: () => Promise<void>;
  collectionById: (id: string) => Collection | undefined;
  itemsOf: (collectionId: string) => Item[];
  /** Items of a folder and all its subfolders. */
  itemsDeep: (collectionId: string) => Item[];
  /** Direct subfolders (that the user can see). */
  childrenOf: (collectionId: string) => Collection[];
  /** Folders shown on the home screen: no parent, or a parent the user can't see. */
  topLevel: Collection[];
  /** Ids of a folder and all its descendants. */
  descendantIds: (collectionId: string) => Set<string>;
  /** Root → … → folder. */
  pathOf: (collectionId: string) => Collection[];
  openCounts: Record<string, number>;
  markOpened: (collectionId: string) => void;
  membersOf: (collectionId: string) => (Member & { profile?: Profile })[];
  myRole: (collectionId: string) => Member['role'] | null;
  profileName: (uid: string | null) => string;
  lastUsedCollection: string | null;
  createCollection: (c: { name: string; emoji: string; color: string; source_chat?: string | null; parent_id?: string | null }) => Promise<Collection>;
  updateCollection: (id: string, patch: Partial<Pick<Collection, 'name' | 'emoji' | 'color' | 'source_chat' | 'parent_id'>>) => Promise<void>;
  /** Collection previously imported from this WhatsApp group (by chat name). */
  collectionForChat: (chatName: string) => Collection | undefined;
  deleteCollection: (id: string) => Promise<void>;
  leaveCollection: (id: string) => Promise<void>;
  removeMember: (collectionId: string, userId: string) => Promise<void>;
  addItem: (i: NewItem, preview?: LinkMeta | null) => Promise<Item>;
  addItems: (rows: NewItem[], onProgress?: (done: number) => void) => Promise<Item[]>;
  updateItem: (id: string, patch: Partial<Item>) => Promise<void>;
  deleteItem: (id: string) => Promise<Item | undefined>;
  restoreItem: (item: Item) => Promise<void>;
  refreshPreview: (id: string) => Promise<void>;
  findDuplicate: (collectionId: string, url: string) => Item | undefined;
  createInvite: (collectionId: string, role?: 'editor' | 'viewer') => Promise<string>;
  previewInvite: (code: string) => Promise<{ collection_id: string; name: string; emoji: string; color: string; item_count: number; member_count: number; invited_by: string } | null>;
  joinCollection: (code: string) => Promise<string>;
  updateProfile: (displayName: string) => Promise<void>;
  clubs: Club[];
  myClubs: Set<string>;
  setClub: (slug: string, on: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside provider');
  return v;
}

const sortItems = (a: Item, b: Item) => (b.shared_at ?? b.created_at).localeCompare(a.shared_at ?? a.created_at);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<Data>(EMPTY);
  const [lastUsedCollection, setLastUsed] = useState<string | null>(null);
  const [openCounts, setOpenCounts] = useState<Record<string, number>>({});
  const [clubs, setClubs] = useState<Club[]>([]);
  const [myClubs, setMyClubs] = useState<Set<string>>(new Set());
  const uid = session?.user.id ?? null;
  const enriching = useRef(new Set<string>());

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    AsyncStorage.getItem('linkiya.lastCollection').then(setLastUsed).catch(() => {});
    AsyncStorage.getItem('linkiya.openCounts').then((v) => v && setOpenCounts(JSON.parse(v))).catch(() => {});
    return () => sub.subscription.unsubscribe();
  }, []);

  const fetchAll = useCallback(async () => {
    if (!uid) return;
    const [cols, mems, profs] = await Promise.all([
      supabase.from('collections').select('*').order('updated_at', { ascending: false }),
      supabase.from('collection_members').select('*'),
      supabase.from('profiles').select('id,email,display_name'),
    ]);
    // Page through items (PostgREST caps rows per request).
    const items: Item[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: page, error } = await supabase.from('items').select('*').order('created_at', { ascending: false }).order('id').range(from, from + 999);
      // A failed page must not be mistaken for "no more items" — that would wipe the cache.
      if (error || !page) throw error ?? new Error('items fetch failed');
      items.push(...(page as Item[]));
      if (page.length < 1000) break;
    }
    if (cols.error) throw cols.error;
    if (mems.error) throw mems.error;
    const next: Data = {
      collections: (cols.data ?? []) as Collection[],
      members: (mems.data ?? []) as Member[],
      profiles: (profs.data ?? []) as Profile[],
      items: items.sort(sortItems),
    };
    setData(next);
    setLoaded(true);
    AsyncStorage.setItem(cacheKey(uid), JSON.stringify(next)).catch(() => {});
  }, [uid]);

  // Load cache instantly, then network.
  useEffect(() => {
    if (!uid) {
      setData(EMPTY);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    AsyncStorage.getItem(cacheKey(uid))
      .then((raw) => {
        if (raw && !cancelled) {
          setData(JSON.parse(raw));
          setLoaded(true);
        }
      })
      .catch(() => {})
      .finally(() => fetchAll().catch(() => setLoaded(true)));
    return () => {
      cancelled = true;
    };
  }, [uid, fetchAll]);

  // Club catalog + the user's own cards/memberships.
  useEffect(() => {
    if (!uid) {
      setMyClubs(new Set());
      return;
    }
    supabase.from('clubs').select('*').eq('active', true).order('sort').then(({ data }) => data && setClubs(data as Club[]));
    supabase.from('user_clubs').select('club_slug').then(({ data }) => data && setMyClubs(new Set(data.map((r) => r.club_slug as string))));
  }, [uid]);

  // Persist cache on changes (debounced).
  useEffect(() => {
    if (!uid || !loaded) return;
    const h = setTimeout(() => AsyncStorage.setItem(cacheKey(uid), JSON.stringify(data)).catch(() => {}), 800);
    return () => clearTimeout(h);
  }, [data, uid, loaded]);

  // Realtime doesn't replay changes missed while backgrounded — refetch on foreground.
  useEffect(() => {
    if (!uid) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') fetchAll().catch(() => {});
    });
    return () => sub.remove();
  }, [uid, fetchAll]);

  // Realtime: items incrementally, structure changes → refetch.
  useEffect(() => {
    if (!uid) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refetchSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => fetchAll().catch(() => {}), 400);
    };
    const ch = supabase
      .channel(`sync-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as Item).id;
          setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
        } else {
          const row = p.new as Item;
          setData((d) => {
            if (!d.collections.some((c) => c.id === row.collection_id)) return d;
            const rest = d.items.filter((i) => i.id !== row.id);
            return { ...d, items: [row, ...rest].sort(sortItems) };
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collections' }, refetchSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collection_members' }, refetchSoon)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [uid, fetchAll]);

  const upsertLocal = useCallback((row: Item) => {
    setData((d) => ({ ...d, items: [row, ...d.items.filter((i) => i.id !== row.id)].sort(sortItems) }));
  }, []);

  const runEnrich = useCallback(
    async (item: Item, known?: LinkMeta | null) => {
      if (!item.url || enriching.current.has(item.id)) return;
      enriching.current.add(item.id);
      try {
        await enrichItem(item.id, item.url, known);
        const { data: row } = await supabase.from('items').select('*').eq('id', item.id).single();
        if (row) upsertLocal(row as Item);
      } catch {
        // keep domain-only card
      } finally {
        enriching.current.delete(item.id);
      }
    },
    [upsertLocal],
  );

  // Retry previews that never finished (e.g. app closed mid-import).
  useEffect(() => {
    if (!loaded) return;
    const pending = data.items.filter((i) => i.meta_status === 'pending' && i.url && !enriching.current.has(i.id)).slice(0, 40);
    if (!pending.length) return;
    let i = 0;
    const worker = async () => {
      while (i < pending.length) await runEnrich(pending[i++]);
    };
    const h = setTimeout(() => Promise.all([worker(), worker(), worker()]), 1500);
    return () => clearTimeout(h);
    // only on first load / reconnect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const rememberCollection = useCallback((id: string) => {
    setLastUsed(id);
    AsyncStorage.setItem('linkiya.lastCollection', id).catch(() => {});
  }, []);

  const store = useMemo<Store>(() => {
    const byId = new Map(data.collections.map((c) => [c.id, c]));
    // Folder → parent → … (stops at a parent the user can't see; depth-capped against bad data).
    const chain = (cid: string) => {
      const out: Collection[] = [];
      let c = byId.get(cid);
      while (c && out.length < 10) {
        out.push(c);
        c = c.parent_id ? byId.get(c.parent_id) : undefined;
      }
      return out;
    };
    const descendantIds = (cid: string) => {
      const ids = new Set([cid]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const c of data.collections) {
          if (c.parent_id && ids.has(c.parent_id) && !ids.has(c.id)) {
            ids.add(c.id);
            grew = true;
          }
        }
      }
      return ids;
    };
    const me = data.profiles.find((p) => p.id === uid) ?? (uid ? { id: uid, email: session?.user.email ?? null, display_name: (session?.user.user_metadata?.display_name as string) ?? '' } : null);
    const touchCollection = (id: string) =>
      setData((d) => ({
        ...d,
        collections: d.collections.map((c) => (c.id === id ? { ...c, updated_at: new Date().toISOString() } : c)),
      }));

    return {
      ...data,
      session,
      ready,
      loaded,
      me,
      lastUsedCollection,
      refresh: fetchAll,
      collectionById: (id) => byId.get(id),
      collectionForChat: (name) => {
        const n = name.trim();
        return n ? data.collections.find((c) => c.source_chat === n && data.members.some((m) => m.collection_id === c.id && m.user_id === uid && m.role !== 'viewer')) : undefined;
      },
      itemsOf: (cid) => data.items.filter((i) => i.collection_id === cid),
      itemsDeep: (cid) => {
        const ids = descendantIds(cid);
        return data.items.filter((i) => ids.has(i.collection_id));
      },
      childrenOf: (cid) => data.collections.filter((c) => c.parent_id === cid),
      topLevel: data.collections.filter((c) => !c.parent_id || !byId.has(c.parent_id)),
      descendantIds,
      pathOf: (cid) => chain(cid).reverse(),
      openCounts,
      markOpened: (cid) =>
        setOpenCounts((o) => {
          const n = { ...o, [cid]: (o[cid] ?? 0) + 1 };
          AsyncStorage.setItem('linkiya.openCounts', JSON.stringify(n)).catch(() => {});
          return n;
        }),
      // Members of a folder include those of its ancestors (access is inherited); closest wins.
      membersOf: (cid) => {
        const seen = new Map<string, Member>();
        for (const c of chain(cid)) for (const m of data.members) if (m.collection_id === c.id && !seen.has(m.user_id)) seen.set(m.user_id, m);
        return [...seen.values()]
          .map((m) => ({ ...m, profile: data.profiles.find((p) => p.id === m.user_id) }))
          .sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.joined_at.localeCompare(b.joined_at)));
      },
      myRole: (cid) => {
        for (const c of chain(cid)) {
          const m = data.members.find((x) => x.collection_id === c.id && x.user_id === uid);
          if (m) return m.role;
        }
        return null;
      },
      profileName: (id) => data.profiles.find((p) => p.id === id)?.display_name || '',

      async createCollection(c) {
        const { data: row, error } = await supabase.from('collections').insert(c).select().single();
        if (error) throw error;
        const col = row as Collection;
        setData((d) => ({
          ...d,
          collections: [col, ...d.collections],
          members: [...d.members, { collection_id: col.id, user_id: uid!, role: 'owner', joined_at: col.created_at }],
        }));
        return col;
      },
      async updateCollection(id, patch) {
        setData((d) => ({ ...d, collections: d.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
        const { error } = await supabase.from('collections').update(patch).eq('id', id);
        if (error) {
          fetchAll();
          throw error;
        }
      },
      async deleteCollection(id) {
        const gone = descendantIds(id); // subfolders are deleted with it (on delete cascade)
        const { error } = await supabase.from('collections').delete().eq('id', id);
        if (error) throw error;
        setData((d) => ({
          ...d,
          collections: d.collections.filter((c) => !gone.has(c.id)),
          items: d.items.filter((i) => !gone.has(i.collection_id)),
          members: d.members.filter((m) => !gone.has(m.collection_id)),
        }));
      },
      async leaveCollection(id) {
        const { error } = await supabase.from('collection_members').delete().eq('collection_id', id).eq('user_id', uid!);
        if (error) throw error;
        // Subfolders were visible through this membership; refetch to see what's still shared directly.
        await fetchAll();
      },
      async removeMember(cid, userId) {
        const { error } = await supabase.from('collection_members').delete().eq('collection_id', cid).eq('user_id', userId);
        if (error) throw error;
        setData((d) => ({ ...d, members: d.members.filter((m) => !(m.collection_id === cid && m.user_id === userId)) }));
      },

      async addItem(i, preview) {
        const url = i.url ? cleanUrl(i.url) : null;
        const row = {
          kind: 'link' as const,
          ...i,
          url,
          domain: url ? domainOf(url) : null,
          title: i.title ?? preview?.title ?? null,
          description: i.description ?? preview?.description ?? null,
          site_name: i.site_name ?? preview?.site_name ?? null,
          meta_status: url ? ('pending' as const) : ('done' as const),
        };
        const { data: saved, error } = await supabase.from('items').insert(row).select().single();
        if (error) throw error;
        const item = saved as Item;
        upsertLocal(item);
        touchCollection(item.collection_id);
        rememberCollection(item.collection_id);
        if (item.url) runEnrich(item, preview);
        return item;
      },
      async addItems(rows, onProgress) {
        const out: Item[] = [];
        for (let k = 0; k < rows.length; k += 100) {
          const chunk = rows.slice(k, k + 100).map((r) => {
            const url = r.url ? cleanUrl(r.url) : null;
            return { kind: 'link' as const, ...r, url, domain: url ? domainOf(url) : null, meta_status: url ? ('pending' as const) : ('done' as const) };
          });
          const { data: saved, error } = await supabase.from('items').insert(chunk).select();
          if (error) throw error;
          out.push(...(saved as Item[]));
          onProgress?.(out.length);
        }
        setData((d) => ({ ...d, items: [...out, ...d.items.filter((i) => !out.some((o) => o.id === i.id))].sort(sortItems) }));
        if (rows[0]) touchCollection(rows[0].collection_id);
        // Previews in the background, 3 at a time.
        const queue = out.filter((i) => i.url);
        let idx = 0;
        const worker = async () => {
          while (idx < queue.length) await runEnrich(queue[idx++]);
        };
        Promise.all([worker(), worker(), worker()]);
        return out;
      },
      async updateItem(id, patch) {
        // Read the row inside the updater so back-to-back edits never start from a stale copy.
        let prev: Item | undefined;
        setData((d) => {
          prev = d.items.find((i) => i.id === id);
          return prev ? { ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)).sort(sortItems) } : d;
        });
        const { error } = await supabase.from('items').update(patch).eq('id', id);
        if (error) {
          // Roll back only the fields this call changed (and that nothing newer has touched since).
          const before = prev as Item | undefined;
          if (before) {
            setData((d) => ({
              ...d,
              items: d.items
                .map((i) => {
                  if (i.id !== id) return i;
                  const back: Record<string, unknown> = { ...i };
                  for (const k of Object.keys(patch) as (keyof Item)[]) if (i[k] === patch[k]) back[k] = before[k];
                  return back as unknown as Item;
                })
                .sort(sortItems),
            }));
          }
          throw error;
        }
      },
      async deleteItem(id) {
        const prev = data.items.find((i) => i.id === id);
        setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
        const { error } = await supabase.from('items').delete().eq('id', id);
        if (error) {
          if (prev) upsertLocal(prev);
          throw error;
        }
        return prev;
      },
      async restoreItem(item) {
        const { data: saved, error } = await supabase.from('items').insert(item).select().single();
        if (error) throw error;
        upsertLocal(saved as Item);
      },
      async refreshPreview(id) {
        const item = data.items.find((i) => i.id === id);
        if (!item?.url) return;
        await supabase.from('items').update({ title: null, meta_status: 'pending' }).eq('id', id);
        await runEnrich({ ...item, title: null });
      },
      findDuplicate(cid, url) {
        const u = cleanUrl(url);
        return data.items.find((i) => i.collection_id === cid && i.url === u);
      },

      async createInvite(cid, role = 'editor') {
        const { data: code, error } = await supabase.rpc('create_invite', { cid, p_role: role });
        if (error) throw error;
        return code as string;
      },
      async previewInvite(code) {
        const { data: rows, error } = await supabase.rpc('preview_invite', { p_code: code });
        if (error) throw error;
        return rows?.[0] ?? null;
      },
      async joinCollection(code) {
        const { data: cid, error } = await supabase.rpc('join_collection', { p_code: code });
        if (error) throw error;
        await fetchAll();
        return cid as string;
      },
      async updateProfile(displayName) {
        const { error } = await supabase.from('profiles').update({ display_name: displayName }).eq('id', uid!);
        if (error) throw error;
        await supabase.auth.updateUser({ data: { display_name: displayName } });
        setData((d) => ({
          ...d,
          profiles: d.profiles.some((p) => p.id === uid)
            ? d.profiles.map((p) => (p.id === uid ? { ...p, display_name: displayName } : p))
            : [...d.profiles, { id: uid!, email: session?.user.email ?? null, display_name: displayName }],
        }));
      },
      clubs,
      myClubs,
      async setClub(slug, on) {
        setMyClubs((s) => {
          const n = new Set(s);
          if (on) n.add(slug);
          else n.delete(slug);
          return n;
        });
        const { error } = on
          ? await supabase.from('user_clubs').insert({ club_slug: slug })
          : await supabase.from('user_clubs').delete().eq('club_slug', slug).eq('user_id', uid!);
        if (error && !/duplicate/i.test(error.message)) {
          setMyClubs((s) => {
            const n = new Set(s);
            if (on) n.delete(slug);
            else n.add(slug);
            return n;
          });
          throw error;
        }
      },
      async signOut() {
        await supabase.auth.signOut();
        if (uid) AsyncStorage.removeItem(cacheKey(uid)).catch(() => {});
      },
      async deleteAccount() {
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw error;
        if (uid) AsyncStorage.removeItem(cacheKey(uid)).catch(() => {});
        await supabase.auth.signOut();
      },
    };
  }, [data, session, ready, loaded, uid, lastUsedCollection, openCounts, clubs, myClubs, fetchAll, upsertLocal, runEnrich, rememberCollection]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
