import { platformOf } from './links';
import { supabase } from './supabase';

export type LinkMeta = { title?: string; description?: string; image?: string; site_name?: string; url?: string; domain?: string };

// Meta platforms only serve OpenGraph tags to their own crawler UA, and they block cloud IPs,
// so Instagram/Facebook previews are scraped on the phone and the server just stores the image.
const CRAWLER_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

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
    const res = await fetch(url, { headers: { 'User-Agent': CRAWLER_UA, 'Accept-Language': 'he-IL,he;q=0.9' }, signal: ctrl.signal });
    if (/accounts\/login/.test(res.url)) return null;
    const html = (await res.text()).slice(0, 1_500_000);
    let meta: LinkMeta = {
      title: metaTag(html, ['og:title', 'twitter:title']),
      description: metaTag(html, ['og:description', 'description']),
      image: metaTag(html, ['og:image', 'twitter:image']),
      site_name: metaTag(html, ['og:site_name']),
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
  if (p === 'instagram' || p === 'facebook') {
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
  if (!meta && (p === 'instagram' || p === 'facebook')) meta = await scrapeOnDevice(url);
  const { data, error } = await supabase.functions.invoke('unfurl', { body: { url, item_id: itemId, meta } });
  if (error) throw error;
  return data as LinkMeta;
}
