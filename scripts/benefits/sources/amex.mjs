// American Express Israel rewards site: each category page embeds its data as `window.epi = {...}`.
import { get } from '../lib.mjs';

const CATS = ['restaurants-cafes', 'pointsandbonus', 'culture', 'vacation', 'cinema', 'boticwine', 'gold', 'platina', 'lounges', 'International-Partners', 'airportbenefit'];
const strip = (h) => String(h ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').trim();

export async function rewards({ host = 'https://rewards.americanexpress.co.il' } = {}) {
  const all = new Map();
  const add = (b) => {
    if (!b?.BenefitId) return;
    all.set(b.BenefitId, b);
    for (const k of b.ChildBenefits ?? []) add(k);
  };
  for (const c of CATS) {
    const html = await get(`${host}/parentcategories/${c}/`, { delay: 800 }).catch(() => '');
    const m = html.match(/window\.epi = ([\s\S]*?);\s*\}\s*catch/);
    if (!m) continue;
    const cp = JSON.parse(m[1]).CurrentPage ?? {};
    for (const b of [...(cp.Benefits ?? []), ...(cp.PromoBenefits ?? [])]) add(b);
  }
  return [...all.values()]
    .filter((b) => !b.OutOfStock)
    .map((b) => {
      const hrefs = [...String(b.BenefitAcquireDescText ?? '').matchAll(/href="(https?:\/\/[^"]+)"/g)].map((x) => x[1]).filter((u) => !/americanexpress|isracard/.test(u));
      return {
        source_id: String(b.BenefitId),
        title: [b.MobileBenefitName, b.RegularBenefitDesc].filter(Boolean).join(' — '),
        description: strip(b.BenefitPageDescText),
        terms: [strip(b.BenefitConditionText), strip(b.BenefitAcquireDescText)].filter(Boolean).join('\n'),
        source_url: b.LinkUrl ? new URL(b.LinkUrl, host).toString() : host,
        store_name: null, // left to extraction (titles look like "אתר טרמינל X - …")
        store_domain: hrefs[0] ?? null,
      };
    });
}
