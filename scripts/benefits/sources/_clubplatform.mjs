// Shared collector for clubs on the same voucher-store platform (Tov+, Pais Plus): a Laravel +
// React SPA whose catalog comes from same-origin XHR (POST /category/{id}, POST /product/{id})
// that need the session cookie + csrf-token meta of a normal page view — no login. Top-level
// categories return up to 1000 products; when has_more=Y we also walk sub-categories. Product
// detail (restriction_description = fine print) is ~17KB JSON per product.
// Env: CLUB_DETAILS=0 skips detail calls; CLUB_DETAIL_LIMIT=N caps them (testing).
// Both sites only hand sessions to Israeli IPs, so their sources set cloudOk = false.
import { get, UA } from '../lib.mjs';


const ENT = { nbsp: ' ', quot: '"', amp: '&', lt: '<', gt: '>', apos: "'", '#39': "'", rlm: '', lrm: '', ndash: '–', mdash: '—', hellip: '…', shy: '', zwnj: '' };
const strip = (s) =>
  String(s ?? '')
    .replace(/<(br|\/p|\/div|\/li)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? (e[0] === '#' ? String.fromCharCode(+e.slice(1)) : m))
    .replace(/[ \t ]+/g, ' ')
    .replace(/\r/g, '')
    .replace(/ /g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

const fmt = (n) => (n == null ? null : Number(n) % 1 ? Number(n).toFixed(2).replace(/\.?0+$/, '') : String(Number(n)));

const NOISE = /פטור|מוצרים|שובר|מע"?מ|חייב|אינפורמטיבי|כספי|^\s*\d+\s*$|בע"?מ|עמותה/;
function cleanLegal(p) {
  return String(p ?? '')
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/\d{4,}/g, ' ')
    .replace(/\s*-\s*מוצרים/g, '')
    .replace(/בע["״]?מ|בעמ|ע["״]ר|מלכ["״]ר|פטור|\(.*$/g, ' ')
    .replace(/[ׁׂ]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s\-–]+$/, '')
    .trim();
}
function storeName(name, provider) {
  const n = String(name ?? '');
  let m = n.match(/של\s+"([^"]+)"/) || n.match(/(?:תו|תווי|שובר)[^-–|]*?\sשל\s+([^,\-–|"]+?)(?:\s*[-–|,]|$)/);
  if (m) return m[1].trim();
  m = n.match(/(?:לרשת(?: חנויות)?|לרשתות|לאתר(?: הסחר)?|ברשת|בסניפי(?: רשת)?|לחנויות|לחנות|בחנויות)(?:\s+ו?(?:לאתר|לרשת))?\s+([^,\-–|]+?)(?:\s*[-–|,]|$)/);
  if (m) return m[1].trim();
  m = n.match(/מבית\s+([^,\-–|]+?)(?:\s+(?:עם|ל|ב|בדגם|דגם)\s|\s*[-–|,]|$)/);
  if (m) return m[1].trim();
  const paren = [...String(provider ?? '').matchAll(/\(([^()]+)\)/g)].map((x) => x[1].trim()).find((x) => !NOISE.test(x) && x.length > 1);
  if (paren) return paren;
  const legal = cleanLegal(provider);
  const segs = n.split(/\s+[-–]\s+/).map((s) => s.trim()).filter(Boolean);
  if (segs.length > 1) {
    const words = new Set(legal.split(/\s+/).filter((w) => w.length > 1));
    const best = segs.map((s) => [s, s.split(/\s+/).filter((w) => words.has(w)).length]).sort((a, b) => b[1] - a[1])[0];
    if (best[1] > 0) return best[0];
  }
  return legal || null;
}

