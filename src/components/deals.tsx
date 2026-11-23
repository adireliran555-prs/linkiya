import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useStoreDeals, type StoreDeals } from '@/lib/deals';
import { bestPlans, headline, type Channel, type Offer, type Plan } from '@/lib/optimizer';
import { useStore } from '@/lib/store';
import { ltr, t, tn } from '@/lib/strings';
import type { Benefit, Club } from '@/lib/supabase';
import { radius, space, useTheme } from '@/lib/theme';
import { Chip, Icon, Input, Press, Txt, ltrText } from './ui';

const fmt = (n: number) => `${n % 1 === 0 ? n : n.toFixed(2)} ₪`;

function ClubDot({ club, size = 10 }: { club?: Club; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: club?.color ?? '#9C95A0' }} />;
}

function PlanCard({ plan, price, best, upsell }: { plan: Plan; price: number; best?: boolean; upsell?: boolean }) {
  const { c, shadow } = useTheme();
  return (
    <View
      style={[
        { padding: space.lg, borderRadius: radius.lg, backgroundColor: best ? c.successSoft : c.surface, borderWidth: upsell ? 1.5 : 0, borderStyle: 'dashed', borderColor: c.border, gap: space.sm },
        best ? null : shadow('card'),
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Txt v="footnote" color={best ? c.success : c.textSecondary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
          {best ? t('deals.bestForYou') : upsell ? t('deals.withMoreClubs') : t('deals.alternative')}
        </Txt>
        <Txt v="footnote" color={c.textSecondary}>
          {t('deals.save', { amount: fmt(plan.saving), pct: Math.round(plan.savingPct) })}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Txt v="display" color={best ? c.success : c.textPrimary} style={{ fontVariant: ['tabular-nums'] }}>
          {fmt(plan.finalPrice)}
        </Txt>
        <Txt v="footnote" color={c.textTertiary} style={{ textDecorationLine: 'line-through' }}>
          {fmt(price)}
        </Txt>
      </View>
      {plan.steps.map((s, i) => (
        <View key={s.offer.id} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
          <Txt v="callout" color={c.textSecondary}>
            {plan.steps.length > 1 ? `${i + 1}.` : '•'}
          </Txt>
          <Txt v="callout" style={{ flex: 1 }}>
            {s.offer.label}
            {!s.offer.owned ? ` (${t('deals.notYours')})` : ''}
          </Txt>
          <Txt v="callout" color={c.success} style={{ fontVariant: ['tabular-nums'] }}>
            {ltr(`−${fmt(s.saving)}`)}
          </Txt>
        </View>
      ))}
      {plan.offers.some((o) => o.payWith) ? (
        <Txt v="footnote" color={c.textSecondary}>
          💳 {t('deals.payWith', { club: plan.offers.find((o) => o.payWith)!.label.split(' · ')[0] })}
        </Txt>
      ) : null}
    </View>
  );
}

export function BenefitRow({ b, club, owned, last }: { b: Benefit; club?: Club; owned: boolean; last?: boolean }) {
  const { c } = useTheme();
  const offer: Pick<Offer, 'kind' | 'value'> = { kind: b.discount_kind, value: b.value };
  return (
    <Pressable onPress={() => router.push({ pathname: '/benefit/[id]', params: { id: b.id } })} style={({ pressed }) => ({ opacity: pressed ? 0.6 : owned ? 1 : 0.55 })}>
      <View style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.md, alignItems: 'center' }}>
        <View style={{ width: 52, height: 44, borderRadius: radius.md, backgroundColor: (club?.color ?? '#9C95A0') + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="headline" color={club?.color ?? c.textPrimary} numberOfLines={1}>
            {headline(offer as Offer)}
          </Txt>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ClubDot club={club} size={8} />
            <Txt v="footnote" color={c.textSecondary} numberOfLines={1} style={{ flexShrink: 1 }}>
              {club?.name_he ?? b.club_slug}
              {owned ? ` · ${t('deals.yours')}` : ''}
              {b.created_by ? ` · ${t('userBenefit.mine')}` : ''}
            </Txt>
          </View>
          <Txt v="callout" numberOfLines={2}>
            {b.title}
          </Txt>
          {b.conditions.length || b.no_stacking ? (
            <Txt v="caption" color={c.textTertiary} numberOfLines={1}>
              {[b.no_stacking ? t('deals.noStacking') : null, ...b.conditions].filter(Boolean).slice(0, 2).join(' · ')}
            </Txt>
          ) : null}
        </View>
        <Icon name="chevron.forward" size={13} color={c.textTertiary} />
      </View>
      {!last ? <View style={{ height: 1, backgroundColor: c.border }} /> : null}
    </Pressable>
  );
}

/** Price input + best plans + all benefits for a store. */
export function DealsPanel({ deals, initialPrice, initialChannel = 'online' }: { deals: StoreDeals; initialPrice?: number | null; initialChannel?: Channel }) {
  const { c } = useTheme();
  const { clubs, myClubs } = useStore();
  const [priceText, setPriceText] = useState(initialPrice ? String(initialPrice) : '');
  // The price may arrive after opening (read from the page in the background) — fill it if still empty.
  const [seenPrice, setSeenPrice] = useState(initialPrice);
  if (initialPrice !== seenPrice) {
    setSeenPrice(initialPrice);
    if (!priceText && initialPrice) setPriceText(String(initialPrice));
  }
  const [channel, setChannel] = useState<Channel>(initialChannel);
  const price = Number(priceText.replace(/[^\d.]/g, '')) || 0;
  const byClub = useMemo(() => new Map(clubs.map((x) => [x.slug, x])), [clubs]);

  const mine = useMemo(() => (price ? bestPlans(price, deals.offers, { channel, onlyOwned: true }) : []), [price, deals.offers, channel]);
  const all = useMemo(() => (price ? bestPlans(price, deals.offers, { channel, onlyOwned: false, limit: 1 }) : []), [price, deals.offers, channel]);
  const upsell = all[0] && (!mine[0] || all[0].finalPrice < mine[0].finalPrice - 0.5) && all[0].offers.some((o) => !o.owned) ? all[0] : null;

  const sorted = useMemo(
    () => [...deals.benefits].sort((a, b) => Number(myClubs.has(b.club_slug)) - Number(myClubs.has(a.club_slug)) || (b.value ?? 0) - (a.value ?? 0)),
    [deals.benefits, myClubs],
  );

  if (deals.loading) return <ActivityIndicator color={c.primary} style={{ marginVertical: space.xl }} />;
  if (!deals.store) return null;

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Input value={priceText} onChangeText={setPriceText} placeholder={t('deals.pricePlaceholder')} keyboardType="decimal-pad" style={[ltrText, { fontSize: 18 }]} />
        </View>
        <Chip label={t('deals.online')} selected={channel === 'online'} onPress={() => setChannel('online')} />
        <Chip label={t('deals.inStore')} selected={channel === 'store'} onPress={() => setChannel('store')} />
      </View>

      {price ? (
        mine.length ? (
          <>
            <PlanCard plan={mine[0]} price={price} best />
            {mine.slice(1).map((p, i) => (
              <PlanCard key={i} plan={p} price={price} />
            ))}
          </>
        ) : (
          <View style={{ padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surfaceAlt }}>
            <Txt v="callout" color={c.textSecondary}>
              {myClubs.size ? t('deals.noneOwned') : t('deals.addClubsFirst')}
            </Txt>
          </View>
        )
      ) : (
        <Txt v="footnote" color={c.textSecondary}>
          {t('deals.enterPrice')}
        </Txt>
      )}
      {upsell ? <PlanCard plan={upsell} price={price} upsell /> : null}

      {!myClubs.size ? (
        <Press onPress={() => router.push('/clubs')} style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.primarySoft, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text style={{ fontSize: 20 }}>💳</Text>
          <Txt v="callout" color={c.primary} style={{ flex: 1, fontFamily: 'Rubik_600SemiBold' }}>
            {t('deals.pickClubs')}
          </Txt>
        </Press>
      ) : null}

      {sorted.length ? (
        <View>
          <Txt v="headline" style={{ marginTop: space.md }}>
            {t('deals.allAt', { store: ltr(deals.store.name_he), n: sorted.length })}
          </Txt>
          {sorted.map((b, i) => (
            <BenefitRow key={b.id} b={b} club={byClub.get(b.club_slug)} owned={myClubs.has(b.club_slug)} last={i === sorted.length - 1} />
          ))}
        </View>
      ) : (
        <Txt v="footnote" color={c.textSecondary}>
          {t('deals.noneAtStore')}
        </Txt>
      )}
      {deals.coupons.length ? (
        <Txt v="footnote" color={c.textSecondary}>
          🏷️ {tn('deals.yourCoupons', deals.coupons.length)}
        </Txt>
      ) : null}
      <Press
        onPress={() => router.push({ pathname: '/benefit-new', params: { store: deals.store!.id, storeName: deals.store!.name_he } })}
        style={{ paddingVertical: space.md }}>
        <Txt v="callout" color={c.primary}>
          ＋ {t('userBenefit.add')}
        </Txt>
      </Press>
      <Txt v="caption" color={c.textTertiary}>
        {t('deals.disclaimer')}
      </Txt>
    </View>
  );
}

/** Compact section for an item: shown only when the link's shop is known. */
export function ItemDeals({ domain, url, text, price, storeHint }: { domain: string | null; url?: string | null; text: string | null; price: number | null | undefined; storeHint?: string | null }) {
  const { c } = useTheme();
  // Refetch after returning from "add a benefit".
  const [reload, setReload] = useState(0);
  useFocusEffect(useCallback(() => setReload((r) => r + 1), []));
  const deals = useStoreDeals({ domain, url, text, reload });
  if (deals.loading) return null;
  if (!deals.store || (!deals.benefits.length && !deals.coupons.length)) {
    // Unknown store (or nothing yet): say so, and offer search / adding a benefit she knows.
    const name = deals.store?.name_he || storeHint || domain || '';
    return (
      <View style={{ marginTop: space.xl, padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surfaceAlt, gap: space.sm }}>
        <Txt v="headline">💰 {t('deals.noneTitle')}</Txt>
        <Txt v="footnote" color={c.textSecondary}>
          {t('deals.noneForStore', { store: ltr(name) })}
        </Txt>
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' }}>
          <Chip label={t('deals.searchStore')} onPress={() => router.push({ pathname: '/stores', params: { q: storeHint || '' } })} />
          <Chip
            label={`＋ ${t('userBenefit.title')}`}
            onPress={() =>
              router.push({
                pathname: '/benefit-new',
                params: deals.store ? { store: deals.store.id, storeName: deals.store.name_he, domain: domain ?? '' } : { storeName: storeHint || '', domain: domain ?? '' },
              })
            }
          />
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginTop: space.xl, gap: space.md }}>
      <Pressable onPress={() => router.push({ pathname: '/store/[id]', params: { id: deals.store!.id } })} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt v="title2">💰 {t('deals.title', { store: ltr(deals.store.name_he) })}</Txt>
        <Icon name="chevron.forward" size={14} color={c.textTertiary} />
      </Pressable>
      <DealsPanel deals={deals} initialPrice={price} />
    </View>
  );
}
