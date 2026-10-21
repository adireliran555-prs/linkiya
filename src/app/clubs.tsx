import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { Button, Chip, Input, ModalHeader, Txt } from '@/components/ui';
import { CLUB_TYPE_LABEL } from '@/lib/deals';
import { normalize } from '@/lib/format';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import type { Club } from '@/lib/supabase';
import { space, useTheme } from '@/lib/theme';

const TYPE_ORDER: Club['type'][] = ['credit_card', 'consumer_club', 'workers', 'army', 'students', 'bank', 'telecom', 'insurance', 'retail', 'other'];

export default function Clubs() {
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { c } = useTheme();
  const store = useStore();
  const toast = useToast();
  const [q, setQ] = useState('');

  const groups = useMemo(() => {
    const n = normalize(q);
    const list = store.clubs.filter((x) => !n || normalize(`${x.name_he} ${x.name_en ?? ''}`).includes(n));
    return TYPE_ORDER.map((type) => ({ type, clubs: list.filter((x) => x.type === type) })).filter((g) => g.clubs.length);
  }, [store.clubs, q]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const toggle = (slug: string) => store.setClub(slug, !store.myClubs.has(slug)).catch(() => toast(t('error.generic.title'), { tone: 'error' }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={onboarding ? '' : t('clubs.title')} onClose={close} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
        {onboarding ? (
          <>
            <Txt v="display">{t('clubs.onb.title')}</Txt>
            <Txt v="body" color={c.textSecondary} style={{ marginTop: space.sm }}>
              {t('clubs.onb.body')}
            </Txt>
          </>
        ) : (
          <Txt v="body" color={c.textSecondary}>
            {t('clubs.subtitle')}
          </Txt>
        )}
        <Input value={q} onChangeText={setQ} placeholder={t('clubs.search')} style={{ marginTop: space.lg }} />
        {store.myClubs.size ? (
          <Txt v="footnote" color={c.success} style={{ marginTop: space.md }}>
            ✓ {t('clubs.selected', { n: store.myClubs.size })}
          </Txt>
        ) : null}
        {groups.map((g) => (
          <View key={g.type} style={{ marginTop: space.xl }}>
            <Txt v="headline" style={{ marginBottom: space.sm }}>
              {CLUB_TYPE_LABEL[g.type]}
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {g.clubs.map((x) => (
                <Chip key={x.slug} label={x.name_he} dot={x.color ?? undefined} selected={store.myClubs.has(x.slug)} onPress={() => toggle(x.slug)} />
              ))}
            </View>
          </View>
        ))}
        {!store.clubs.length ? (
          <Txt v="footnote" color={c.textSecondary} style={{ marginTop: space.xl }}>
            {t('clubs.loading')}
          </Txt>
        ) : null}
      </ScrollView>
      <View style={{ padding: space.lg, paddingTop: space.sm }}>
        <Button title={onboarding ? (store.myClubs.size ? t('action.continue') : t('clubs.skip')) : t('action.done')} kind={onboarding && !store.myClubs.size ? 'secondary' : 'primary'} onPress={close} />
      </View>
    </SafeAreaView>
  );
}
