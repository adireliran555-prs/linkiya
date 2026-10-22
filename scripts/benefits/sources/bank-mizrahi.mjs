// Mizrahi Tefahot: "מועדון הכרטיס" (cards issued via Max for Mizrahi customers) — public Umbraco site under
// mizrahi-tefahot.co.il. Three lobbies list every live deal as <a class="hatava…"> tiles (name + short desc);
// each tile links to a detail page with the full text and a "הבהרות" fine-print block.
// robots.txt: Allow / ; Disallow *? and /login/ — we only fetch clean paths.
import { get } from '../lib.mjs';

export const club = 'bank-mizrahi';
const HOST = 'https://www.mizrahi-tefahot.co.il';
const LOBBIES = [
  ['hacartis', '/hacartis/all/'], // private cardholders
  ['business', '/businesscard/all-business/'], // business cards
  ['mortgage', '/mortgagescard/all/'], // mortgage-holder club
];
// Cap on detail-page fetches (env override for polite test runs).
const MAX_DETAIL = Number(process.env.BENEFITS_MAX_DETAIL ?? Infinity);

const dec = (s) =>
  String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (h) =>
  dec(String(h ?? '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<br\s*\/?>|<\/(p|li|div|h\d|ul)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n+/g, '\n').trim();
const SKIP_HOST = /(^|\.)(mizrahi-tefahot\.co\.il|max\.co\.il|facebook\.com|instagram\.com|wa\.me|bit\.ly|linktr\.ee|google\.com|waze\.com|youtube\.com|apple\.com|sng\.link|onelink\.me|app\.link|page\.link)$/;
const shopDomain = (html) => {
  for (const [, h] of String(html).matchAll(/href="(https?:\/\/[^"]+)"/g)) {
    try {
      const host = new URL(dec(h)).hostname.toLowerCase().replace(/^www\./, '');
      if (!SKIP_HOST.test(host)) return host;
    } catch {}
  }
  return null;
};
// "תוקף …: 14.5.25 עד 31.12.26" / "בתוקף עד 31.12.2026"
const untilOf = (t) => {
  const m = String(t).match(/(?:עד|בתוקף עד|עד ליום|ועד)\s*(?:ה-?|ל-?)?(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

async function lobby(path) {
  const html = await get(HOST + path, { delay: 800 });
  const items = new Map();
  for (const [, href, attrs, body] of html.matchAll(/<a class="hatava[^"]*" href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)) {
    if (!/^\/[^/]+\/[^/]+\/[^/]+\/$/.test(href)) continue; // /<club>/<category>/<slug>/
    // "hot" tiles: <div class="name">; regular tiles: <h4 class="name"><span class="hidden-mobile">.
    const nameHtml = body.match(/class="name">([\s\S]*?)<\/(?:div|h4)>/)?.[1] ?? '';
    const name = strip(nameHtml.match(/class="hidden-mobile">([\s\S]*?)<\/span>/)?.[1] ?? nameHtml);
    // Business tiles have no desc div — the offer is only in the title/aria-label ("למימוש ההטבה - …").
    const label = strip(attrs.match(/(?:title|aria-label)="([^"]*)"/)?.[1]).replace(/^למימוש ההטבה\s*-\s*/, '');
    const desc = strip(body.match(/<div class="desc(?: hidden-mobile)?">([\s\S]*?)<\/div>/)?.[1]) || label;
    if (!name && !desc) continue;
    items.set(href, { href, name, desc, coupon: /coupon-code/.test(body) });
  }
  return [...items.values()];
}

async function detail(href) {
  const html = await get(HOST + href, { delay: 800 }).catch(() => null);
  if (!html) return null;
  const box = html.match(/<div class=["']mizRteditor["']>([\s\S]*?)<div class="kod-results"/)?.[1] ?? '';
  const text = strip(box);
  const [body, fine = ''] = text.split(/\nהבהרות\n/);
  return { body: body.trim(), fine: fine.trim(), domain: shopDomain(box) };
}

export async function collect() {
  const out = new Map();
  let fetched = 0;
  for (const [tag, path] of LOBBIES) {
    const items = await lobby(path).catch((e) => (console.warn(`[mizrahi] ${path}: ${e.message}`), []));
    for (const it of items) {
      const sid = `${tag}:${it.href.split('/').filter(Boolean).slice(1).join('/')}`;
      if (out.has(sid)) continue;
      const d = fetched < MAX_DETAIL ? (fetched++, await detail(it.href)) : null;
      out.set(sid, {
        source_id: sid,
        title: [it.name, it.desc].filter(Boolean).join(' — ').slice(0, 300),
        description: d?.body || it.desc || null,
        terms: [d?.fine, it.coupon ? 'ההטבה באמצעות קוד הטבה' : null].filter(Boolean).join('\n') || null,
        source_url: HOST + it.href,
        store_name: it.name || null,
        store_name_en: /^[\x20-\x7e]+$/.test(it.name ?? '') ? it.name : null,
        store_domain: d?.domain ?? null,
        valid_until: untilOf(d?.fine ?? ''),
      });
    }
  }
  return [...out.values()];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect();
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 2));
}
