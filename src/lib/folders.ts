import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { useStore } from './store';
import type { Collection, Item } from './supabase';

export type FolderSort = 'recent' | 'usage' | 'name' | 'count';
export type FolderView = 'grid' | 'list';

export type FolderStats = { count: number; subfolders: number; images: string[]; lastActivity: string };

/** Counts, cover pictures and last activity for every visible folder (includes subfolder contents). */
export function folderStats(store: ReturnType<typeof useStore>): Map<string, FolderStats> {
  const out = new Map<string, FolderStats>();
  for (const col of store.collections) {
    const deep: Item[] = store.itemsDeep(col.id);
    // Items are already newest-first; prefer pinned pictures for the cover.
    const withImg = deep.filter((i) => i.image_url && i.kind === 'link');
    const images = [...withImg.filter((i) => i.pinned), ...withImg.filter((i) => !i.pinned)].map((i) => i.image_url!);
    out.set(col.id, {
      count: deep.length,
      subfolders: store.childrenOf(col.id).length,
      images: [...new Set(images)].slice(0, 3),
      lastActivity: [deep[0]?.created_at, col.updated_at].filter(Boolean).sort().pop() ?? col.created_at,
    });
  }
  return out;
}

export function sortFolders(list: Collection[], mode: FolderSort, stats: Map<string, FolderStats>, opens: Record<string, number>) {
  const recent = (a: Collection, b: Collection) => (stats.get(b.id)?.lastActivity ?? '').localeCompare(stats.get(a.id)?.lastActivity ?? '');
  const sorted = [...list];
  if (mode === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'he'));
  else if (mode === 'count') sorted.sort((a, b) => (stats.get(b.id)?.count ?? 0) - (stats.get(a.id)?.count ?? 0) || recent(a, b));
  else if (mode === 'usage') sorted.sort((a, b) => (opens[b.id] ?? 0) - (opens[a.id] ?? 0) || recent(a, b));
  else sorted.sort(recent);
  return sorted;
}

/** Persisted sort + view choice (per screen key). */
export function useFolderPrefs(key: string) {
  const [sort, setSort] = useState<FolderSort>('recent');
  const [view, setView] = useState<FolderView>('grid');
  useEffect(() => {
    AsyncStorage.getItem(`linkiya.folders.${key}`)
      .then((v) => {
        if (!v) return;
        const p = JSON.parse(v);
        if (p.sort) setSort(p.sort);
        if (p.view) setView(p.view);
      })
      .catch(() => {});
  }, [key]);
  const save = (next: { sort?: FolderSort; view?: FolderView }) => {
    const p = { sort: next.sort ?? sort, view: next.view ?? view };
    setSort(p.sort);
    setView(p.view);
    AsyncStorage.setItem(`linkiya.folders.${key}`, JSON.stringify(p)).catch(() => {});
  };
  return { sort, view, setSort: (s: FolderSort) => save({ sort: s }), setView: (v: FolderView) => save({ view: v }) };
}
