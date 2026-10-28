import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { folderStats, sortFolders, useFolderPrefs, type FolderSort } from '@/lib/folders';
import { useStore } from '@/lib/store';
import { countItems, t, type StringKey } from '@/lib/strings';
import type { Collection } from '@/lib/supabase';
import { space, useTheme } from '@/lib/theme';
import { CollectionRow, CollectionTile, NewCollectionTile } from './cards';
import { confirm, showMenu } from './item-actions';
import { useToast } from './toast';
import { Icon, Txt } from './ui';

const SORTS: FolderSort[] = ['recent', 'usage', 'name', 'count'];

export function useFolderMenu() {
  const store = useStore();
  const toast = useToast();
  return (col: Collection) => {
    const role = store.myRole(col.id);
    const count = store.itemsDeep(col.id).length;
    showMenu(`${col.emoji} ${col.name}`, [
      ...(role !== 'viewer'
        ? [
            { label: t('menu.edit'), run: () => router.push({ pathname: '/collection-edit', params: { id: col.id } }) },
            { label: t('folder.newSub'), run: () => router.push({ pathname: '/collection-edit', params: { parent: col.id } }) },
            { label: t('menu.share'), run: () => router.push({ pathname: '/invite/[id]', params: { id: col.id } }) },
          ]
        : []),
      role === 'owner'
        ? {
            label: t('collection.delete'),
            destructive: true,
            run: () =>
              confirm(t('collection.delete.confirm.title', { name: col.name }), t('collection.delete.confirm.body', { count: countItems(count) }), t('action.delete'), () =>
                store.deleteCollection(col.id).catch(() => toast(t('error.generic.title'), { tone: 'error' })),
              ),
          }
        : {
            label: t('collection.leave'),
            destructive: true,
            run: () =>
              confirm(t('collection.leave.confirm.title', { name: col.name }), t('collection.leave.confirm.body'), t('collection.leave'), () =>
                store.leaveCollection(col.id).catch(() => toast(t('error.generic.title'), { tone: 'error' })),
              ),
          },
    ]);
  };
}

/** Folders with a sort menu and grid/list toggle. `parent` = show that folder's subfolders. */
export function FoldersSection({ folders, prefsKey, title, parent, canCreate = true }: { folders: Collection[]; prefsKey: string; title: string; parent?: string; canCreate?: boolean }) {
  const { c } = useTheme();
  const store = useStore();
  const menu = useFolderMenu();
  const { width } = useWindowDimensions();
  const { sort, view, setSort, setView } = useFolderPrefs(prefsKey);
  const stats = useMemo(() => folderStats(store), [store]);
  const sorted = useMemo(() => sortFolders(folders, sort, stats, store.openCounts), [folders, sort, stats, store.openCounts]);
  const tileW = (Math.min(width, 600) - space.lg * 2 - space.md) / 2;
  const members = (cid: string) => store.membersOf(cid).map((m) => m.profile?.display_name || '?');
  const open = (col: Collection) => router.push({ pathname: '/collection/[id]', params: { id: col.id } });
  const create = () => router.push({ pathname: '/collection-edit', params: parent ? { parent } : {} });

  const pickSort = () =>
    showMenu(
      t('folder.sortBy'),
      SORTS.map((k) => ({ label: `${sort === k ? '✓ ' : ''}${t(`folder.sort.${k}` as StringKey)}`, run: () => setSort(k) })),
    );

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, marginTop: space.xxl, marginBottom: space.md, gap: space.md }}>
        <Txt v="title2" style={{ flex: 1 }}>
          {title}
        </Txt>
        <Pressable onPress={pickSort} hitSlop={8} accessibilityLabel={t('folder.sortBy')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="arrow.up.arrow.down" size={15} color={c.primary} />
          <Txt v="callout" color={c.primary}>
            {t(`folder.sort.${sort}` as StringKey)}
          </Txt>
        </Pressable>
        <Pressable onPress={() => setView(view === 'grid' ? 'list' : 'grid')} hitSlop={8} accessibilityLabel={view === 'grid' ? t('view.list') : t('view.grid')}>
          <Icon name={view === 'grid' ? 'list.bullet' : 'square.grid.2x2'} size={20} color={c.textSecondary} />
        </Pressable>
      </View>

      {view === 'grid' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: space.lg }}>
          {sorted.map((col) => {
            const st = stats.get(col.id);
            return (
              <CollectionTile
                key={col.id}
                collection={col}
                count={st?.count ?? 0}
                subfolders={st?.subfolders ?? 0}
                images={st?.images}
                members={members(col.id)}
                width={tileW}
                onPress={() => open(col)}
                onLongPress={() => menu(col)}
              />
            );
          })}
          {canCreate ? <NewCollectionTile width={tileW} onPress={create} label={parent ? t('folder.newSub') : undefined} /> : null}
        </View>
      ) : (
        <View>
          {sorted.map((col) => {
            const st = stats.get(col.id);
            return (
              <CollectionRow
                key={col.id}
                collection={col}
                count={st?.count ?? 0}
                subfolders={st?.subfolders ?? 0}
                images={st?.images}
                members={members(col.id)}
                onPress={() => open(col)}
                onLongPress={() => menu(col)}
              />
            );
          })}
          {canCreate ? (
            <Pressable onPress={create} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
              <View style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={22} color={c.textSecondary} />
              </View>
              <Txt v="callout" color={c.textSecondary}>
                {parent ? t('folder.newSub') : t('home.newCollection')}
              </Txt>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
