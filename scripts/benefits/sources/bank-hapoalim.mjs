// Bank Hapoalim — Poalim Wonder. The full catalog lives only in the Wonder app (login); the public
// marketing page https://www.bankhapoalim.co.il/poalim-wonder (Next.js SSR) shows a showcase of ~25 deals:
//   • "IconImageCard" tiles (h3 = brand, h4 = offer) grouped under h2 category headers
//   • "MarketingMessages" carousel slides (h2 = headline, description <ul>)
// Most tiles are vouchers bought with cash + Wonder points. robots.txt: Allow / (Disallow /api/ — not used).
import { get } from '../lib.mjs';

export const club = 'bank-hapoalim';
// Blocks GitHub's US runners; refresh from an Israeli network (npm run benefits:local).
export const cloudOk = false;
const URL_ = 'https://www.bankhapoalim.co.il/poalim-wonder';
const GENERAL_TERMS =
  'למחזיקים בכרטיס אשראי משתתף של בנק הפועלים ומצורפים ל"פועלים באינטרנט". בכפוף לתקנון ולתנאי השימוש באפליקציית Poalim Wonder. המימוש באפליקציית Poalim Wonder.';

const dec = (s) =>
  String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (h) =>
  dec(String(h ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n+/g, '\n').trim();
const slug = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60);
const untilOf = (t) => {
  const m = String(t).match(/בתוקף עד\s*(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  if (!m) return null;
  return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

export async function collect() {
  const html = await get(URL_);
  const out = new Map();

  // 1) Category grids: split on the section <h2> so each tile knows its category.
  const parts = html.split(/<h2 class="MuiTypography-root MuiTypography-h2/);
  for (const part of parts.slice(1)) {
    const category = strip(part.match(/<span[^>]*>([^<]+)<\/span>/)?.[1]);
    for (const [, brandH, offerH] of part.matchAll(/class="IconImageCard[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>\s*<h4[^>]*>([\s\S]*?)<\/h4>/g)) {
      const brand = strip(brandH);
      const offer = strip(offerH).replace(/\s*\n\s*/g, ' ');
      const id = `tile-${slug(brand)}`;
      if (out.has(id)) continue;
      out.set(id, {
        source_id: id,
        title: `${brand} — ${offer}`.slice(0, 300),
        description: category || null,
        terms: GENERAL_TERMS,
        source_url: URL_,
        store_name: brand.replace(/^רשת\s+/, '').replace(/:.*$/, '').trim(),
        store_name_en: /^[\x20-\x7e]+$/.test(brand) ? brand : null,
        store_domain: null,
        valid_until: null,
      });
    }
  }

  // 2) Carousel slides with a description list (hotels, leasing, groceries…).
  for (const [, body] of html.matchAll(/MarketingMessages-styles-StyledMainContentComponent([\s\S]*?)(?=MarketingMessages-styles-StyledMainContentComponent|<\/section>)/g)) {
    const head = strip(body.match(/<h2[\s\S]*?<\/h2>/)?.[0]);
    const desc = strip(body.match(/MuiTypography-description[^>]*>([\s\S]*?)<\/span>/)?.[1]);
    if (!head || !desc || /[{}]/.test(desc) || !/הנח|חיסכון|פטור|שובר|%|₪/.test(desc)) continue;
    const [offer, ...fine] = desc.split('\n');
    const id = `slide-${slug(head)}`;
    if (out.has(id)) continue;
    out.set(id, {
      source_id: id,
      title: `${head} — ${offer}`.slice(0, 300),
      description: offer,
      terms: [...fine, GENERAL_TERMS].join('\n'),
      source_url: URL_,
      store_name: null, // brand is often only in the fine print (e.g. "שלמה פסגה", "ארביטריפ") — left to extraction
      store_name_en: null,
      store_domain: null,
      valid_until: untilOf(desc),
    });
  }
  return [...out.values()];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect();
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 2));
}
