// CalExtra: automatic discounts for Cal Visa holders (merchant directory, form POST, 15 per page).
import { get } from '../lib.mjs';

const BASE = 'https://www.calextra.co.il/BuildaGate5/general2/company_search_tree.php';
const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export async function merchants({ maxPages = 60 } = {}) {
  const out = new Map();
  for (let page = 0; page < maxPages; page++) {
    const fd = new FormData();
    for (const [k, v] of Object.entries({
      NewNameMade: '50', Referral: 'button', FromRec: '', SiteName: 'takti', SearchType: 'All',
      categoryListBoxTown: '0', categoryListBox1: '50', subFirstTownCat: '0', subFirstCat1: '0', freeText1: '', cstFlag: '1',
    })) fd.append(k, v);
    const html = await get(`${BASE}?gP=${page * 15}`, {
      method: 'POST',
      body: fd,
      headers: { Referer: `${BASE}?NewNameMade=2&SiteName=takti` },
      delay: 700,
    }).catch(() => '');
    const rows = [...html.matchAll(/<tr id="ResultRow_(\d+)">([\s\S]*?)(?=<tr id="ResultRow_|<\/table>\s*<\/td>\s*<\/tr>\s*<\/table>|$)/g)];
    let added = 0;
    for (const [, id, body] of rows) {
      if (out.has(id)) continue;
      const pct = body.match(/>(\d{1,2}(?:\.\d)?)%</)?.[1];
      const links = [...body.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1]));
      const name = links[0];
      if (!pct || !name) continue;
      const cats = (links[1] ?? '').replace(/[()]/g, '').replace(/רשימת סניפים/, '').replace(/,\s*$/, '').trim();
      out.set(id, {
        source_id: id,
        title: `${pct}% הנחה אוטומטית בקופה בכרטיס ויזה של כאל`,
        description: cats || null,
        terms: 'ההנחה תינתן למחזיקי כרטיס ויזה של כאל בלבד | שיעור ההנחות עשוי להשתנות',
        source_url: 'https://www.calextra.co.il/',
        store_name: name,
        rules: { discount_kind: 'percent', value: Number(pct), channel: 'store', pay_with_club_card: true },
      });
      added++;
    }
    if (!added) break;
  }
  return [...out.values()];
}
