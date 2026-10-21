// Max: campaign benefits (rich fine print) + "הנחות למשלמים בנייד" in-store discounts (structured %).
import { get, sleep } from '../lib.mjs';

const API = 'https://www.max.co.il/api';
const strip = (h) => String(h ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').trim();

export async function campaigns() {
  const lobby = (await get(`${API}/benefits/getLobby`, { json: true })).result;
  const cats = [...new Set([...(lobby.navBarCategories ?? []), ...(lobby.categories ?? [])].map((c) => c.urlName).filter(Boolean))];
  const all = new Map();
  for (const c of cats) {
    for (let p = 0; p < 15; p++) {
      const j = await get(
        `${API}/benefits/getCategoriesLobby?isMobile=false&page=${p}&loadLobby=false&category=${encodeURIComponent(c.toLowerCase())}&club=undefined&region=undefined`,
        { json: true, delay: 500 },
      ).catch(() => null);
      const res = j?.result;
      if (!res) break;
      for (const b of res.benefits ?? []) all.set(b.id, b);
      if (res.isLast || !(res.benefits ?? []).length) break;
    }
  }
  return [...all.values()].map((b) => {
    const biz = b.business?.[0];
    const ch = b.benefitChannel ?? {};
    return {
      source_id: `c${b.id}`,
      title: [b.subTitle, b.title].filter(Boolean).join(' — '),
      description: strip(ch.description),
      terms: [strip(ch.asteriskText), strip(ch.howItWorks)].filter(Boolean).join('\n'),
      source_url: `https://www.max.co.il/benefits/${b.urlName ?? ''}`,
      store_name: biz?.businessName || b.title?.split(/\s*[-–]\s*/).pop()?.trim(),
      store_domain: biz?.businessWebsite || null,
      valid_until: b.publishingExpirationDate?.slice(0, 10) ?? null,
    };
  });
}

export async function mobileDiscounts({ maxPages = 1200 } = {}) {
  const out = [];
  for (let p = 0; p < maxPages; p++) {
    const j = await get(`${API}/benefitsPlus/getDiscountsPlus?isMobile=false&page=${p}&loadLobby=${p === 0}`, { json: true, delay: 350 }).catch(() => null);
    const r = j?.result;
    if (!r) break;
    for (const d of r.discounts ?? []) {
      const city = d.business?.city ? ` (${d.business.city})` : '';
      out.push({
        source_id: `d${d.business?.id ?? d.id ?? d.name}-${d.discountPercent}`,
        title: `${d.discountPercent}% הנחה בתשלום בנייד ב-max${city}`,
        description: strip(d.description),
        terms: strip(d.importantInformation),
        source_url: 'https://www.max.co.il/benefits/bizplus',
        store_name: (/^dis_/.test(d.name ?? '') ? d.title : d.name || d.title || '').trim(),
        store_domain: d.businessWebsite || null,
        // Already structured: skip AI for these.
        rules: { discount_kind: 'percent', value: Number(d.discountPercent) || null, channel: 'store', pay_with_club_card: true },
      });
    }
    if (r.isLast || !(r.discounts ?? []).length) break;
    if (p % 100 === 99) await sleep(5000);
  }
  return out;
}
