import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CodePill } from '@/components/cards';
import { Button, EmptyState, ModalHeader, Txt } from '@/components/ui';
import { shortDate } from '@/lib/format';
import { headline } from '@/lib/optimizer';
import { useStore } from '@/lib/store';
import { confirm } from '@/components/item-actions';
import { useToast } from '@/components/toast';
import { t } from '@/lib/strings';
import { supabase, type Benefit } from '@/lib/supabase';
import { radius, space, useTheme } from '@/lib/theme';

export default function BenefitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const { clubs, myClubs } = useStore();
  const toast = useToast();
  const [b, setB] = useState<Benefit | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    supabase.from('benefits').select('*').eq('id', id).maybeSingle().then(({ data }) => (data ? setB(data as Benefit) : setMissing(true)));
  }, [id]);

  const club = clubs.find((x) => x.slug === b?.club_slug);
  const rules = b
    ? [
        b.channel !== 'both' ? (b.channel === 'online' ? t('benefit.onlineOnly') : t('benefit.storeOnly')) : null,
        b.pay_with_club_card ? t('benefit.payWith', { club: club?.name_he ?? '' }) : null,
        b.min_purchase ? t('benefit.min', { n: b.min_purchase }) : null,
        b.max_discount ? t('benefit.cap', { n: b.max_discount }) : null,
        b.no_stacking ? t('deals.noStacking') : null,
        b.excludes_sale_items ? t('benefit.noSaleItems') : null,
        b.valid_until ? t('benefit.until', { date: shortDate(b.valid_until) }) : null,
        ...b.conditions,
      ].filter(Boolean)
    : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={club?.name_he ?? ''} onClose={() => router.back()} />
      {b ? (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
          <View style={{ alignItems: 'center', padding: space.xl, borderRadius: radius.lg, backgroundColor: (club?.color ?? '#9C95A0') + '22', gap: space.sm }}>
            <Txt v="display" color={club?.color ?? c.textPrimary}>
              {headline({ kind: b.discount_kind, value: b.value } as never)}
            </Txt>
            <Txt v="title2" center>
              {b.title}
            </Txt>
            {!myClubs.has(b.club_slug) ? (
              <Txt v="footnote" color={c.textSecondary}>
                {t('benefit.notYours')}
              </Txt>
            ) : null}
          </View>
          {b.coupon_code ? <CodePill code={b.coupon_code} size={20} /> : null}
          {rules.length ? (
            <View style={{ gap: space.sm }}>
              <Txt v="headline">{t('benefit.rules')}</Txt>
              {rules.map((r, i) => (
                <Txt key={i} v="body">
                  • {r}
                </Txt>
              ))}
            </View>
          ) : null}
          {b.description ? <Txt v="body" color={c.textSecondary}>{b.description}</Txt> : null}
          {b.terms ? (
            <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.surfaceAlt, gap: space.xs }}>
              <Txt v="footnote" style={{ fontFamily: 'Rubik_600SemiBold' }}>
                {t('benefit.fineprint')}
              </Txt>
              <Txt v="footnote" color={c.textSecondary}>
                {b.terms}
              </Txt>
            </View>
          ) : null}
          <Txt v="caption" color={c.textTertiary}>
            {t('benefit.checked', { date: shortDate(b.last_seen_at.slice(0, 10)) })}
          </Txt>
          {b.source_url ? <Button kind="secondary" icon="safari" title={t('benefit.source')} onPress={() => Linking.openURL(b.source_url!)} /> : null}
          {b.created_by ? (
            <Button
              kind="danger"
              icon="trash"
              title={t('userBenefit.delete')}
              onPress={() =>
                confirm(t('userBenefit.delete'), '', t('action.delete'), async () => {
                  const { error } = await supabase.from('benefits').delete().eq('id', b.id);
                  if (error) toast(t('error.generic.title'), { tone: 'error' });
                  else router.back();
                })
              }
            />
          ) : null}
        </ScrollView>
      ) : missing ? (
        <EmptyState emoji="🤷" title={t('error.generic.title')} />
      ) : null}
    </SafeAreaView>
  );
}
