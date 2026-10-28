// HOT (telecom) — public "הטבות רק ללקוחות HOT" page on hot.net.il (server-rendered Umbraco HTML).
// Only a handful of perks (mostly HOT's own services + HOT Cinema 1+1). Redemption is via the logged-in
// selfservice area; this collector reads only the public marketing page.
// NOTE: www.hot.co.il ("הוט מועדון צרכנות") is a DIFFERENT club (labor-union consumer club, Isracard) — see hot-consumer-club.mjs.
import { get } from '../lib.mjs';

export const club = 'hot';
// Blocks GitHub's US runners; refresh from an Israeli network (npm run benefits:local).
export const cloudOk = false;
const URL_ = 'https://www.hot.net.il/heb/info/customer-benefits/';

const dec = (s) => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x));
const strip = (s) =>
  dec(String(s ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n+/g, '\n').trim();

// Perk → store (only HOT Cinema is a third-party store; the rest are HOT services).
const STORES = [
  [/cinema|קולנוע/i, 'HOT Cinema', 'hotcinema.co.il', /CINEMA/i],
  [/energy|חשמל/i, 'HOT energy', 'hot.net.il', /energy/i],
  [/hot play/i, 'HOT play', 'hot.net.il', /play/i],
  [/hbo/i, 'HBO Max', 'hot.net.il', /HBO/i],
  [/דירה/, 'HOT', 'hot.net.il', /דירה/],
];

export async function collect() {
  const h = await get(URL_);
  const main = h.slice(h.indexOf('<h1'), h.indexOf('<footer'));
  // Fine print: "<strong>הטבת X </strong>- text"
  const notes = [...main.matchAll(/<p(?:\s[^>]*)?>\s*<strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/p>/g)].map((m) => ({ head: strip(m[1]), text: strip(m[2]).replace(/^[-–]\s*/, '') }));
  const out = [];
  for (const m of main.matchAll(/<li class="swiper-slide">([\s\S]*?)<\/li>\s*(?=<li class="swiper-slide">|<\/ul>)/g)) {
    const c = m[1];
    const alt = dec((c.match(/<img alt="([^"]*)"/) || [])[1] || '');
    const head = strip((c.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1]);
    const ps = [...c.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map((p) => strip(p[1].replace(/<a [\s\S]*?<\/a>/g, ''))).filter((t) => t && !/^להורדת/.test(t));
    const link = (c.match(/<a class="button[^"]*" href="([^"]+)"/) || [])[1];
    const text = `${alt} ${head} ${ps.join(' ')}`;
    const st = STORES.find(([re]) => re.test(text));
    const note = st ? notes.find((n) => st[3].test(n.head)) : null;
    out.push({
      source_id: alt || head,
      title: [head, ps.join(' ')].filter(Boolean).join(' — ').replace(/\s+/g, ' '),
      description: ps.join('\n'),
      terms: [note ? `${note.head} – ${note.text}` : '', 'הטבה ללקוחות HOT בלבד; המימוש באזור האישי'].filter(Boolean).join('\n'),
      source_url: link && /^https?:/.test(link) && !/selfservice/.test(link) ? link : link?.startsWith('/') ? `https://www.hot.net.il${link}` : URL_,
      store_name: st?.[1] ?? 'HOT',
      store_name_en: st?.[1] ?? 'HOT',
      store_domain: st?.[2] ?? 'hot.net.il',
      valid_until: null,
    });
  }
  return out;
}
