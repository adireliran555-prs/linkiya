// Shared helpers for the benefits ingest pipeline (runs nightly in GitHub Actions, Node 22, no deps).
import crypto from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

export const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 LinkiyaBenefitsBot/1.0';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Polite fetch: browser-like headers, retries, and a delay between requests. */
export async function get(url, { json = false, headers = {}, method = 'GET', body, delay = 600 } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(delay);
    const res = await fetch(url, {
      method,
      body,
      headers: { 'User-Agent': UA, 'Accept-Language': 'he-IL,he;q=0.9', Accept: json ? 'application/json' : 'text/html,*/*', ...headers },
      signal: AbortSignal.timeout(30000),
    }).catch((e) => ({ ok: false, status: 0, statusText: String(e) }));
    if (res.ok) return json ? res.json() : res.text();
    if (res.status === 404 || res.status === 403) throw new Error(`${res.status} ${url}`);
    await sleep(2000 * (attempt + 1));
  }
  throw new Error(`failed ${url}`);
}

async function db(path, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`db ${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

export async function upsertClubs(clubs) {
  await db('clubs?on_conflict=slug', { method: 'POST', body: clubs, prefer: 'resolution=merge-duplicates' });
}

// ---------- stores ----------
const FINALS = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '')
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[׳״'"`.,!?()\-_:;/\\|#@*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// Link hosts that are never a shop's own site (social, shorteners, link-in-bio, maps…).
const GENERIC = /(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|tiktok\.com|youtube\.com|youtu\.be|linktr\.ee|bit\.ly|tinyurl\.com|wa\.me|whatsapp\.com|google\.com|goo\.gl|g\.page|waze\.com|t\.co|twitter\.com|x\.com|linkedin\.com|wix\.com|wixsite\.com|forms\.gle|apple\.com|play\.google\.com|onelink\.me|app\.link|rebrand\.ly|lnk\.to|ow\.ly|buff\.ly|cutt\.ly|max\.co\.il|cal-online\.co\.il|isracard\.co\.il|americanexpress\.co\.il|htzone\.co\.il|calextra\.co\.il|buyme\.co\.il|easy\.co\.il|10bis\.co\.il|wolt\.com|safelinks\.protection\.outlook\.com|shopify\.com|cloudfront\.net|amazonaws\.com)$/;

export function domainOf(u) {
  try {
    const d = new URL(u).hostname.toLowerCase().replace(/^(www|m|shop|store|he|il)\./, '');
    return GENERIC.test(d) ? null : d;
  } catch {
    return null;
  }
}

let storeCache = null;
async function loadStores() {
  if (!storeCache) storeCache = (await db('stores?select=id,name_he,name_en,domains,aliases')) ?? [];
  return storeCache;
}

// Sister chains often share one site (Autodepot lives on ace.co.il). A store found by website is
// only the same store when the names also share a distinctive word; otherwise match by name.
function namesOverlap(names, store) {
  const words = (arr) => new Set(arr.flatMap((n) => norm(n).split(' ')).filter((w) => w.length >= 3));
  const a = words(names);
  const b = words([store.name_he, store.name_en ?? '', ...(store.aliases ?? [])]);
  for (const w of a) if (b.has(w)) return true;
  return false;
}

/** Resolve many stores at once; new ones are inserted in a single request. */
export async function resolveStores(inputs) {
  const stores = await loadStores();
  const out = [];
  const pending = new Map(); // alias → new store row
  for (let inp of inputs) {
    const names = [inp.name_he, inp.name_en].map(norm).filter((n) => n.length >= 2);
    let dom = inp.domain ? domainOf(inp.domain.startsWith('http') ? inp.domain : `https://${inp.domain}`) : null;
    let byDom = dom && stores.find((x) => x.domains.includes(dom));
    // Shared sister-brand site: keep the stores apart and don't give this one that site.
    if (byDom && names.length && !namesOverlap(names, byDom)) {
      byDom = null;
      dom = null;
      inp = { ...inp, domain: null };
    }
    const known = byDom || stores.find((x) => names.some((n) => x.aliases.includes(n)));
    if (known || !names.length) {
      out.push(known ? resolveStore(inp) : Promise.resolve(null));
      continue;
    }
    // Same website in one batch → one store (several branches/sources share a site).
    const key = dom ? `dom:${dom}` : names[0];
    const prev = pending.get(key);
    if (!prev) pending.set(key, { name_he: inp.name_he || inp.name_en, name_en: inp.name_en || null, aliases: names, domains: dom ? [dom] : [] });
    else prev.aliases = [...new Set([...prev.aliases, ...names])];
    out.push(key);
  }
  if (pending.size) {
    const created = await db('stores', { method: 'POST', prefer: 'return=representation', body: [...pending.values()] });
    const keys = [...pending.keys()];
    created.forEach((c, i) => {
      stores.push(c);
      pending.set(keys[i], c);
    });
  }
  return Promise.all(out.map((x) => (typeof x === 'string' ? pending.get(x) : x)));
}

/** Find a store by domain or normalised name; create it if new. */
export async function resolveStore({ name_he, name_en, domain }) {
  const stores = await loadStores();
  const names = [name_he, name_en].map(norm).filter((n) => n.length >= 2);
  let dom = domain ? domainOf(domain.startsWith('http') ? domain : `https://${domain}`) : null;
  let byDom = dom && stores.find((x) => x.domains.includes(dom));
  if (byDom && names.length && !namesOverlap(names, byDom)) {
    byDom = null;
    dom = null; // sister brand's shared site — don't attach it here
  }
  let s = byDom || stores.find((x) => names.some((n) => x.aliases.includes(n)));
  if (s) {
    const aliases = [...new Set([...s.aliases, ...names])];
    const domains = [...new Set([...s.domains, ...(dom ? [dom] : [])])];
    if (aliases.length !== s.aliases.length || domains.length !== s.domains.length) {
      await db(`stores?id=eq.${s.id}`, { method: 'PATCH', body: { aliases, domains } });
      Object.assign(s, { aliases, domains });
    }
    return s;
  }
  if (!names.length) return null;
  const [created] = await db('stores', {
    method: 'POST',
    prefer: 'return=representation',
    body: { name_he: name_he || name_en, name_en: name_en || null, aliases: names, domains: dom ? [dom] : [] },
  });
  stores.push(created);
  return created;
}

// ---------- fine-print extraction ----------
export const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');

/** Regex fallback so the pipeline works without an AI key (and as a sanity check). */
export function heuristicRules(text) {
  const t = String(text ?? '');
  const pct = t.match(/(\d{1,2}(?:\.\d)?)\s*%/);
  const fixed = t.match(/(?:ב|במחיר של?|רק)\s*-?\s*(\d{1,5})\s*(?:₪|ש["״']{0,2}ח)/);
  const off = t.match(/(\d{2,4})\s*(?:₪|ש["״]?ח)\s*הנחה/);
  const min = t.match(/(?:מעל|בקני[יה]ה של|ברכישה מינימלית של|מינימום(?: קנייה)?|בקנייה מ-?)\s*(\d{2,5})\s*(?:₪|ש["״']{0,2}ח)?/);
  const cap = t.match(/(?:עד|מקסימום)\s*(\d{2,5})\s*(?:₪|ש["״]?ח)\s*(?:הנחה)?/);
  const code = t.match(/(?:קוד(?: קופון| הנחה)?|קופון)\s*[:：]?\s*([A-Z0-9][A-Z0-9_-]{2,19})/i);
  const until = t.match(/(?:עד|בתוקף עד)\s*(?:ה-?)?(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  const online = /אונליין|באתר|באפליקציה|online/i.test(t);
  const store = /בחנויות|בסניפים|בקופות|בסניף/.test(t);
  let discount_kind = 'other';
  let value = null;
  const pctWord = t.match(/(\d{1,2})\s*אחוז/);
  // "₪50 off plus 90 points" costs points — not a free discount.
  const needsPoints = /בתוספת\s*\d*\s*נקודות|תמורת\s*\d*\s*נקודות|החל מ-?\s*\d+\s*נקודות/.test(t);
  if (needsPoints) discount_kind = 'points';
  else if (pct) [discount_kind, value] = ['percent', Number(pct[1])];
  else if (pctWord) [discount_kind, value] = ['percent', Number(pctWord[1])];
  else if (off) [discount_kind, value] = ['amount', Number(off[1])];
  else if (fixed) [discount_kind, value] = ['fixed_price', Number(fixed[1])];
  else if (/נקוד/.test(t)) discount_kind = 'points';
  else if (/(^|\s)(מתנה|שי|במתנה)(\s|$|[.,])/.test(t)) discount_kind = 'gift';
  let valid_until = null;
  if (until) {
    const y = until[3].length === 2 ? `20${until[3]}` : until[3];
    valid_until = `${y}-${until[2].padStart(2, '0')}-${until[1].padStart(2, '0')}`;
  }
  return {
    discount_kind,
    value,
    min_purchase: min ? Number(min[1]) : null,
    max_discount: cap && discount_kind === 'percent' ? Number(cap[1]) : null,
    channel: online && !store ? 'online' : store && !online ? 'store' : 'both',
    pay_with_club_card: /למשלמים ב?כרטיס|בתשלום ב?כרטיס|בעת תשלום בכרטיס|למחזיקי כרטיס|בכרטיס(?:י)? (?:ה)?(?:אשראי )?של|בכרטיס .{0,20} בלבד/.test(t),
    coupon_code: code ? code[1].toUpperCase() : null,
    // "כולל כפל מבצעים" explicitly allows stacking; "לא כולל כפל קודי הטבה" only limits codes.
    no_stacking: !/כולל כפל מבצעים|ניתן לשלב|כפל מבצעים והנחות/.test(t) && /אין כפל|ללא כפל|לא כפל|אינה כפל|אינו כפל|לא ניתן לשלב|לא תקפה בשילוב|לא בשילוב עם/.test(t),
    excludes_sale_items: /לא על פריטים במבצע|למעט פריטים במבצע|לא חל על מוצרים במבצע|לא כולל מבצעים/.test(t),
    valid_until,
    conditions: [],
    confidence: 0.4,
  };
}

const SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      i: { type: 'INTEGER' },
      discount_kind: { type: 'STRING', enum: ['percent', 'amount', 'fixed_price', 'points', 'gift', 'other'] },
      value: { type: 'NUMBER', nullable: true },
      min_purchase: { type: 'NUMBER', nullable: true },
      max_discount: { type: 'NUMBER', nullable: true },
      channel: { type: 'STRING', enum: ['online', 'store', 'both'] },
      pay_with_club_card: { type: 'BOOLEAN' },
      coupon_code: { type: 'STRING', nullable: true },
      no_stacking: { type: 'BOOLEAN' },
      excludes_sale_items: { type: 'BOOLEAN' },
      valid_until: { type: 'STRING', nullable: true },
      conditions: { type: 'ARRAY', items: { type: 'STRING' } },
      store_name_he: { type: 'STRING', nullable: true },
      store_name_en: { type: 'STRING', nullable: true },
      store_domain: { type: 'STRING', nullable: true },
      confidence: { type: 'NUMBER' },
    },
    required: ['i', 'discount_kind', 'channel', 'pay_with_club_card', 'no_stacking', 'excludes_sale_items', 'conditions', 'confidence'],
  },
};

const PROMPT = `You read Israeli club/credit-card benefit listings (Hebrew) and convert the fine print into rules.
For each numbered benefit return one object:
- discount_kind: percent (X% off), amount (₪X off), fixed_price (pay ₪X), points, gift, other.
  If the deal also costs loyalty points ("בתוספת 470 נקודות", "תמורת נקודות"), discount_kind = points.
- value: the number (10 for 10%, 50 for ₪50 off, 199 for a ₪199 price). If "up to X%", use the guaranteed minimum if stated, else X.
- min_purchase / max_discount in ₪ when stated for THIS purchase ("בקנייה מעל 300", "עד 100 ₪ הנחה").
  Eligibility rules such as monthly card spend ("עסקאות מעל 1,500 ₪ בחודש הקודם") are NOT min_purchase — put them in conditions.
- channel: online if only on the website/app, store if only in branches, else both.
- pay_with_club_card: true only if the benefit requires paying with the club's card.
- coupon_code if a code must be entered.
- no_stacking: true if it says it can't be combined with other offers/discounts/clubs ("אין כפל מבצעים/הטבות").
- excludes_sale_items: true if not valid on sale items.
- valid_until: ISO date if an end date is given.
- conditions: up to 4 short Hebrew bullets (max 60 chars each) with the other important restrictions (days, branches, specific products, one per customer…). No repetition of the fields above.
- store_name_he / store_name_en / store_domain: the shop the benefit is for.
- confidence 0..1 in your reading.
Use null when not stated. Never invent numbers.`;

/** AI extraction for a batch (≤10). Falls back to regex per item on any failure. */
export async function extractRules(batch) {
  const fallback = batch.map((b) => heuristicRules(`${b.title}\n${b.description ?? ''}\n${b.terms ?? ''}`));
  if (!GEMINI_KEY) return fallback;
  const text = batch
    .map((b, i) => `#${i}\nתוכן: ${b.title}\n${b.description ?? ''}\nתנאים: ${(b.terms ?? '').slice(0, 2500)}\nחנות: ${b.store_name ?? ''}`)
    .join('\n\n');
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${PROMPT}\n\n${text}` }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
      }),
      signal: AbortSignal.timeout(120000),
    });
    if (res.status === 429) {
      await sleep(30000);
      return fallback;
    }
    const j = await res.json();
    const out = JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]');
    return batch.map((_, i) => {
      const r = out.find((x) => x.i === i);
      if (!r) return fallback[i];
      // Trust the regex for numbers when the model returns none.
      const merged = { ...fallback[i], ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== undefined)) };
      if (fallback[i].discount_kind === 'points') merged.discount_kind = 'points'; // costs points — never a free discount
      delete merged.i;
      return merged;
    });
  } catch (e) {
    console.warn('gemini failed, using heuristics:', String(e).slice(0, 200));
    return fallback;
  }
}

/**
 * Upsert a club's benefits. `raw` items: { source_id, title, description?, terms?, source_url?,
 * store_name?, store_name_en?, store_domain?, valid_until? }. Unseen benefits are deactivated.
 */
export async function ingestClub(club_slug, rawIn, prefix = '') {
  const started = new Date().toISOString();
  const raw = [...new Map(rawIn.map((r) => [r.source_id, r])).values()];
  const scope = `club_slug=eq.${club_slug}${prefix ? `&source_id=like.${encodeURIComponent(prefix)}*` : ''}`;
  const existingRows = (await db(`benefits?${scope}&select=source_id,content_hash,confidence`)) ?? [];
  const existing = new Map(existingRows.map((r) => [r.source_id, r.content_hash]));
  // Rows that fell back to regex (AI timeout/quota) get another AI pass on the next run.
  const lowConf = new Set(existingRows.filter((r) => (r.confidence ?? 0) < 0.5).map((r) => r.source_id));
  const changed = [];
  const unchanged = [];
  for (const r of raw) {
    const h = hash(JSON.stringify([r.title, r.description, r.terms, r.store_name, r.valid_until]));
    const retryAi = !r.rules && GEMINI_KEY && lowConf.has(r.source_id);
    (existing.get(r.source_id) === h && !process.env.FORCE_EXTRACT && !retryAi ? unchanged : changed).push({ ...r, content_hash: h });
  }
  console.log(`[${club_slug}] ${raw.length} benefits (${changed.length} new/changed)`);

  // Structured rows (no AI needed) go in big batches; AI rows in batches of 10.
  changed.sort((a, b) => Number(!!b.rules) - Number(!!a.rules));
  for (let i = 0; i < changed.length; ) {
    const size = changed[i].rules ? 200 : 10;
    const batch = changed.slice(i, i + size);
    i += batch.length;
    const needAi = batch.filter((b) => !b.rules);
    const aiRules = needAi.length ? await extractRules(needAi) : [];
    const rules = batch.map((b) =>
      b.rules ? { ...heuristicRules(`${b.title}\n${b.terms ?? ''}`), ...b.rules, confidence: 0.9 } : aiRules[needAi.indexOf(b)],
    );
    const rows = [];
    const resolved = await resolveStores(
      batch.map((b, k) => ({ name_he: b.store_name || rules[k].store_name_he, name_en: b.store_name_en || rules[k].store_name_en, domain: b.store_domain || rules[k].store_domain })),
    );
    for (let k = 0; k < batch.length; k++) {
      const b = batch[k];
      const r = rules[k];
      const store = resolved[k];
      rows.push({
        club_slug,
        source_id: b.source_id,
        store_id: store?.id ?? null,
        title: b.title.slice(0, 300),
        description: b.description?.slice(0, 2000) ?? null,
        terms: b.terms?.slice(0, 5000) ?? null,
        source_url: b.source_url ?? null,
        discount_kind: r.discount_kind,
        value: r.value ?? null,
        min_purchase: r.min_purchase ?? null,
        max_discount: r.max_discount ?? null,
        channel: r.channel ?? 'both',
        pay_with_club_card: !!r.pay_with_club_card,
        coupon_code: r.coupon_code ?? null,
        no_stacking: !!r.no_stacking,
        excludes_sale_items: !!r.excludes_sale_items,
        conditions: (r.conditions ?? []).slice(0, 4),
        valid_until: b.valid_until ?? (/^\d{4}-\d{2}-\d{2}$/.test(r.valid_until ?? '') ? r.valid_until : null),
        confidence: r.confidence ?? null,
        content_hash: b.content_hash,
        last_seen_at: started,
        active: true,
      });
    }
    await db('benefits?on_conflict=club_slug,source_id', { method: 'POST', body: rows, prefer: 'resolution=merge-duplicates' });
    if (process.env.GEMINI_API_KEY && needAi.length) await sleep(4500); // free-tier rate limit
  }
  for (let i = 0; i < unchanged.length; i += 150) {
    const ids = unchanged.slice(i, i + 150).map((u) => `"${encodeURIComponent(u.source_id.replace(/"/g, ''))}"`).join(',');
    await db(`benefits?club_slug=eq.${club_slug}&source_id=in.(${ids})`, { method: 'PATCH', body: { last_seen_at: started, active: true } });
  }
  // Anything this club no longer lists is switched off (kept for history).
  if (raw.length) await db(`benefits?${scope}&last_seen_at=lt.${started}`, { method: 'PATCH', body: { active: false } });
}
