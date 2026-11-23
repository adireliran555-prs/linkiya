import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, EmptyState, Icon, Input, ModalHeader, Txt } from '@/components/ui';
import { searchStores } from '@/lib/deals';
import { t } from '@/lib/strings';
import type { Store } from '@/lib/supabase';
import { space, useTheme } from '@/lib/theme';

export default function Stores() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [results, setResults] = useState<Store[]>([]);
  const [searched, setSearched] = useState<string | null>(null); // the query the results belong to

  useEffect(() => {
    let cancelled = false;
    const h = setTimeout(() => searchStores(q).then((r) => {
      if (cancelled) return;
      setResults(r);
      setSearched(q);
    }), 250);
    return () => {
      cancelled = true;
      clearTimeout(h);
    };
  }, [q]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <ModalHeader title={t('stores.title')} onClose={() => router.back()} />
      <View style={{ paddingHorizontal: space.lg }}>
        <Input value={q} onChangeText={setQ} placeholder={t('stores.placeholder')} autoFocus autoCorrect={false} />
      </View>
      <FlatList
        data={results}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg }}
        ListEmptyComponent={
          searched !== q ? null : q.trim().length >= 2 ? (
            <EmptyState emoji="🛍️" title={t('stores.none', { q: q.trim() })}>
              <Button kind="secondary" icon="plus" title={t('userBenefit.addFor', { q: q.trim() })} onPress={() => router.push({ pathname: '/benefit-new', params: { storeName: q.trim() } })} />
            </EmptyState>
          ) : (
            <Txt v="footnote" color={c.textSecondary}>
              {t('stores.tip')}
            </Txt>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/store/[id]', params: { id: item.id } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md, opacity: pressed ? 0.6 : 1, borderBottomWidth: 1, borderBottomColor: c.border })}>
            <Txt v="headline" style={{ flex: 1 }}>
              {item.name_he}
              {item.name_en && item.name_en !== item.name_he ? <Txt v="footnote" color={c.textSecondary}>{`  ${item.name_en}`}</Txt> : null}
            </Txt>
            <Icon name="chevron.forward" size={13} color={c.textTertiary} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
