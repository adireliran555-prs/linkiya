// Harel: no public customer benefits catalog. The only public third-party store discounts are the
// travel-insurance "אקסטרה הטבות" pages under /insurance/travel/benefits/ (listed in the public sitemap).
// "זמן הראל" (60+ pension club) is an external login-only site; digital.harel-group.co.il robots.txt
// disallows all crawlers — not touched. www robots.txt disallows /*? (query strings) — we use none.
import { get } from '../lib.mjs';

export const club = 'harel';

const ent = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const strip = (s) => ent(String(s ?? '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[​\s]+/g, ' ').trim();

// Store name per benefit page slug (the page text names the partner; we fall back to the page H1).
const STORES = { esim: { he: 'פייקול', en: 'Paycall' } };

export async function collect() {
  const sm = await get('https://www.harel-group.co.il/sitemap.xml', { delay: 800 });
  const urls = [...new Set([...sm.matchAll(/<loc>([^<]*\/insurance\/travel\/benefits\/[^<]+)<\/loc>/g)].map((m) => m[1].replace(/\/$/, '')))]
    .filter((u) => !/download-app/.test(u)); // app page = Harel's own perks, not a store discount
  const out = [];
  for (const url of urls) {
    const h = await get(url, { delay: 1000 }).catch(() => '');
    if (!h) continue;
    const body = h.slice(Math.max(0, h.indexOf('<h1')));
    const text = strip(body);
    const slug = url.split('/').pop();
    // Offer sentence = first sentence with a % discount.
    const hits = [...text.matchAll(/[^.:!?,]{0,120}\d{1,2}%\s*הנחה\*?[^.:!?]{0,100}/g)].map((m) => m[0].replace(/\*/g, '').trim());
    const pref = hits.find((x) => /קיבלתם|מקבלים|תקבלו/.test(x));
    const offer = pref ? pref.replace(/^.*?(קיבלתם|מקבלים|תקבלו)\s*/, '') : hits[0];
    if (!offer) continue;
    const terms = [...new Set([...text.matchAll(/חשוב לדעת[^]*?(?=נסיעה טובה|$)/g)].map((m) => m[0].trim()))][0] || '';
    const desc = ent((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
    const store = STORES[slug] || {};
    out.push({
      source_id: `travel:${slug}`,
      title: `${store.he ? `${store.he}: ` : ''}${offer.replace(/\s*(כבר יש לכם|לרכישת ביטוח|מה זה).*$/, '')}`.slice(0, 250),
      description: desc,
      terms: [terms.slice(0, 1500), 'למבוטחי ביטוח נסיעות לחו"ל של הראל; מימוש באפליקציית הראל חו"ל'].filter(Boolean).join('\n'),
      source_url: url,
      store_name: store.he || strip((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || ''),
      store_name_en: store.en || null,
      store_domain: null,
      valid_until: null,
    });
  }
  return out;
}
