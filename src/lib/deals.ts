import { useEffect, useMemo, useState } from 'react';

import { daysLeft, normalize } from './format';
import { domainOf } from './links';
import type { Offer } from './optimizer';
import { useStore } from './store';
import { supabase, type Benefit, type Club, type Item, type Store } from './supabase';

export const CLUB_TYPE_LABEL: Record<Club['type'], string> = {
  credit_card: 'כרטיסי אשראי',
  consumer_club: 'מועדוני צרכנות',
  workers: 'ארגוני עובדים',
  army: 'צבא וביטחון',
  students: 'סטודנטים',
  telecom: 'תקשורת',
  bank: 'בנקים',
  insurance: 'ביטוח',
  retail: 'רשתות',
  other: 'אחר',
};

/** Stores matching a link — usually one; several when the same brand exists under a few names. */
export async function findStores(domain: string | null | undefined, text?: string | null, url?: string | null): Promise<Store[]> {
  // The path matters when a chain lives inside a sister brand's site (ace.co.il/autodepot).
  let path: string | null = null;
  try {
    path = url ? new URL(url).pathname : null;
  } catch {}
  const { data } = await supabase.rpc('match_store', { p_domain: domain ?? '', p_text: text ? normalize(text) : null, p_path: path });
  return (data as Store[] | null) ?? [];
}

export async function searchStores(q: string): Promise<Store[]> {
  const n = normalize(q);
  if (n.length < 2) return [];
  const { data } = await supabase
    .from('stores')
    .select('*')
    .or(`name_he.ilike.%${n.replace(/[%,()]/g, '')}%,name_en.ilike.%${n.replace(/[%,()]/g, '')}%`)
    .limit(30);
  return (data as Store[]) ?? [];
}

export function benefitOffer(b: Benefit, club: Club | undefined, owned: boolean): Offer {
  return {
    id: b.id,
    source: 'club',
    clubSlug: b.club_slug,
    label: `${club?.name_he ?? b.club_slug} · ${b.title}`,
    kind: b.discount_kind,
    value: b.value,
    min: b.min_purchase,
    cap: b.max_discount,
    channel: b.channel,
    payWith: b.pay_with_club_card ? b.club_slug : null,
    noStack: b.no_stacking,
    isCode: !!b.coupon_code,
    owned,
  };
}

/** The user's own saved coupons that belong to this store (by store name or link domain). */
export function couponsForStore(items: Item[], store: Store): Item[] {
  const names = [store.name_he, store.name_en ?? '', ...store.aliases].map((s) => normalize(s)).filter((s) => s.length >= 2);
  return items.filter((i) => {
    if (i.kind !== 'coupon' || !i.coupon_code) return false;
    if ((daysLeft(i.expires_on) ?? 0) < 0) return false;
    const d = domainOf(i.url);
    if (d && store.domains.some((x) => d === x || d.endsWith('.' + x))) return true;
    const s = normalize(i.coupon_store ?? '');
    return !!s && names.some((n) => s.includes(n) || n.includes(s));
  });
}

/** Parse "20% הנחה" / "50 ₪" from a saved coupon's description. */
export function couponOffer(i: Item): Offer {
  const d = `${i.description ?? ''} ${i.note ?? ''}`;
  const pct = d.match(/(\d{1,2})\s*%/);
  const min = d.match(/(?:מעל|בקנייה של|מינימום)\s*(\d{2,5})/);
  // "משלוח חינם מעל 199 ₪" — the 199 is a minimum purchase, not a discount.
  const nis = d.replace(/(?:מעל|בקנייה של|מינימום)\s*\d{2,5}\s*(?:₪|ש["״]?ח|שקל)?/g, ' ').match(/(\d{2,4})\s*(?:₪|ש["״]?ח|שקל)/);
  return {
    id: i.id,
    source: 'coupon',
    label: `קופון ${i.coupon_code}${i.description ? ` · ${i.description}` : ''}`,
    kind: pct ? 'percent' : nis ? 'amount' : 'other',
    value: pct ? Number(pct[1]) : nis ? Number(nis[1]) : null,
    min: min ? Number(min[1]) : null,
    channel: 'both',
    isCode: true,
    owned: true,
  };
}

export type StoreDeals = {
  loading: boolean;
  store: Store | null;
  benefits: Benefit[];
  offers: Offer[];
  coupons: Item[];
};

/** Everything needed to show deals for one store. Pass a store id, or a link to match. */
export function useStoreDeals(input: { storeId?: string; domain?: string | null; url?: string | null; text?: string | null; reload?: number }): StoreDeals {
  const { clubs, myClubs, items } = useStore();
  const [store, setStore] = useState<Store | null>(null);
  const [benefits, setBenefits] = useState<Benefit[]>([]);
  const [loading, setLoading] = useState(true);
  const key = `${input.storeId ?? ''}|${input.domain ?? ''}|${input.url ?? ''}|${input.text ?? ''}|${input.reload ?? 0}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let matches: Store[] = [];
      if (input.storeId) {
        const one = (await supabase.from('stores').select('*').eq('id', input.storeId).maybeSingle()).data as Store | null;
        matches = one ? [one] : [];
      } else matches = await findStores(input.domain, input.text, input.url);
      const s = matches[0] ?? null;
      let bs: Benefit[] = [];
      if (matches.length) {
        // Same brand saved under several names → show all their benefits together.
        const { data } = await supabase.from('benefits').select('*').in('store_id', matches.map((m) => m.id)).eq('active', true);
        bs = ((data as Benefit[]) ?? []).filter((b) => !b.valid_until || (daysLeft(b.valid_until) ?? 0) >= 0);
      }
      if (cancelled) return;
      setStore(s);
      setBenefits(bs);
      setLoading(false);
    })().catch(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const coupons = useMemo(() => (store ? couponsForStore(items, store) : []), [items, store]);
  const offers = useMemo(() => {
    const byClub = new Map(clubs.map((c) => [c.slug, c]));
    return [...benefits.map((b) => benefitOffer(b, byClub.get(b.club_slug), myClubs.has(b.club_slug))), ...coupons.map(couponOffer)];
  }, [benefits, coupons, clubs, myClubs]);

  return { loading, store, benefits, offers, coupons };
}
