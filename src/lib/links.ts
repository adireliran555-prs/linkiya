export type ItemType = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'web' | 'coupon' | 'note';

const URL_RE = /https?:\/\/[^\s<>"'״׳]+/gi;
const TRAILING = /[.,;:!?)\]}"'»…]+$/;

export function extractUrls(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const u = m[0].replace(TRAILING, '');
    if (isUrl(u)) out.push(u);
  }
  return out;
}

export function isUrl(s: string) {
  try {
    const u = new URL(s.trim());
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

// Allow "instagram.com/p/x" typed without a scheme.
export function coerceUrl(s: string): string | null {
  const v = s.trim();
  if (isUrl(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v) && isUrl(`https://${v}`)) return `https://${v}`;
  return null;
}

const TRACKING = /^(utm_\w+|igsh|igshid|fbclid|si|mibextid|rdid|share_url|_r|_t|ref|ref_src|feature)$/i;

// Strip share-tracking params so the same post shared twice is recognised as a duplicate.
export function cleanUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.hash = '';
    let s = u.toString();
    if (s.endsWith('?')) s = s.slice(0, -1);
    return s;
  } catch {
    return url;
  }
}

export function domainOf(url?: string | null): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^(www|m|mobile|l)\./, '');
  } catch {
    return '';
  }
}

export function platformOf(url?: string | null): ItemType {
  const d = domainOf(url);
  if (/(^|\.)instagram\.com$|(^|\.)instagr\.am$/.test(d)) return 'instagram';
  if (/(^|\.)facebook\.com$|(^|\.)fb\.watch$|(^|\.)fb\.com$|(^|\.)fb\.me$/.test(d)) return 'facebook';
  if (/(^|\.)tiktok\.com$/.test(d)) return 'tiktok';
  if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(d)) return 'youtube';
  return 'web';
}

export function faviconUrl(url?: string | null) {
  const d = domainOf(url);
  return d ? `https://www.google.com/s2/favicons?domain=${d}&sz=64` : undefined;
}

const KEYWORD = '(?:קוד(?:\\s*(?:קופון|הנחה))?|קופון|code|coupon|promo)';
const CODE = '["“”\'«]?([A-Z0-9][A-Z0-9_-]{2,19})';
// "קוד: SAVE20" / "קוד SAVE20" / "קוד הנחה לזארה: SAVE20"
const COUPON_PATTERNS = [new RegExp(`${KEYWORD}[^:：\\n]{0,25}[:：]\\s*${CODE}`, 'i'), new RegExp(`${KEYWORD}\\s*[-–]?\\s*${CODE}`, 'i')];

export function detectCoupon(text?: string | null): string | null {
  if (!text) return null;
  for (const re of COUPON_PATTERNS) {
    const code = text.match(re)?.[1];
    // Real codes contain letters (bare numbers are usually gate codes or years); skip plain words too.
    if (code && /[A-Z]/i.test(code) && (/\d/.test(code) || code === code.toUpperCase())) return code.toUpperCase();
  }
  return null;
}
