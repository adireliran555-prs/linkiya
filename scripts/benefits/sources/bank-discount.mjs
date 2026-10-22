// Discount Bank: "מפתח דיסקונט" participating businesses — one public Umbraco page, an FAQ-style accordion
// (one <h3 class="question-heading"> per merchant + an answer block with the % and fine print).
// The bank's other /private/benefits/* pages are account-fee perks, not merchant deals.
import { get } from '../lib.mjs';

export const club = 'bank-discount';
const URL_ = 'https://www.discountbank.co.il/private/credit-cards/discount-key/discount_key-participating_businesses/';

const dec = (s) =>
  String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (h) =>
  dec(String(h ?? '').replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n+/g, '\n').trim();
const SKIP_HOST = /(^|\.)(discountbank\.co\.il|facebook\.com|instagram\.com|wa\.me|bit\.ly|linktr\.ee|google\.com|waze\.com|youtube\.com)$/;
const shopDomain = (hrefs) => {
  for (const h of hrefs) {
    try {
      const host = new URL(h).hostname.toLowerCase().replace(/^www\./, '');
      if (!SKIP_HOST.test(host)) return host;
    } catch {}
  }
  return null;
};

export async function collect() {
  const html = await get(URL_);
  const out = [];
  const re = /<span class="question-text">([\s\S]*?)<\/span>[\s\S]*?id="question-(\d+)"[\s\S]*?<div class="answer[^"]*">([\s\S]*?)<\/div>\s*<\/div>\s*(?=<div class="question|<\/div>)/g;
  for (const [, head, id, body] of html.matchAll(re)) {
    const h = strip(head);
    const m = h.match(/^(.*?)\s*\[(.*?)\]\s*$/);
    const store = (m ? m[1] : h).trim();
    const category = m?.[2]?.trim() || null;
    const text = strip(body).replace(/\s*לאתר[^\n]*>\s*$/gm, '').trim();
    const lines = text.split('\n').filter(Boolean);
    const offer = lines.find((l) => /%|₪|הנחה/.test(l)) ?? lines[0] ?? '';
    const rest = lines.filter((l) => l !== offer).join('\n');
    const hrefs = [...body.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((x) => dec(x[1]));
    out.push({
      source_id: `key-${id}`,
      title: `${store} — ${offer}`.slice(0, 300),
      description: category,
      terms: [rest, 'ההנחה למחזיקי כרטיס מפתח דיסקונט, בכפוף לתנאי בית העסק'].filter(Boolean).join('\n'),
      source_url: URL_,
      store_name: store,
      store_name_en: null,
      store_domain: shopDomain(hrefs),
      valid_until: null,
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect();
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 2));
}
