import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CouponCard } from '@/components/cards';
import { useItemActions } from '@/components/item-actions';
import { Button, Chip, EmptyState, Press, Txt } from '@/components/ui';
import { daysLeft } from '@/lib/format';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { radius, space, useTheme } from '@/lib/theme';

export default function Coupons() {
  const { c } = useTheme();
  const store = useStore();
  const actions = useItemActions();
  const [tab, setTab] = useState<'active' | 'expired'>('active');

  const { active, expired } = useMemo(() => {
    const all = store.items.filter((i) => i.kind === 'coupon');
    const a = all.filter((i) => (daysLeft(i.expires_on) ?? 0) >= 0);
    const e = all.filter((i) => (daysLeft(i.expires_on) ?? 0) < 0);
    // Soonest expiry first, no-date last.
    a.sort((x, y) => (daysLeft(x.expires_on) ?? 99999) - (daysLeft(y.expires_on) ?? 99999));
    e.sort((x, y) => (y.expires_on ?? '').localeCompare(x.expires_on ?? ''));
    return { active: a, expired: e };
  }, [store.items]);

  const data = tab === 'active' ? active : expired;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={data}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg, gap: space.md }}>
            <Txt v="title1">{t('coupons.title')}</Txt>
            <Press
              onPress={() => router.push('/stores')}
              style={{ height: 48, borderRadius: radius.full, backgroundColor: c.primarySoft, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg }}>
              <Txt v="callout" color={c.primary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
                💰 {t('deals.findStore')}
              </Txt>
            </Press>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Chip label={`${t('coupons.active')} · ${active.length}`} selected={tab === 'active'} onPress={() => setTab('active')} />
              <Chip label={`${t('coupons.expired')} · ${expired.length}`} selected={tab === 'expired'} onPress={() => setTab('expired')} />
            </View>
          </View>
        }
        ListEmptyComponent={
          tab === 'active' ? (
            <EmptyState emoji="🏷️" title={t('coupons.empty.title')} body={t('coupons.empty.body')}>
              <Button title={t('add.coupon')} icon="plus" onPress={() => router.push('/coupon-new')} />
            </EmptyState>
          ) : (
            <EmptyState emoji="✨" title={t('coupons.expiredEmpty')} />
          )
        }
        renderItem={({ item }) => (
          <CouponCard item={item} collection={store.collectionById(item.collection_id)} onPress={() => actions.open(item)} onLongPress={() => actions.menu(item)} />
        )}
      />
    </SafeAreaView>
  );
}