export function makeCollector(BASE) {
  const OWN_HOST = new URL(BASE).hostname.replace(/^www\./, '');

  function firstShopLink(html) {
    for (const m of String(html ?? '').matchAll(/href="(https?:\/\/[^"]+)"/g)) {
      try {
        let u = new URL(m[1].replace(/&amp;/g, '&'));
        // Outlook "safe links" wrap the real address in ?url=
        if (/safelinks\.protection\.outlook\.com$/.test(u.hostname) && u.searchParams.get('url')) u = new URL(u.searchParams.get('url'));
        if (/\.(pdf|jpe?g|png|docx?)$/i.test(u.pathname) || /^cdn\.|\.cdn\./.test(u.hostname)) continue; // attachments, not the shop
        const h = u.hostname;
        if (!h.endsWith(OWN_HOST) && !/dolcemaster|dolcevita|finiti|instagram|facebook|youtube|wa\.me|bit\.ly|google|waze|tinyurl|linktr/.test(h)) return `${u.origin}/`;
      } catch {}
    }
    return null;
  }

  async function session() {
    const res = await fetch(`${BASE}/`, { headers: { 'User-Agent': UA, 'Accept-Language': 'he-IL,he;q=0.9' }, signal: AbortSignal.timeout(30000) });
    const html = await res.text();
    const token = (html.match(/name="csrf-token" content="([^"]+)"/) || [])[1];
    const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
    const m = html.match(/__PRELOADED_STATE__\s*=\s*/);
    let cats = [];
    if (m) {
      const s = html.slice(m.index + m[0].length);
      const state = JSON.parse(s.slice(0, s.indexOf('</script>')).trim().replace(/;\s*$/, ''));
      cats = state.config?.categories ?? [];
    }
    if (!token || !cookie) throw new Error(`${OWN_HOST}: no csrf/session`);
    return { cats, headers: { Cookie: cookie, 'X-CSRF-TOKEN': token, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded', Referer: `${BASE}/` } };
  }

  async function collect() {
    const { cats, headers } = await session();
    const post = (path, delay = 700) => get(`${BASE}${path}`, { json: true, method: 'POST', body: 'sale=-2', headers, delay });

    // Top-level categories, skipping the homepage (it just mirrors others) and external links.
    const top = cats.filter((c) => c.is_homepage !== 'Y' && !c.category_url && c.require_login !== 'Y');
    const products = new Map();
    const catName = new Map();
    for (const c of top) {
      const j = await post(`/category/${c.category_id}`).catch(() => null);
      for (const p of j?.products ?? []) products.has(p.product_id) || (products.set(p.product_id, p), catName.set(p.product_id, c.name));
      if (j?.has_more === 'Y') {
        for (const sc of c.categories ?? []) {
          const id = sc.link_to_category_id || sc.category_id;
          const k = await post(`/category/${id}`).catch(() => null);
          for (const p of k?.products ?? []) products.has(p.product_id) || (products.set(p.product_id, p), catName.set(p.product_id, c.name));
        }
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const doDetails = process.env.CLUB_DETAILS !== '0';
    let budget = Number(process.env.CLUB_DETAIL_LIMIT ?? Infinity);
    const out = [];
    for (const p of products.values()) {
      if (p.is_giveaway === 'Y' || p.out_of_stock === 'Y') continue;
      const dates = String(p.venue_date ?? '').split(',').filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
      const validUntil = dates.length ? dates[dates.length - 1] : null;
      if (validUntil && validUntil < today) continue; // past show
      if (!Number(p.market_price) && !Number(p.discounted_price)) continue; // info-only listing (no price/discount)

      let d = null;
      if (doDetails && budget-- > 0) d = (await post(`/product/${p.product_id}`, 600).catch(() => null))?.product ?? null;

      const mp = Number(p.market_price) || 0;
      const dp = Number(p.discounted_price) || 0;
      const cp = Number(p.club_price) || 0;
      const name = String(p.name ?? '').trim();
      const voucher = /^(תו|תווי|שובר|כרטיס|קוד)/.test(name) || p.product_type_name === 'תו כספי מנוהל';
      let title;
      if (mp && dp && dp < mp) {
        title = voucher ? `${name} — ${fmt(mp)} ₪ ב-${fmt(dp)} ₪` : `${name} — ב-${fmt(dp)} ₪ במקום ${fmt(mp)} ₪`;
        if (/בשווי\s*\d/.test(name) && voucher) title = `${name} — ב-${fmt(dp)} ₪`;
      } else if (mp && !dp) title = `${name} — הטבה בשווי ${fmt(mp)} ₪`;
      else title = name;
      if (cp && dp && cp < dp) title += ` (${fmt(cp)} ₪ במימוש זכאות)`;

      const provider = d?.display_providers?.[0]?.provider_name || p.provider_name;
      out.push({
        source_id: String(p.product_id),
        title,
        description: [
          strip(d?.short_description || p.short_description),
          strip(d?.description),
          [catName.get(p.product_id), p.product_type_name].filter(Boolean).join(' · '),
        ]
          .filter(Boolean)
          .join('\n'),
        terms: [
          strip(d?.restriction_description),
          d?.expire_text ? `תוקף: ${d.expire_text}` : '',
          dates.length ? `מועדים: ${dates.join(', ')}` : '',
          strip(p.stock_rule_message),
          `מחיר מחירון ${fmt(mp)} ₪; מחיר לחבר ${fmt(dp)} ₪${cp && cp < dp ? `; במימוש זכאות ${fmt(cp)} ₪` : ''}`,
        ]
          .filter(Boolean)
          .join('\n'),
        source_url: `${BASE}/product/${p.product_id}`,
        store_name: storeName(name, p.provider_name || provider),
        store_name_en: null,
        store_domain: firstShopLink(`${d?.description ?? ''} ${d?.restriction_description ?? ''}`),
        valid_until: validUntil,
      });
    }
    return out;
  }

  return collect;
}
