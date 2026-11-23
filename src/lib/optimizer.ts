// Finds the cheapest way to buy at a store given the user's club benefits and saved coupons.
// Pure and deterministic: the fine print was already turned into rules at ingest time.

export type Channel = 'online' | 'store' | 'both';

export type Offer = {
  id: string;
  source: 'club' | 'coupon';
  clubSlug?: string | null;
  label: string; // "חבר · 10% הנחה"
  kind: 'percent' | 'amount' | 'fixed_price' | 'points' | 'gift' | 'other';
  value: number | null;
  min?: number | null;
  cap?: number | null;
  channel: Channel;
  payWith?: string | null; // club whose card must be used to pay
  noStack?: boolean; // "אין כפל מבצעים"
  isCode?: boolean; // needs a coupon code at checkout (one code per order)
  owned: boolean; // the user has this club / saved this coupon
};

export type Step = { offer: Offer; saving: number };
export type Plan = { offers: Offer[]; steps: Step[]; finalPrice: number; saving: number; savingPct: number };

// fixed_price deals ("a meal for ₪15") are product-specific, so they're listed but not calculated.
const monetary = (o: Offer) => (o.kind === 'percent' || o.kind === 'amount') && o.value != null && o.value > 0;

export function channelOk(o: Offer, ch: Channel) {
  return ch === 'both' || o.channel === 'both' || o.channel === ch;
}

export function compatible(a: Offer, b: Offer): boolean {
  if (a.noStack || b.noStack) return false;
  if (a.kind === 'fixed_price' || b.kind === 'fixed_price') return false;
  if (a.clubSlug && a.clubSlug === b.clubSlug) return false;
  if (a.payWith && b.payWith && a.payWith !== b.payWith) return false;
  if (a.isCode && b.isCode) return false;
  if ((a.channel === 'online' && b.channel === 'store') || (a.channel === 'store' && b.channel === 'online')) return false;
  return true;
}

/** Apply a set of offers to a price: fixed price first, then % (largest first), then ₪ amounts. */
export function applyOffers(price: number, offers: Offer[]): { finalPrice: number; steps: Step[] } | null {
  for (const o of offers) if (o.min && price < o.min) return null;
  const order = { fixed_price: 0, percent: 1, amount: 2 } as Record<string, number>;
  const sorted = [...offers].sort((a, b) => order[a.kind] - order[b.kind] || (b.value ?? 0) - (a.value ?? 0));
  let p = price;
  const steps: Step[] = [];
  for (const o of sorted) {
    let saving = 0;
    if (o.kind === 'fixed_price') saving = Math.max(0, p - (o.value ?? p));
    else if (o.kind === 'percent') saving = (p * Math.min(o.value ?? 0, 100)) / 100;
    else if (o.kind === 'amount') saving = Math.min(o.value ?? 0, p);
    if (o.cap != null) saving = Math.min(saving, o.cap);
    saving = Math.round(Math.min(saving, p) * 100) / 100;
    if (saving <= 0) return null;
    p -= saving;
    steps.push({ offer: o, saving });
  }
  return { finalPrice: Math.round(p * 100) / 100, steps };
}

function subsets<T>(arr: T[], maxSize: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, cur: T[]) => {
    if (cur.length) out.push([...cur]);
    if (cur.length === maxSize) return;
    for (let i = start; i < arr.length; i++) {
      cur.push(arr[i]);
      rec(i + 1, cur);
      cur.pop();
    }
  };
  rec(0, []);
  return out;
}

/**
 * Best plans for `price`, cheapest first. Only mutually compatible offers are combined.
 * `onlyOwned` restricts to clubs/coupons the user has.
 */
export function bestPlans(price: number, offers: Offer[], opts: { channel: Channel; onlyOwned: boolean; limit?: number }): Plan[] {
  const pool = offers
    .filter((o) => monetary(o) && channelOk(o, opts.channel) && (!opts.onlyOwned || o.owned))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, 14); // keeps enumeration small
  const plans: Plan[] = [];
  for (const set of subsets(pool, 3)) {
    let ok = true;
    for (let i = 0; i < set.length && ok; i++) for (let j = i + 1; j < set.length && ok; j++) ok = compatible(set[i], set[j]);
    if (!ok) continue;
    const r = applyOffers(price, set);
    if (!r) continue;
    const saving = Math.round((price - r.finalPrice) * 100) / 100;
    plans.push({ offers: set, steps: r.steps, finalPrice: r.finalPrice, saving, savingPct: price ? (saving / price) * 100 : 0 });
  }
  plans.sort((a, b) => a.finalPrice - b.finalPrice || a.offers.length - b.offers.length);
  // Drop plans that are just a worse subset of a better one with the same result.
  const seen = new Set<string>();
  const out: Plan[] = [];
  for (const p of plans) {
    const key = p.finalPrice.toFixed(2);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= (opts.limit ?? 3)) break;
  }
  return out;
}

/** Rough ranking value when no price is known: % or ₪ as-is. */
export function headline(o: Offer): string {
  if (o.kind === 'percent' && o.value) return `${o.value}%`;
  if (o.kind === 'amount' && o.value) return `${o.value} ₪`;
  if (o.kind === 'fixed_price' && o.value) return `${o.value} ₪`;
  if (o.kind === 'points') return 'נקודות';
  if (o.kind === 'gift') return 'מתנה';
  return 'הטבה';
}
