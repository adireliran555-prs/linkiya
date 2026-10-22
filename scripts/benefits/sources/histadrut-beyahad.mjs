// Histadrut members: public benefits page (memberbenefits.histadrut.org.il, WordPress, robots allows all)
// + FRIENDS (friends-hist.co.il, the Histadrut's ticket site; robots allows all): show tickets at member prices.
// "ביחד בשבילך" catalog itself (hist.org.il) is login-only (SPA, API 401) — not touched.
import { get } from '../lib.mjs';

export const club = 'histadrut-beyahad';

const ent = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&amp;/g, '&');
const strip = (s) => ent(String(s ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const SKIP_DOMAIN = /histadrut\.org\.il|hist\.org\.il|onelink|whatsapp|facebook|instagram/;
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
const slug = (s) => s.replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 60);

// Title = the sentence that states the discount (falls back to the first sentence).
const pick = (t) => { const ss = t.split(/(?<=[.!?])\s+/); return ss.find((x) => /הנח|מוזל|מסובסד|במחיר/.test(x)) || ss[0]; };

async function memberBenefits() {
  const url = 'https://memberbenefits.histadrut.org.il/';
  const h = await get(url, { delay: 800 });
  const out = [];
  for (const c of h.split('<div class="logo-card').slice(1)) {
    const name = ent((c.match(/'box_name':\s*'([^']*)'/) || [])[1] || '').trim();
    const text = strip((c.match(/<span class="card-text">([\s\S]*?)<\/span>/) || [])[1] || '');
    const link = ent((c.match(/<a class="btn btn-primary" href="([^"]+)"/) || [])[1] || '');
    if (!name || !text) continue;
    if (/^(ביחד בשבילך|FRIENDS|עובדים בריא)$/i.test(name)) continue; // the club itself / app / FRIENDS shows are collected individually below
    // Keep only actual discounts/price benefits (the page also lists aid funds, legal-rights help etc.).
    if (!/הנח|מוזל|מחיר|חיסכון|חוסכ|מסובסד|הטב/.test(text)) continue;
    const d = host(link);
    out.push({
      source_id: `mb:${slug(name)}`,
      title: `${name} — ${pick(text)}`.slice(0, 250),
      description: text,
      terms: 'לחברי ההסתדרות בלבד',
      source_url: url,
      store_name: name,
      store_name_en: null,
      store_domain: d && !SKIP_DOMAIN.test(d) ? d : null,
      valid_until: null,
    });
  }
  // "שירותים נוספים" card: a <ul class="card-list"> of short items, each with an outbound link.
  for (const ul of h.split('<ul class="card-list">').slice(1)) {
    for (const li of ul.split('</ul>')[0].split('<li>').slice(1)) {
      const text = strip((li.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '');
      const link = ent((li.match(/href="([^"]+)"/) || [])[1] || '');
      const d = host(link);
      if (!text || !d || SKIP_DOMAIN.test(d) || !/הנח|מוזל|מחיר|הטב/.test(text)) continue;
      const name = text.split(/[,،]/)[0].trim().slice(0, 60);
      out.push({
        source_id: `mb:${slug(d)}`,
        title: `${name} — ${pick(text)}`.slice(0, 250),
        description: text,
        terms: 'לחברי ההסתדרות בלבד',
        source_url: url,
        store_name: name,
        store_name_en: null,
        store_domain: d,
        valid_until: null,
      });
    }
  }
  return out;
}

async function friendsShows() {
  const url = 'https://friends-hist.co.il/';
  const h = await get(url, { delay: 800 });
  const seen = new Map();
  for (const c of h.split('<div class="swiper-slide-content">').slice(1)) {
    const title = strip((c.match(/<div class="slider-title">([\s\S]*?)<\/div>/) || [])[1] || '');
    const member = (c.match(/price_item_caption">\s*<span>([^<]*)<\/span><span>([^<]*)<\/span>/) || []).slice(1).map(ent);
    const regular = (c.match(/class="price_item">\s*<span>([\s\S]*?)<\/span><span>([^<]*)<\/span>/) || []).slice(1).map(strip);
    const link = ent((c.match(/href="(https:\/\/friends-hist\.co\.il\/show\/[^"]+)"/) || [])[1] || '');
    if (!title || !link || !member.length) continue;
    const id = decodeURIComponent(link).replace(/\/$/, '').split('/').pop();
    if (seen.has(id)) continue;
    const num = (p) => (p || '').replace(/[^\d.]/g, '');
    const mp = num(member[1]);
    const rp = num(regular[1]);
    const from = /החל/.test(member[0]) ? 'החל מ-' : 'ב-';
    seen.set(id, {
      source_id: `friends:${id}`.slice(0, 120),
      title: `כרטיסים ל${title} ${from}${mp} ₪ לחברי ההסתדרות${rp ? ` (במקום ${rp} ₪)` : ""}`,
      description: `${member[0].trim()} ${mp} ₪${rp ? ` | ${regular[0].trim()} ${rp} ₪` : ""}`.replace(/\s+/g, " "),
      terms: 'מחיר לחברי ההסתדרות, בהזמנה באתר FRIENDS. הכרטיסים נשלחים ב-SMS.',
      source_url: link,
      store_name: 'FRIENDS – מופעים לחברי ההסתדרות',
      store_name_en: 'FRIENDS',
      store_domain: null,
      valid_until: null,
    });
  }
  return [...seen.values()];
}

export async function collect() {
  const a = await memberBenefits().catch((e) => (console.warn('[histadrut] memberbenefits failed', String(e)), []));
  const b = await friendsShows().catch((e) => (console.warn('[histadrut] friends failed', String(e)), []));
  return [...a, ...b];
}
