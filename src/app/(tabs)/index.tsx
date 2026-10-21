import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CollectionTile, ItemCard, ItemRow, NewCollectionTile } from '@/components/cards';
import { confirm, showMenu, useItemActions } from '@/components/item-actions';
import { useToast } from '@/components/toast';
import { Avatar, Button, Chip, EmptyState, Icon, Press, SectionTitle, Skeleton, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { countItems, t } from '@/lib/strings';
import type { Collection } from '@/lib/supabase';
import { collectionColors, radius, space, useTheme, type PaletteKey } from '@/lib/theme';

const STARTERS: { name: string; emoji: string; color: PaletteKey }[] = [
  { name: 'מתכונים', emoji: '🍲', color: 'tangerine' },
  { name: 'קניות', emoji: '🛍️', color: 'rose' },
  { name: 'קופונים', emoji: '🏷️', color: 'sun' },
  { name: 'ילדים', emoji: '🧸', color: 'sky' },
  { name: 'בית', emoji: '🏡', color: 'olive' },
  { name: 'טיולים', emoji: '✈️', color: 'teal' },
];

export default function Home() {
  const { c, isDark } = useTheme();
  const store = useStore();
  const toast = useToast();
  const actions = useItemActions();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem('linkiya.migrateBanner').then((v) => setBannerHidden(v === 'hidden')).catch(() => setBannerHidden(false));
  }, []);
  const hideBanner = () => {
    setBannerHidden(true);
    AsyncStorage.setItem('linkiya.migrateBanner', 'hidden').catch(() => {});
  };
  const hasImported = store.collections.some((x) => x.source_chat);
  const tileW = (Math.min(width, 600) - space.lg * 2 - space.md) / 2;

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of store.items) m.set(i.collection_id, (m.get(i.collection_id) ?? 0) + 1);
    return m;
  }, [store.items]);
  const pinned = useMemo(() => store.items.filter((i) => i.pinned).slice(0, 12), [store.items]);
  const recent = useMemo(() => store.items.slice(0, 8), [store.items]);
  const name = store.me?.display_name?.trim();

  const onRefresh = async () => {
    setRefreshing(true);
    await store.refresh().catch(() => {});
    setRefreshing(false);
  };

  const collectionMenu = (col: Collection) => {
    const role = store.myRole(col.id);
    showMenu(`${col.emoji} ${col.name}`, [
      ...(role !== 'viewer' ? [{ label: t('menu.edit'), run: () => router.push({ pathname: '/collection-edit', params: { id: col.id } }) }] : []),
      ...(role !== 'viewer' ? [{ label: t('menu.share'), run: () => router.push({ pathname: '/invite/[id]', params: { id: col.id } }) }] : []),
      role === 'owner'
        ? {
            label: t('collection.delete'),
            destructive: true,
            run: () =>
              confirm(t('collection.delete.confirm.title', { name: col.name }), t('collection.delete.confirm.body', { count: countItems(counts.get(col.id) ?? 0) }), t('action.delete'), () =>
                store.deleteCollection(col.id).catch(() => toast(t('error.generic.title'), { tone: 'error' })),
              ),
          }
        : {
            label: t('collection.leave'),
            destructive: true,
            run: () => confirm(t('collection.leave.confirm.title', { name: col.name }), t('collection.leave.confirm.body'), t('collection.leave'), () =>
              store.leaveCollection(col.id).catch(() => toast(t('error.generic.title'), { tone: 'error' })),
            ),
          },
    ]);
  };

  const createStarter = async (s: (typeof STARTERS)[number]) => {
    try {
      await store.createCollection(s);
      toast(t('toast.collectionCreated', { name: s.name }));
    } catch {
      toast(t('error.generic.title'), { tone: 'error' });
    }
  };

  const memberNames = (cid: string) => store.membersOf(cid).map((m) => m.profile?.display_name || '?');

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, marginTop: space.sm }}>
          <Txt v="title1" numberOfLines={1} style={{ flex: 1, marginEnd: space.md }}>
            {name ? t('home.title', { name }) : t('home.titleNoName')}
          </Txt>
          <Press onPress={() => router.push('/profile')} accessibilityLabel={t('profile.title')}>
            <Avatar name={name || store.me?.email || '?'} />
          </Press>
        </View>

        <Press
          onPress={() => router.navigate('/search')}
          style={{ marginHorizontal: space.lg, height: 44, borderRadius: radius.full, backgroundColor: c.surfaceAlt, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg }}>
          <Icon name="magnifyingglass" size={17} color={c.textTertiary} />
          <Txt v="body" color={c.textTertiary}>
            {t('search.placeholder')}
          </Txt>
        </Press>

        {!store.loaded ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, padding: space.lg, marginTop: space.lg }}>
            {[0, 1, 2, 3].map((k) => (
              <Skeleton key={k} style={{ width: tileW, height: tileW * 0.92, borderRadius: radius.xl }} />
            ))}
          </View>
        ) : store.collections.length === 0 ? (
          <EmptyState emoji="🗂️" title={t('home.empty.title')} body={t('home.empty.body')}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
              {STARTERS.map((s) => {
                const cc = collectionColors(s.color, isDark);
                return <Chip key={s.name} emoji={s.emoji} label={s.name} bg={cc.tint} onPress={() => createStarter(s)} />;
              })}
            </View>
            <Button title={t('home.empty.import')} icon="bubble.left.and.bubble.right" onPress={() => router.push('/import')} style={{ marginTop: space.lg }} />
            <Press onPress={() => router.push('/how-share')} style={{ alignSelf: 'center' }}>
              <Txt v="callout" color={c.textSecondary}>
                {t('home.empty.howShare')}
              </Txt>
            </Press>
          </EmptyState>
        ) : (
          <>
            {!bannerHidden && !hasImported ? (
              <Press
                onPress={() => router.push('/import')}
                style={{ marginHorizontal: space.lg, marginTop: space.lg, padding: space.lg, borderRadius: radius.xl, backgroundColor: '#DCF8C6', flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Text style={{ fontSize: 34 }}>💬</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="headline" color="#0B3D2E">
                    {t('migrate.banner.title')}
                  </Txt>
                  <Txt v="footnote" color="#24584A">
                    {t('migrate.banner.body')}
                  </Txt>
                  <Txt v="callout" color="#075E54" style={{ fontFamily: 'Rubik_600SemiBold', marginTop: 4 }}>
                    {t('migrate.banner.cta')} ←
                  </Txt>
                </View>
                <Pressable onPress={hideBanner} hitSlop={12} accessibilityLabel={t('action.close')} style={{ alignSelf: 'flex-start' }}>
                  <Icon name="xmark" size={14} color="#24584A" />
                </Pressable>
              </Press>
            ) : null}

            {pinned.length ? (
              <>
                <SectionTitle title={t('home.pinned')} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm }}>
                  {pinned.map((i) => (
                    <ItemCard key={i.id} item={i} width={150} onPress={() => actions.open(i)} onLongPress={() => actions.menu(i)} />
                  ))}
                </ScrollView>
              </>
            ) : null}

            <SectionTitle title={t('home.collections')} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingHorizontal: space.lg }}>
              {store.collections.map((col) => (
                <CollectionTile
                  key={col.id}
                  collection={col}
                  count={counts.get(col.id) ?? 0}
                  members={memberNames(col.id)}
                  width={tileW}
                  onPress={() => router.push({ pathname: '/collection/[id]', params: { id: col.id } })}
                  onLongPress={() => collectionMenu(col)}
                />
              ))}
              <NewCollectionTile width={tileW} onPress={() => router.push('/collection-edit')} />
            </View>

            {recent.length ? (
              <>
                <SectionTitle title={t('home.recent')} />
                {recent.map((i) => (
                  <ItemRow key={i.id} item={i} collection={store.collectionById(i.collection_id)} onPress={() => actions.open(i)} onLongPress={() => actions.menu(i)} />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
