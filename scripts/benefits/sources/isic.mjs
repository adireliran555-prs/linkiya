// ISIC (issued in Israel by Issta): the official isic.org discounts widget API, filtered to Israel.
// issta.co.il/isic only shows 4 teasers and links to isic.org/discounts; the widget there
// (widgets.isic.org/discounts/discounts-widget.min.js) calls api.isic.org/bm2 with a public
// bearer = base64("<application-name>:<access-token>") taken from the <discounts-widget> tag on the page.
import { get } from '../lib.mjs';

export const club = 'isic';

const API = 'https://api.isic.org/bm2/rest/2.0';
const PAGE = 'https://www.isic.org/discounts/';
const ISRAEL_GEO_ID = 294640; // api.isic.org/geo/rest/1.0/suggestions?patterns=Israel

const strip = (s) =>
  String(s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '–')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n+/g, '\n')
    .trim();

async function bearer() {
  // Read the current public widget credentials from the page on every run.
  const html = await get(PAGE).catch(() => '');
  const tag = html.match(/<discounts-widget[^>]*>/)?.[0] ?? '';
  const token = tag.match(/access-token="([^"]+)"/)?.[1];
  const app = tag.match(/application-name="([^"]+)"/)?.[1];
  if (!token || !app) throw new Error('isic widget credentials not found on page');
  return Buffer.from(`${app}:${token}`).toString('base64');
}

function offerHe(v) {
  if (!v?.amount) return null;
  if (v.type === 'PERCENTAGE') return `${v.amount}% הנחה`;
  if (v.type === 'FIXED' || v.type === 'AMOUNT' || v.currency) return `${v.amount} ${v.currency === 'ILS' || !v.currency ? '₪' : v.currency} הנחה`;
  return null;
}

const ymd = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : null);

export async function collect() {
  const auth = await bearer();
  const headers = { Authorization: `Bearer ${auth}`, Origin: 'https://www.isic.org', Referer: PAGE };
  const providers = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const j = await get(`${API}/search/providers?limit=100&offset=${offset}&geoPaths=${ISRAEL_GEO_ID}`, { json: true, headers, delay: 800 });
    const page = j?.providers ?? [];
    providers.push(...page);
    if (page.length < 100) break;
  }

  const out = [];
  for (const p of providers) {
    const pHe = (p.providerL10ns ?? []).find((l) => l.languageCode === 'he');
    const name = (pHe?.name || p.name || '').trim();
    for (const b of p.benefits ?? []) {
      if (b.status && b.status !== 'ACTIVE') continue;
      const he = (b.benefitL10ns ?? []).find((l) => l.languageCode === 'he');
      const summary = strip(he?.summary || b.benefitSummary);
      const offer = offerHe(b.offerValue);
      const local = (b.countryGeoIds ?? []).length === 1 && b.countryGeoIds[0] === ISRAEL_GEO_ID;
      const cards = (b.cardTypes ?? []).map((c) => c.toUpperCase()).join(' / ');
      const terms = [
        strip(b.restrictions),
        cards ? `לבעלי כרטיס ${cards}` : '',
        b.voucherRequired ? 'מימוש באמצעות קוד/שובר מאתר ISIC' : '',
        b.verificationRequired ? 'נדרש אימות כרטיס ISIC' : '',
        b.type === 'ONLINE' || b.availableOnline ? 'הטבה אונליין' : b.type === 'IN_STORE' ? 'הטבה בבית העסק' : '',
        local ? 'הטבה ישראלית' : 'הטבה בינלאומית הזמינה גם בישראל',
      ]
        .filter(Boolean)
        .join('\n');
      out.push({
        source_id: String(b.benefitId),
        title: offer ? `${offer} ב-${name}${summary ? ` — ${summary}` : ''}` : `הטבת ISIC ב-${name} — ${summary}`,
        description: strip(he?.description || b.description) || strip(p.description) || summary,
        terms,
        source_url: `${PAGE}?providerId=${p.providerId}`,
        store_name: name,
        store_name_en: p.name && p.name.trim() !== name ? p.name.trim() : /[א-ת]/.test(name) ? null : name,
        store_domain: [p.websiteUrl, b.webUrl].find((u) => u && !/isic\.org|sheerid\.com|unidays|studentbeans|sjv\.io|awin|impact|cj\.com|pxf\.io/i.test(u))?.replace(/[?#].*$/, '') ?? null,
        valid_until: ymd(b.validUntil),
      });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect();
  console.log(r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 1));
}
