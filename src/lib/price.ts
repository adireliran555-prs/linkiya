// Product price from a shop page, most reliable source first:
//   1. schema.org JSON-LD (Product → offers.price / lowPrice) — what shops publish for Google Shopping
//   2. OpenGraph / product meta tags
//   3. microdata (itemprop="price")
//   4. last resort: the first "price": value in inline JSON
// NOTE: supabase/functions/unfurl/index.ts carries a copy of this (Deno can't import app code).

export type Price = { price?: number; currency?: string };

const num = (v: unknown) => {
  if (v == null) return undefined;
  const s = String(v).trim();
  // "1,299.90" / "1.299,90" / "₪ 469.5"
  const cleaned = s.replace(/[^\d.,]/g, '');
  const normalized = /,\d{1,2}$/.test(cleaned) ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) && n > 1 && n < 1_000_000 ? n : undefined; // 0/1 are quantities or placeholders
};

function fromOffers(o: unknown): Price {
  const offers = Array.isArray(o) ? o : o ? [o] : [];
  for (const raw of offers) {
    const off = raw as Record<string, unknown>;
    const spec = (off.priceSpecification ?? {}) as Record<string, unknown>;
    const price = num(off.price) ?? num(off.lowPrice) ?? num(spec.price);
    if (price) return { price, currency: String(off.priceCurrency ?? spec.priceCurrency ?? 'ILS').slice(0, 3) };
  }
  return {};
}

function walk(node: unknown, depth = 0): Price {
  if (!node || typeof node !== 'object' || depth > 6) return {};
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = walk(n, depth + 1);
      if (r.price) return r;
    }
    return {};
  }
  const o = node as Record<string, unknown>;
  const type = ([] as unknown[]).concat(o['@type'] ?? []).map(String);
  if (type.some((t) => /Product|Offer|AggregateOffer/i.test(t))) {
    const r = type.some((t) => /Offer/i.test(t)) ? fromOffers(o) : fromOffers(o.offers);
    if (r.price) return r;
  }
  for (const k of ['@graph', 'mainEntity', 'itemListElement', 'offers']) {
    const r = walk(o[k], depth + 1);
    if (r.price) return r;
  }
  return {};
}

export function extractPrice(html: string, metaTag: (html: string, keys: string[]) => string | undefined): Price {
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const r = walk(JSON.parse(m[1].trim()));
      if (r.price) return r;
    } catch {
      // malformed JSON-LD is common; keep looking
    }
  }
  const metaPrice = num(metaTag(html, ['product:price:amount', 'og:price:amount']));
  if (metaPrice) return { price: metaPrice, currency: metaTag(html, ['product:price:currency', 'og:price:currency']) ?? 'ILS' };
  const micro = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i) ?? html.match(/content=["']([\d.,]+)["'][^>]*itemprop=["']price["']/i);
  if (num(micro?.[1])) return { price: num(micro![1]), currency: html.match(/itemprop=["']priceCurrency["'][^>]*content=["']([A-Z]{3})/i)?.[1] ?? 'ILS' };
  const loose = html.match(/"(?:price|finalPrice|final_price|salePrice)"\s*:\s*"?([\d.,]+)"?/);
  if (num(loose?.[1])) return { price: num(loose![1]), currency: html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/)?.[1] ?? 'ILS' };
  return {};
}
