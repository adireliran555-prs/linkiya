// Rami Levy club ("המועדון" — Rami Levy × Isracard credit-card holders): hamoadon.rami-levy.co.il.
// Public ASP.NET WebForms shop of discounted vouchers/tickets. Category pages (items?cat=N) show only ~12 items,
// so we walk every subcategory (items?subcat=X&Pcat=N), then each Itemdetails?item=ID for prices + fine print.
// robots.txt: none (404) on hamoadon.*; www.rami-levy.co.il robots allows /he/*.
// (moadon.rami-levy.co.il/atavot is an image-only flip-book of partner offers — not parseable without OCR.)
import { get } from '../lib.mjs';

export const club = 'rami-levy';
// Blocks GitHub's US runners; refresh from an Israeli network (npm run benefits:local).
export const cloudOk = false;
const BASE = 'https://hamoadon.rami-levy.co.il';

const ENT = { nbsp: ' ', quot: '"', amp: '&', lt: '<', gt: '>', ndash: '–', mdash: '—', rsquo: '’', hellip: '…' };
const decode = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const strip = (h) =>
  decode(String(h ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/\r/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
const span = (h, id) => strip((h.match(new RegExp(`id="MainContent_${id}"[^>]*>([\\s\\S]*?)</(?:span|div)>`)) || [])[1]);
const money = (s) => Number(String(s).replace(/[^\d.]/g, '')) || null;
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));

function listItems(h) {
  const out = new Map();
  for (const m of h.matchAll(/id="MainContent_listView_LBLink_\d+"[^>]*>([\s\S]*?)<\/a>/g)) {
    // the hidden itemid input just before the visible link
    const before = h.slice(Math.max(0, m.index - 1500), m.index);
    const id = [...before.matchAll(/itemid1_\d+" value="(\d+)"/g)].pop()?.[1];
    if (id) out.set(id, strip(m[1]));
  }
  return out;
}

export async function collect({ limit = Infinity } = {}) {
  const items = new Map();
  const subcats = new Set();
  for (let cat = 1; cat <= 7; cat++) {
    const h = await get(`${BASE}/items?cat=${cat}`, { delay: 900 }).catch(() => '');
    for (const [id, name] of listItems(h)) items.set(id, name);
    for (const m of h.matchAll(/items\?subcat=(\d+)&amp;Pcat=(\d+)/g)) subcats.add(`${m[1]}|${m[2]}`);
  }
  for (const sc of subcats) {
    const [s, p] = sc.split('|');
    const h = await get(`${BASE}/items?subcat=${s}&Pcat=${p}`, { delay: 900 }).catch(() => '');
    for (const [id, name] of listItems(h)) items.set(id, name);
  }

  if (process.env.DEBUG) console.error(`rami-levy: ${subcats.size} subcats, ${items.size} items`);
  const out = [];
  for (const [id, listName] of [...items].slice(0, limit)) {
    const url = `${BASE}/Itemdetails?item=${id}`;
    const h = await get(url, { delay: 900 }).catch(() => '');
    if (!h) continue;
    const name = span(h, 'itemName') || listName;
    const club = money(span(h, 'grdPriceDetails_lblSubSellPrice_0'));
    const sell = money(span(h, 'grdPriceDetails_lblSellPrice_0'));
    const official = money(span(h, 'lblOfficialPriceInfoSum'));
    const worth = official || money((name.match(/בשווי\s*([\d,.]+)/) || [])[1] ?? '');
    const price = club || sell;
    let title = name;
    if (price && worth && worth > price) {
      title = /שובר|תו |כרטיס|גיפט/.test(name) ? `שובר ${fmt(worth)} ₪ ב-${fmt(price)} ₪ — ${name}` : `${name}: ${fmt(price)} ₪ במקום ${fmt(worth)} ₪`;
    } else if (price) title = `${name} — ${fmt(price)} ₪ לחברי המועדון`;
    const purchaseUntil = span(h, 'spnMimushCondition').match(/תוקף לרכישה:?\s*(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
    const ext = [...h.matchAll(/href="(https?:\/\/[^"]+)"[^>]*target="_blank"/g)].map((m) => decode(m[1])).find((u) => !/rami-levy|facebook|instagram|isracard|superfly|google/.test(u));
    out.push({
      source_id: id,
      title,
      description: [span(h, 'spnCondition1'), span(h, 'descripton')].filter(Boolean).join('\n'),
      terms: [
        span(h, 'lblAvialableZakaut'),
        sell && club && sell > club ? `מחיר אתר ${fmt(sell)} ₪, מחיר לבעלי כרטיס אשראי רמי לוי ${fmt(club)} ₪` : '',
        span(h, 'spnUsingMethod') && `שיטת מימוש: ${span(h, 'spnUsingMethod')}`,
        span(h, 'spnMimushCondition') && `תוקף: ${span(h, 'spnMimushCondition')}`,
        span(h, 'spnMoreNote'),
      ]
        .filter(Boolean)
        .join('\n'),
      source_url: url,
      // Names are free text ("שובר לרשת food appeal בשווי 100 ש"ח"); leave the store to the AI pass unless obvious.
      store_name: (name.match(/(?:שובר|תו|כרטיס)\s*(?:דיגיטלי\s*)?(?:ל|ב)(?:רשת\s*)?(.+?)\s*בשווי/) || [])[1]?.trim() || null,
      store_name_en: null,
      store_domain: ext ?? null,
      valid_until: purchaseUntil ? `${purchaseUntil[3].length === 2 ? `20${purchaseUntil[3]}` : purchaseUntil[3]}-${purchaseUntil[2].padStart(2, '0')}-${purchaseUntil[1].padStart(2, '0')}` : null,
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect({ limit: Number(process.env.LIMIT) || Infinity });
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 1));
}
