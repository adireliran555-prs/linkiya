import { platformOf } from './links';
import { supabase } from './supabase';

export type LinkMeta = { title?: string; description?: string; image?: string; site_name?: string; url?: string; domain?: string; price?: number; currency?: string };

// Many shops (and Meta) block cloud IPs, so previews are scraped on the phone first and the
// server just stores the image. Meta only serves OpenGraph tags to its own crawler UA.
const CRAWLER_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const BROWSER_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function extractPrice(html: string): { price?: number; currency?: string } {
  const num = (s?: string) => {
    if (!s) return undefined;
    const n = Number(s.replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
    return Number.isFinite(n) && n > 0 && n < 1_000_000 ? n : undefined;
  };
  let price = num(metaTag(html, ['product:price:amount', 'og:price:amount']));
  let currency = metaTag(html, ['product:price:currency', 'og:price:currency']);
  if (!price) {
    const m = html.match(/"price"\s*:\s*"?([\d.,]+)"?/) ?? html.match(/itemprop=["']price["'][^>]*content=["']([\d.,]+)/i);
    price = num(m?.[1]);
    currency ??= html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/)?.[1];
  }
  return price ? { price, currency: currency ?? 'ILS' } : {};
}

function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .trim();
}

function metaTag(html: string, keys: string[]) {
  for (const key of keys) {
    const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i'));
    const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, 'i'));
    const v = a?.[1] ?? b?.[1];
    if (v) return decode(v);
  }
}

// `Name on Instagram: "caption"` → caption, with `Name` as the site label.
function tidyInstagram(m: LinkMeta): LinkMeta {
  const t = m.title ?? '';
  const match = t.match(/^(.*?) on Instagram: ["“](.*)["”]\s*$/s) ?? t.match(/^(.*?) ב-?Instagram: ["“](.*)["”]\s*$/s);
  if (match) return { ...m, title: match[2].trim() || match[1], site_name: match[1] };
  if (/^Instagram$/i.test(t)) return { ...m, title: undefined };
  return m;
}

async function scrapeOnDevice(url: string): Promise<LinkMeta | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const p = platformOf(url);
    const ua = p === 'instagram' || p === 'facebook' ? CRAWLER_UA : BROWSER_UA;
    const res = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': 'he-IL,he;q=0.9' }, signal: ctrl.signal });
    if (/accounts\/login/.test(res.url)) return null;
    const html = (await res.text()).slice(0, 1_500_000);
    let meta: LinkMeta = {
      title: metaTag(html, ['og:title', 'twitter:title']),
      description: metaTag(html, ['og:description', 'description']),
      image: metaTag(html, ['og:image', 'twitter:image']),
      site_name: metaTag(html, ['og:site_name']),
      ...extractPrice(html),
    };
    if (platformOf(url) === 'instagram') meta = tidyInstagram(meta);
    return meta.title || meta.image ? meta : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch a preview without saving (for the save screen). */
export async function previewLink(url: string): Promise<LinkMeta | null> {
  const p = platformOf(url);
  // YouTube/TikTok use oEmbed on the server; everything else is tried from the phone first.
  if (p !== 'youtube' && p !== 'tiktok') {
    const local = await scrapeOnDevice(url);
    if (local) return local;
  }
  const { data, error } = await supabase.functions.invoke('unfurl', { body: { url } });
  if (error || !data) return null;
  return data as LinkMeta;
}

/** Fetch metadata and write it onto an item (server persists the thumbnail). */
export async function enrichItem(itemId: string, url: string, known?: LinkMeta | null) {
  let meta = known ?? null;
  const p = platformOf(url);
  if (!meta && p !== 'youtube' && p !== 'tiktok') meta = await scrapeOnDevice(url);
  const { data, error } = await supabase.functions.invoke('unfurl', { body: { url, item_id: itemId, meta } });
  if (error) throw error;
  return data as LinkMeta;
}
