import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { ItemCard, ItemRow, TypeFilters } from '@/components/cards';
import { FoldersSection } from '@/components/folders';
import { useItemActions } from '@/components/item-actions';
import { Avatar, Button, EmojiCircle, EmptyState, Icon, Press, Txt } from '@/components/ui';
import { itemType, normalize } from '@/lib/format';
import type { ItemType } from '@/lib/links';
import { useStore } from '@/lib/store';
import { countItems, t, tn } from '@/lib/strings';
import type { Item } from '@/lib/supabase';
import { collectionColors, radius, space, type as typo, useTheme } from '@/lib/theme';

export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, isDark, shadow } = useTheme();
  const store = useStore();
  const actions = useItemActions();
  const { width } = useWindowDimensions();
  const [type, setType] = useState<ItemType | null>(null);
  const [grid, setGrid] = useState(false);
  const [q, setQ] = useState('');
  const col = store.collectionById(id);
  const role = store.myRole(id);
  const canEdit = role === 'owner' || role === 'editor';

  useEffect(() => {
    AsyncStorage.getItem(`linkiya.view.${id}`).then((v) => setGrid(v === 'grid')).catch(() => {});
  }, [id]);
  // Feeds "sort by usage".
  useEffect(() => {
    store.markOpened(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const toggleView = () => {
    setGrid(!grid);
    AsyncStorage.setItem(`linkiya.view.${id}`, grid ? 'list' : 'grid').catch(() => {});
  };

  const all = store.itemsOf(id);
  const deep = store.itemsDeep(id);
  const children = store.childrenOf(id);
  const path = store.pathOf(id);
  const query = normalize(q);
  const present = useMemo(() => new Set(all.map(itemType)), [all]);
  const items: Item[] = useMemo(() => {
    // Searching covers this folder and every subfolder; otherwise just this folder.
    let f = query
      ? deep.filter((i) =>
          query.split(' ').every((tk) =>
            normalize([i.title, i.description, i.note, i.site_name, i.domain, i.coupon_code, i.coupon_store, i.url].filter(Boolean).join(' ')).includes(tk),
          ),
        )
      : all;
    if (type) f = f.filter((i) => itemType(i) === type);
    return [...f.filter((i) => i.pinned), ...f.filter((i) => !i.pinned)];
  }, [all, deep, type, query]);
  const members = store.membersOf(id);

  if (!col) {
    return (
      <EmptyState emoji="🤷" title={t('collection.notFound')} body={t('collection.notFound.body')}>
        <Button kind="secondary" title={t('tab.home')} onPress={() => router.dismissTo('/')} />
      </EmptyState>
    );
  }
  const cc = collectionColors(col.color, isDark);
  const cardW = (Math.min(width, 600) - space.lg * 2 - space.md) / 2;

  const header = (
    <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
      {path.length > 1 || !router.canGoBack() ? (
        // Also shown when opened straight from a link (invite / import), where there is no back button.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center', paddingBottom: space.sm }}>
          <Pressable onPress={() => router.dismissTo('/')} hitSlop={6}>
            <Txt v="footnote" color={c.primary}>
              {t('tab.home')}
            </Txt>
          </Pressable>
          {path.slice(0, -1).map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Txt v="footnote" color={c.textTertiary}>
                ‹
              </Txt>
              <Pressable onPress={() => router.push({ pathname: '/collection/[id]', params: { id: p.id } })} hitSlop={6}>
                <Txt v="footnote" color={c.primary}>
                  {p.emoji} {p.name}
                </Txt>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <EmojiCircle emoji={col.emoji} color={cc.solid} size={64} />
        <View style={{ flex: 1 }}>
          <Txt v="title1" numberOfLines={2}>
            {col.name}
          </Txt>
          <Txt v="footnote" color={c.textSecondary}>
            {countItems(deep.length)}
            {children.length ? ` · ${tn('folder.subCount', children.length)}` : ''}
            {members.length > 1 ? ` · ${t('collection.members', { members: members.length })}` : ''}
          </Txt>
        </View>
      </View>
      {members.length > 1 || canEdit ? (
        <Pressable
          disabled={!canEdit}
          onPress={() => router.push({ pathname: '/invite/[id]', params: { id } })}
          style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md, gap: space.sm }}>
          <View style={{ flexDirection: 'row' }}>
            {members.slice(0, 4).map((m, i) => (
              <View key={m.user_id} style={{ marginStart: i ? -8 : 0 }}>
                <Avatar name={m.profile?.display_name || '?'} size={28} ring={c.bg} />
              </View>
            ))}
            {members.length > 4 ? (
              <View style={{ marginStart: -8, width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="caption">+{members.length - 4}</Txt>
              </View>
            ) : null}
          </View>
          {canEdit ? (
            <Txt v="callout" color={c.primary}>
              {t('invite.title')}
            </Txt>
          ) : null}
        </Pressable>
      ) : null}
      {deep.length ? (
        <View style={{ marginTop: space.lg, height: 44, borderRadius: radius.full, backgroundColor: c.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm }}>
          <Icon name="magnifyingglass" size={16} color={c.textTertiary} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('folder.search')}
            placeholderTextColor={c.textTertiary}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
            style={[typo.body, { flex: 1, color: c.textPrimary, height: 44 }]}
          />
        </View>
      ) : null}
      {children.length && !query ? (
        <View style={{ marginHorizontal: -space.lg }}>
          <FoldersSection folders={children} prefsKey={`sub.${id}`} title={t('folder.subfolders')} parent={id} canCreate={canEdit} />
        </View>
      ) : null}
      {all.length || query ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.lg, marginHorizontal: -space.lg }}>
          <View style={{ flex: 1 }}>
            <TypeFilters present={present} value={type} onChange={setType} />
          </View>
          <Pressable onPress={toggleView} hitSlop={8} accessibilityLabel={grid ? 'רשימה' : 'רשת'} style={{ paddingHorizontal: space.lg }}>
            <Icon name={grid ? 'list.bullet' : 'square.grid.2x2'} size={20} color={c.textSecondary} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
              {canEdit ? (
                <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/collection-edit', params: { parent: id } })} accessibilityLabel={t('folder.newSub')}>
                  <Icon name="folder.badge.plus" size={22} color={c.textPrimary} />
                </Pressable>
              ) : null}
              {canEdit ? (
                <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/invite/[id]', params: { id } })} accessibilityLabel={t('invite.title')}>
                  <Icon name="person.badge.plus" size={22} color={c.textPrimary} />
                </Pressable>
              ) : null}
              <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/collection-settings/[id]', params: { id } })} accessibilityLabel={t('collection.settings')}>
                <Icon name="ellipsis" size={22} color={c.textPrimary} />
              </Pressable>
            </View>
          ),
        }}
      />
      <FlatList
        key={grid ? 'grid' : 'list'}
        data={items}
        keyExtractor={(i) => i.id}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? { gap: space.md, paddingHorizontal: space.lg, marginBottom: space.md } : undefined}
        contentContainerStyle={{ paddingBottom: 140 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          query ? (
            <EmptyState emoji="🔍" title={t('folder.searchEmpty', { q: q.trim() })} />
          ) : children.length ? null : all.length ? (
            <EmptyState emoji="🫙" title={t('collection.filterEmpty')}>
              <Button kind="secondary" title={t('filter.clear')} onPress={() => setType(null)} />
            </EmptyState>
          ) : (
            <EmptyState emoji={col.emoji} title={t('collection.empty.title')} body={t('collection.empty.body')}>
              {canEdit ? <Button title={t('collection.empty.paste')} icon="link" onPress={() => router.push({ pathname: '/save', params: { collection: id } })} /> : null}
              <Button kind="ghost" title={t('collection.empty.howShare')} onPress={() => router.push('/how-share')} />
            </EmptyState>
          )
        }
        renderItem={({ item }) =>
          grid ? (
            <ItemCard item={item} width={cardW} onPress={() => actions.open(item)} onLongPress={() => actions.menu(item)} />
          ) : (
            <ItemRow
              item={item}
              collection={item.collection_id !== id ? store.collectionById(item.collection_id) : undefined}
              onPress={() => actions.open(item)}
              onLongPress={() => actions.menu(item)}
            />
          )
        }
      />
      {canEdit ? (
        <Press
          onPress={() => router.push({ pathname: '/add', params: { collection: id } })}
          accessibilityLabel={t('tab.add')}
          style={[
            { position: 'absolute', bottom: 36, end: space.xl, width: 58, height: 58, borderRadius: radius.full, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' },
            shadow('raised'),
          ]}>
          <Icon name="plus" size={24} color={c.onPrimary} weight="semibold" />
        </Press>
      ) : null}
    </View>
  );
}
