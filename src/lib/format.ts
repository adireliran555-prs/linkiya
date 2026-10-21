import type { Item } from './supabase';
import { platformOf, type ItemType } from './links';
import { t } from './strings';

export function itemType(i: Pick<Item, 'kind' | 'url'>): ItemType {
  if (i.kind === 'coupon') return 'coupon';
  if (i.kind === 'note') return 'note';
  return platformOf(i.url);
}

export function itemTitle(i: Item): string {
  if (i.kind === 'coupon') return i.coupon_store || i.title || i.coupon_code || '';
  if (i.kind === 'note') return (i.note || '').split('\n')[0];
  return i.title || i.note?.split('\n')[0] || i.domain || i.url || '';
}

const MONTHS = ['בינואר', 'בפברואר', 'במרץ', 'באפריל', 'במאי', 'ביוני', 'ביולי', 'באוגוסט', 'בספטמבר', 'באוקטובר', 'בנובמבר', 'בדצמבר'];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function relativeDate(iso: string): string {
  const d = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
  if (days <= 0) return t('date.today');
  if (days === 1) return t('date.yesterday');
  if (days < 7) return `לפני ${days} ימים`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`;
}

export function shortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d}.${m}.${String(y).slice(2)}`;
}

/** Days until coupon expiry (0 = today, negative = expired), or null if no date. */
export function daysLeft(expires_on: string | null): number | null {
  if (!expires_on) return null;
  const [y, m, d] = expires_on.split('-').map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - startOfDay(new Date())) / 86400000);
}

export function expiryLabel(expires_on: string | null): { text: string; tone: 'warning' | 'danger' | 'neutral' } | null {
  const n = daysLeft(expires_on);
  if (n === null) return null;
  if (n < 0) return { text: t('coupon.expired'), tone: 'danger' };
  if (n === 0) return { text: t('coupon.expiresToday'), tone: 'warning' };
  if (n === 1) return { text: t('coupon.expiresTomorrow'), tone: 'warning' };
  if (n <= 3) return { text: t('coupon.expiresIn', { n }), tone: 'warning' };
  return { text: t('coupon.validUntil', { date: shortDate(expires_on!) }), tone: 'neutral' };
}

// Hebrew-aware normalisation for search: drop niqqud/punctuation, unify final letters.
const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '')
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[׳״'"`.,!?()\-_:;/\\|#@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Text direction for mixed Hebrew/English titles: RTL if a meaningful share of letters is Hebrew. */
export function dirOf(s?: string | null): 'rtl' | 'ltr' {
  const str = s ?? '';
  const he = (str.match(/[\u0590-\u05FF\u0600-\u06FF]/g) ?? []).length;
  const lat = (str.match(/[A-Za-z]/g) ?? []).length;
  return lat > 0 && he < lat * 0.4 ? 'ltr' : 'rtl';
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
