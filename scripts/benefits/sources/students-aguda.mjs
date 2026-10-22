// Student unions: public "what members get" pages. None of the unions has a structured benefits
// catalog/API — these are static CMS pages (TAU = Wix SSR, Technion ASAT = custom CMS). We keep only
// lines that describe a concrete discount/price perk (הנחה / % / ₪ / מוזל / חינם / החזר).
// Checked and skipped: HUJI aguda.org.il (/shops renders an empty list), BGU bgu4u.co.il (no benefits page).
import crypto from 'node:crypto';
import { get } from '../lib.mjs';

export const club = 'students-aguda';

const decode = (s) =>
  String(s ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '–')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));

/** HTML → array of text lines (block-level boundaries become newlines). */
function lines(html, from, to) {
  let h = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const t = decode(
    h
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h\d|li|tr|td)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const a = from ? t.findIndex((s) => s.includes(from)) : 0;
  const b = to ? t.findIndex((s, i) => i > a && s.includes(to)) : -1;
  return t.slice(Math.max(a, 0), b > a ? b : undefined);
}

const PERK = /הנח|%|₪|ש"ח|ש״ח|מוזל|חינם|ללא עלות|החזר כספי|במחיר/;
const sid = (prefix, s) => `${prefix}-${crypto.createHash('sha1').update(s).digest('hex').slice(0, 12)}`;

// Known local businesses mentioned in perks → store name / domain.
const STORES = [
  [/אחוזו?ת? ה?חוף/, 'אחוזת החוף', 'ahuzot.co.il'],
  [/החוג הצפוני/, 'החוג הצפוני', null],
  [/דיונון/, 'דיונון', null],
  [/אקדמון/, 'אקדמון', null],
  [/קופי סנטר/, 'קופי סנטר', null],
  [/אקסטרא/, 'אקסטרא', null],
  [/הוט מובייל/, 'הוט מובייל', 'hotmobile.co.il'],
  [/דני באומן/, 'דני באומן', null],
  [/מרכז הספורט/, 'מרכז הספורט', null],
];
const storeOf = (s, ctx = '') => {
  const m = STORES.find(([re]) => re.test(s)) ?? STORES.find(([re]) => re.test(ctx));
  return m ? { store_name: m[1], store_domain: m[2] } : { store_name: null, store_domain: null };
};

async function tau() {
  const UNION = 'אגודת הסטודנטים והסטודנטיות אוניברסיטת תל אביב';
  const out = [];
  const rightsUrl = 'https://www.student.co.il/rights';
  const rights = lines(await get(rightsUrl), 'שירותים לחברי אגודה משלמי דמי רווחה', 'ייעוץ החזרי מס לשכירים');
  // Wix splits sentences across spans: merge a short line ending without punctuation into the next.
  const merged = [];
  for (let i = 0; i < rights.length; i++) {
    let s = rights[i];
    while (i + 1 < rights.length && !/^שירותים ל/.test(s) && !/^שירותים ל/.test(rights[i + 1]) && (s.length < 25 || /^(הנחה|–)$/.test(s)) && !/[.)]$/.test(s)) s = `${s} ${rights[++i]}`;
    merged.push(s);
  }
  let section = '';
  for (const s of merged) {
    if (/^שירותים ל/.test(s)) section = s;
    if (!PERK.test(s) || s.length > 300) continue;
    out.push({
      source_id: sid('tau', s),
      title: s.replace(/\s*\(לדף של[^)]*\)/g, '').replace(/%(\d+)/g, '$1%'),
      description: `${UNION} — ${section || 'זכויות והטבות לחברי האגודה'}`,
      terms: `${UNION}. ${/משלמי דמי רווחה/.test(section) ? 'לחברי אגודה משלמי דמי רווחה בלבד.' : 'לכלל הסטודנטים.'}`,
      source_url: rightsUrl,
      ...storeOf(s),
      store_name_en: null,
      valid_until: null,
    });
  }

  const cardUrl = 'https://www.student.co.il/tau';
  const card = lines(await get(cardUrl), 'כרטיס האשראי של מועדון TAU', 'יש לכם שאלות');
  for (let i = 0; i < card.length; i++) {
    const s = card[i];
    if (!PERK.test(s) || /ללא עמלת/.test(s)) continue;
    const next = card[i + 1] ?? '';
    const detail = next && !PERK.test(next) && !/^(להנפקת כרטיס|קונים בקליק)$/.test(next) ? next : '';
    const prev = card[i - 1] === 'קונים בקליק' ? 'קונים בקליק: ' : '';
    out.push({
      source_id: sid('tau-card', s),
      title: `${prev}${s}${detail && detail.length < 40 && !/,/.test(detail) ? ` ${detail}` : ''} בכרטיס האשראי TAU`,
      description: [detail.length >= 40 || /,/.test(detail) ? detail : '', `${UNION} — כרטיס האשראי של מועדון TAU (max)`].filter(Boolean).join('\n'),
      terms: `${UNION}. בתשלום בכרטיס האשראי של מועדון TAU (מבית max).`,
      source_url: cardUrl,
      ...storeOf(s, detail),
      store_name_en: null,
      valid_until: null,
    });
  }
  return out;
}

