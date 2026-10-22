// Shufersal credit-card club ("הטבות כרטיס אשראי שופרסל") — shufersal4u.co.il (run by STYLE).
// Public: sitemap/benefits.php lists every benefit page; each ?page=Benefit&uuid=… page is server-rendered HTML.
// robots.txt: only Yandex disallowed; no crawl-delay. (www.shufersal.co.il itself asks Crawl-delay: 10 — not touched here.)
import { get } from '../lib.mjs';

export const club = 'shufersal';
const BASE = 'https://www.shufersal4u.co.il';

const ENT = { nbsp: ' ', quot: '"', amp: '&', lt: '<', gt: '>', ndash: '–', mdash: '—', bdquo: '„', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘', hellip: '…', shy: '' };
const decode = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const strip = (h) =>
  decode(
    String(h ?? '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
const pick = (h, re) => (h.match(re) || [])[1] ?? '';
const isoDate = (d, m, y) => `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
const SOCIAL = /facebook|instagram|tiktok|youtube|wa\.me|whatsapp|linktr|bit\.ly|shufersal|cal-online|style\.co\.il|google\.|waze/i;

function parse(h, url) {
  const name = strip(pick(h, /<h1 class="product-hero-title">([\s\S]*?)<\/h1>/));
  const descHtml = pick(h, /<div class="product-description">([\s\S]*?)<\/div>\s*(?:<div class="expiry-section"|<hr)/);
  const desc = strip(descHtml);
  // The bold lines at the top of the description carry the actual offer ("10% הנחה באתר…").
  const strongs = [...descHtml.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) => strip(m[1])).filter(Boolean);
  const offer = strongs.find((s) => /%|₪|ש"ח|הנח|מתנה|חינם|ב-?\d|1\+1|מחיר/.test(s)) || strip(pick(h, /<title>([\s\S]*?)<\/title>/));
  const important = strip(pick(h, /<span>חשוב לדעת<\/span>[\s\S]*?<div class="raw-html">([\s\S]*?)<\/div>/));
  const code = strip(pick(h, /<span class="show-code-value">([\s\S]*?)<\/span>/));
  const expiry = pick(h, /class="expiry-text">([^<]*)</);
  const until = expiry.match(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  const links = [...h.matchAll(/<a\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((t) => /benefit-link|benefit-bottom-link|social-button/.test(t))
    .map((t) => decode(pick(t, /href="([^"]+)"/)))
    .filter((u) => u && /^https?:/.test(u) && !SOCIAL.test(u));
  const dl = (k) => pick(h, new RegExp(`${k}:\\s*"?([^",\\n]*)"?,`)).trim();
  const brand = decode(dl('item_brand'));
  const kind = decode(dl('item_category'));
  const price = Number(dl('price')) || 0;
  const orig = Number(dl('original_price')) || 0;
  let title = offer && name && !offer.includes(name) ? `${offer} — ${name}` : offer || name;
  if (price > 0 && orig > price) {
    const what = /שובר/.test(kind + name) ? `שובר ${orig} ₪ ב-${price} ₪` : `${name}: ${price} ₪ במקום ${orig} ₪`;
    title = `${what} — ${brand || name}`;
  }
  title = title.replace(/\s*\|\s*שופרסל 4U\s*$/, '');
  const quota = strip(pick(h, /<div class="purchase-notes">([\s\S]*?)<\/div>/));
  return {
    source_id: url.match(/uuid=([^&]+)/)[1].toUpperCase(),
    title,
    description: desc,
    terms: [important, quota, code ? `קוד הטבה: ${code}` : '', 'בתשלום בכרטיס אשראי שופרסל'].filter(Boolean).join('\n'),
    source_url: url,
    store_name: brand || name.replace(/^(שובר|תו|כרטיס)\s*(דיגיטלי\s*)?(ל|ב)(רשת\s*)?/, '') || null,
    store_name_en: null,
    store_domain: links[0] ?? null,
    valid_until: until ? isoDate(until[1], until[2], until[3]) : null,
  };
}

export async function collect({ limit = Infinity } = {}) {
  const xml = await get(`${BASE}/sitemap/benefits.php`);
  const urls = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&')))].filter((u) => /page=Benefit/i.test(u));
  const out = [];
  for (const url of urls.slice(0, limit)) {
    const h = await get(url, { delay: 800 }).catch(() => null);
    if (!h || !/product-hero-title/.test(h)) continue; // expired benefits render an empty shell
    const b = parse(h, url);
    if (b.title) out.push(b);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect({ limit: Number(process.env.LIMIT) || Infinity });
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 1));
}
