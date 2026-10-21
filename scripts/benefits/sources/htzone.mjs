// Hitechzone: public "pay with the club card" benefits (sale page 62) + per-benefit detail pages.
import { get } from '../lib.mjs';

const strip = (s) => String(s ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

export async function sale({ pageId = 62 } = {}) {
  const body = new URLSearchParams({ act: 'get_sale_html', start: 0, count: 500, filter: 1, page_id: pageId, max_price: '', min_price: '', brand: '[]', date: '[]', area: '[]', category: '[]', file: 'sale' });
  const j = await get('https://www.htzone.co.il/_ajax/ajax.index.php', {
    json: true,
    method: 'POST',
    body,
    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Referer: `https://www.htzone.co.il/sale/${pageId}` },
  });
  const items = String(j.sale_html ?? '')
    .split(/<a href=/)
    .slice(1)
    .map((c) => ({
      id: (c.match(/data-item='(\d+)'/) || [])[1],
      name: strip((c.match(/item_name='([^']*)'/) || [])[1] || ''),
      subtitle: strip((c.match(/<div class="item_text">\s*<div>[^<]*<\/div>\s*<div>([\s\S]*?)<\/div>/) || [])[1] || ''),
      discount: strip((c.match(/<div class="item_price">([\s\S]*?)<p/) || [])[1] || ''),
      cardOnly: /creditCard/.test(c),
    }))
    .filter((x) => x.id && x.name);

  const out = [];
  for (const it of items) {
    const h = await get(`https://www.htzone.co.il/benefit/${it.id}/`, { delay: 1200 }).catch(() => '');
    const fine = (h.match(/\*\s*הנחה[\s\S]*?(?=<\/)/) || [''])[0];
    const desc = strip((h.match(/<div id="productInfoBox"[\s\S]*?<p>([\s\S]*?)<\/p>/) || [])[1] || '');
    const links = [...h.matchAll(/<a class="buttonLink" href="([^"]+)"/g)].map((m) => m[1]).filter((u) => /^https?:/.test(u) && !/htzone/.test(u));
    const until = (fine.match(/בתוקף עד ליום\s*(\d{1,2})-(\d{1,2})-(\d{4})/) || []).slice(1);
    out.push({
      source_id: it.id,
      title: [it.discount, it.name].filter(Boolean).join(' — '),
      description: [it.subtitle, desc].filter(Boolean).join('\n'),
      terms: [strip(fine), it.cardOnly ? 'בתשלום בכרטיס הייטקזון בלבד' : ''].filter(Boolean).join('\n'),
      source_url: `https://www.htzone.co.il/benefit/${it.id}/`,
      store_name: it.name.split(/\s[-–|]\s/)[0],
      store_domain: links[0] ?? null,
      valid_until: until.length === 3 ? `${until[2]}-${until[1].padStart(2, '0')}-${until[0].padStart(2, '0')}` : null,
    });
  }
  return out;
}
