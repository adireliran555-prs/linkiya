import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ItemRow, TypeFilters } from '@/components/cards';
import { useItemActions } from '@/components/item-actions';
import { Chip, EmptyState, Icon, Txt } from '@/components/ui';
import { itemType, normalize } from '@/lib/format';
import type { ItemType } from '@/lib/links';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import type { Item } from '@/lib/supabase';
import { collectionColors, radius, space, type as typo, useTheme } from '@/lib/theme';

const RECENT_KEY = 'linkiya.recentSearches';

export default function Search() {
  const { c, isDark } = useTheme();
  const store = useStore();
  const actions = useItemActions();
  const input = useRef<TextInput>(null);
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [type, setType] = useState<ItemType | null>(null);
  const [col, setCol] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY).then((r) => r && setRecent(JSON.parse(r))).catch(() => {});
  }, []);
  useFocusEffect(
    useCallback(() => {
      const h = setTimeout(() => input.current?.focus(), 250);
      return () => clearTimeout(h);
    }, []),
  );

  // Pre-built haystack per item, includes collection name.
  const index = useMemo(() => {
    const names = new Map(store.collections.map((x) => [x.id, x.name]));
    return store.items.map((i) => ({
      item: i,
      type: itemType(i),
      hay: normalize([i.title, i.description, i.note, i.site_name, i.domain, i.coupon_code, i.coupon_store, i.url, names.get(i.collection_id)].filter(Boolean).join(' ')),
    }));
  }, [store.items, store.collections]);

  const presentTypes = useMemo(() => new Set(index.map((x) => x.type)), [index]);

  const results: Item[] = useMemo(() => {
    const tokens = normalize(dq).split(' ').filter(Boolean);
    if (!tokens.length && !type && !col) return [];
    return index
      .filter((x) => (!type || x.type === type) && (!col || x.item.collection_id === col) && tokens.every((tk) => x.hay.includes(tk)))
      .map((x) => x.item)
      .slice(0, 300);
  }, [index, dq, type, col]);

  const matchingCollections = useMemo(() => {
    const n = normalize(dq);
    return n ? store.collections.filter((x) => normalize(x.name).includes(n)) : [];
  }, [dq, store.collections]);

  const saveRecent = (term: string) => {
    const v = term.trim();
    if (!v) return;
    const next = [v, ...recent.filter((r) => r !== v)].slice(0, 8);
    setRecent(next);
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
  };

  const active = !!(q.trim() || type || col);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md }}>
        <View style={{ flex: 1, height: 44, borderRadius: radius.full, backgroundColor: c.surfaceAlt, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm }}>
          <Icon name="magnifyingglass" size={17} color={c.textTertiary} />
          <TextInput
            ref={input}
            value={q}
            onChangeText={setQ}
            placeholder={t('search.placeholder')}
            placeholderTextColor={c.textTertiary}
            returnKeyType="search"
            onSubmitEditing={() => saveRecent(q)}
            clearButtonMode="while-editing"
            autoCorrect={false}
            style={[typo.body, { flex: 1, color: c.textPrimary, height: 44 }]}
          />
        </View>
        {q ? (
          <Pressable
            hitSlop={8}
            onPress={() => {
              setQ('');
              Keyboard.dismiss();
            }}>
            <Txt v="callout" color={c.primary}>
              {t('action.cancel')}
            </Txt>
          </Pressable>
        ) : null}
      </View>

      <View style={{ marginTop: space.md, gap: space.sm }}>
        <TypeFilters present={presentTypes} value={type} onChange={setType} />
        {store.collections.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
            <Chip label={t('filter.allCollections')} selected={!col} onPress={() => setCol(null)} />
            {store.collections.map((x) => {
              const cc = collectionColors(x.color, isDark);
              return <Chip key={x.id} emoji={x.emoji} label={x.name} bg={cc.tint} borderColor={cc.solid} selected={col === x.id} onPress={() => setCol(col === x.id ? null : x.id)} />;
            })}
          </ScrollView>
        ) : null}
      </View>

      {!active ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg }}>
          {recent.length ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.sm }}>
                <Txt v="headline">{t('search.recent')}</Txt>
                <Pressable
                  onPress={() => {
                    setRecent([]);
                    AsyncStorage.removeItem(RECENT_KEY).catch(() => {});
                  }}>
                  <Txt v="callout" color={c.primary}>
                    {t('search.clearRecent')}
                  </Txt>
                </Pressable>
              </View>
              {recent.map((r) => (
                <Pressable key={r} onPress={() => setQ(r)} style={{ paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <Icon name="arrow.clockwise" size={15} color={c.textTertiary} />
                  <Txt v="body">{r}</Txt>
                </Pressable>
              ))}
            </>
          ) : null}
          <Txt v="footnote" color={c.textSecondary} style={{ marginTop: space.xl }} center>
            {t('search.tip')}
          </Txt>
        </ScrollView>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 120 }}
          ListHeaderComponent={
            <View style={{ paddingTop: space.md }}>
              {matchingCollections.map((x) => (
                <Pressable
                  key={x.id}
                  onPress={() => {
                    saveRecent(q);
                    router.push({ pathname: '/collection/[id]', params: { id: x.id } });
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
                  <Txt v="title2">{x.emoji}</Txt>
                  <Txt v="headline">{x.name}</Txt>
                </Pressable>
              ))}
              {results.length ? (
                <Txt v="footnote" color={c.textSecondary} style={{ paddingHorizontal: space.lg, paddingVertical: space.sm }}>
                  {results.length === 1 ? t('search.count_one') : t('search.count_other', { count: results.length })}
                </Txt>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            matchingCollections.length ? null : (
              <EmptyState emoji="🔍" title={q.trim() ? t('search.empty.title', { q: q.trim() }) : t('collection.filterEmpty')} body={t('search.empty.body')} />
            )
          }
          renderItem={({ item }) => (
            <ItemRow
              item={item}
              collection={store.collectionById(item.collection_id)}
              onPress={() => {
                saveRecent(q);
                actions.open(item);
              }}
              onLongPress={() => actions.menu(item)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