async function technion() {
  const UNION = 'אס"ט – אגודת הסטודנטים בטכניון';
  const url = 'https://www.asat.org.il/about-TSA/contents/benefits/%D7%94%D7%98%D7%91%D7%95%D7%AA';
  const t = lines(await get(url), 'הטבות לחברי אס"ט', 'ביטוח תאונות אישיות');
  const out = [];
  let section = '';
  const SECTIONS = new Set(['אקדמי', 'קמפוס ושגרה', 'חברתי', 'תארים מתקדמים', 'מילואים', 'מובייל']);
  for (let i = 0; i < t.length; i++) {
    let s = t[i];
    const head = s.replace(/[^\u05d0-\u05ea" ]/g, '').trim();
    if (s.length < 25 && SECTIONS.has(head)) {
      section = head;
      continue;
    }
    if (section === 'מובייל') {
      // "חבילת סלולר + 10" followed by "גלישה רק ב-22 ש"ח (לא כולל מע"מ)"
      if (/^חבילת סלולר/.test(s) && t[i + 1]) {
        let j = i;
        while (j + 1 < t.length && !/ש"ח|₪/.test(t[j]) && j - i < 4) j++;
        const title = `הוט מובייל: ${t.slice(i, j + 1).join(' ')}`.replace(/\s+/g, ' ');
        const incl = t.slice(t.findIndex((x) => /החבילה כוללת/.test(x)), t.findIndex((x) => /איך נרשמים/.test(x))).join(' ');
        out.push({
          source_id: sid('asat', title),
          title,
          description: `${UNION} — חבילות מיוחדות לחברי אס"ט`,
          terms: `${UNION}. ${incl}`.trim(),
          source_url: url,
          store_name: 'הוט מובייל',
          store_name_en: 'HOT mobile',
          store_domain: 'hotmobile.co.il',
          valid_until: null,
        });
        i = j;
      }
      continue;
    }
    // A sentence wrapped onto the next line (no closing punctuation) — join it.
    while (i + 1 < t.length && !/[.)!:]$/.test(s) && !SECTIONS.has(t[i + 1].replace(/[^\u05d0-\u05ea" ]/g, '').trim())) s = `${s} ${t[++i]}`;
    if (!PERK.test(s) || s.length > 300) continue;
    out.push({
      source_id: sid('asat', s),
      title: s,
      description: `${UNION} — ${section || 'הטבות לחברי אס"ט'}`,
      terms: `${UNION}. לחברי אס"ט.`,
      source_url: url,
      ...storeOf(s),
      store_name_en: null,
      valid_until: null,
    });
  }
  return out;
}

export async function collect() {
  const all = [];
  for (const fn of [tau, technion]) {
    try {
      all.push(...(await fn()));
    } catch (e) {
      console.warn(`[students-aguda] ${fn.name} failed:`, String(e).slice(0, 200));
    }
  }
  return [...new Map(all.map((b) => [b.source_id, b])).values()];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await collect();
  console.log(r.length);
  for (const x of r) console.log(x.source_id, '|', x.title, '|', x.store_name, '|', x.description.slice(0, 60));
}
