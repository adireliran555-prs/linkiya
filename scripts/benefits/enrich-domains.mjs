// Find the official website of chains/brands that have benefits but no known site, so links from
// those shops match their discounts. AI suggests a domain; we only keep it if the site really loads
// and looks like that store. If another store already owns the domain, the two are merged.
// Usage: node --env-file=.env.benefits scripts/benefits/enrich-domains.mjs [maxStores]
import { domainOf, norm, sleep, UA } from './lib.mjs';

const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MAX = Number(process.argv[2] ?? 2000);
if (!GEMINI_KEY) throw new Error('GEMINI_API_KEY required');

async function db(path, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await res.text();
  if (!res.ok) throw new Error(`db ${method} ${path}: ${res.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

// Stores worth a website: named chains/brands (not the 11k single-branch in-store discounts),
// most benefits first. `enrich_tried` avoids asking again every night.
async function candidates() {
  const rows = await db(
    `rpc/stores_needing_domain`,
    { method: 'POST', body: { p_limit: MAX } },
  );
  return rows ?? [];
}

async function suggest(batch) {
  const list = batch.map((s, i) => `${i}. ${s.name_he}${s.name_en ? ` / ${s.name_en}` : ''}${s.hint ? ` — ${s.hint}` : ''}`).join('\n');
  const prompt = `For each Israeli store / brand / service below, give the domain of its OFFICIAL Israeli website (or its main site if it has no Israeli one), e.g. "castro.com" or "ksp.co.il".
Return null when unsure, when it's a local single-branch business without a site, or when it's an event/show/hotel package rather than a shop. Never guess generic sites (facebook, instagram, wix pages, marketplaces).
${list}`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'ARRAY',
          items: { type: 'OBJECT', properties: { i: { type: 'INTEGER' }, domain: { type: 'STRING', nullable: true }, confidence: { type: 'NUMBER' } }, required: ['i'] },
        },
      },
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (res.status === 429) {
    await sleep(30000);
    return [];
  }
  const j = await res.json();
  return JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]');
}

// Words too common to prove a site belongs to a store.
const GENERIC = new Set(['תיאטרון', 'התיאטרון', 'משק', 'שיווק', 'קבוצת', 'רשת', 'חנות', 'חנויות', 'ישראל', 'בעמ', 'המרכז', 'מרכז', 'מועדון', 'סטודיו', 'הלאומי', 'של', 'the', 'shop', 'store', 'israel', 'group', 'online', 'and', 'co']);

// The site must load and its title / site name / domain must contain the store's name
// (whole name, or a distinctive word of 4+ letters). Descriptions don't count.
async function verify(domain, store) {
  for (const url of [`https://www.${domain}/`, `https://${domain}/`]) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'he-IL,he;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
      if (!res.ok) continue;
      const finalDom = domainOf(res.url);
      if (!finalDom) return null; // redirected to a social/generic site
      const html = (await res.text()).slice(0, 300_000);
      const domToken = finalDom.replace(/\.(co\.il|org\.il|net\.il|com|net|org|il|co|shop|store)$/, '').replace(/[-.]/g, ' ');
      const head = ` ${norm([html.match(/<title[^>]*>([^<]*)/i)?.[1], html.match(/og:site_name["'][^>]*content=["']([^"']+)/i)?.[1], domToken].join(' '))} `;
      const names = [store.name_he, store.name_en, ...(store.aliases ?? [])].map(norm).filter((n) => n.length >= 3);
      const words = names.flatMap((n) => n.split(' ')).filter((w) => w.length >= 4 && !GENERIC.has(w));
      const compact = head.replace(/\s+/g, '');
      if (names.some((n) => head.includes(` ${n} `) || compact.includes(n.replace(/\s+/g, ''))) || words.some((w) => head.includes(w))) return finalDom;
      return null;
    } catch {
      // try next variant
    }
  }
  return null;
}

const list = await candidates();
console.log(`stores to check: ${list.length}`);
let found = 0;
let merged = 0;
for (let i = 0; i < list.length; i += 40) {
  const batch = list.slice(i, i + 40);
  const out = await suggest(batch).catch(() => []);
  for (const r of out) {
    const s = batch[r.i];
    if (!s) continue;
    let dom = r.domain && (r.confidence ?? 1) >= 0.5 ? domainOf(`https://${String(r.domain).replace(/^https?:\/\//, '')}`) : null;
    if (dom) dom = await verify(dom, s);
    if (!dom) continue;
    // Domain already belongs to another store → merge into it.
    const owner = (await db(`stores?select=id,aliases&domains=cs.{${encodeURIComponent(dom)}}&id=neq.${s.id}&limit=1`))?.[0];
    if (owner) {
      await db(`benefits?store_id=eq.${s.id}`, { method: 'PATCH', body: { store_id: owner.id } });
      await db(`stores?id=eq.${owner.id}`, { method: 'PATCH', body: { aliases: [...new Set([...owner.aliases, ...(s.aliases ?? [])])] } });
      await db(`stores?id=eq.${s.id}`, { method: 'DELETE' });
      merged++;
    } else {
      await db(`stores?id=eq.${s.id}`, { method: 'PATCH', body: { domains: [dom] } });
    }
    found++;
    console.log(`  ${s.name_he} → ${dom}${owner ? ' (merged)' : ''}`);
  }
  await db(`rpc/mark_domain_tried`, { method: 'POST', body: { p_ids: batch.map((s) => s.id) } });
  await sleep(4500);
}
console.log(`\nwebsites found: ${found} (${merged} merged into existing stores)`);
