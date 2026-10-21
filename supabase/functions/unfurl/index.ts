// Fetches link metadata (title, description, image) and copies the preview image into
// the public `thumbs` bucket, because Instagram/Facebook CDN image URLs expire.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Meta platforms only serve OpenGraph tags to their own crawler UA.
const CRAWLER_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

type Meta = { title?: string; description?: string; image?: string; site_name?: string; url: string; domain: string; price?: number; currency?: string };

// Product price from OpenGraph/product meta or schema.org JSON-LD.
function extractPrice(html: string): { price?: number; currency?: string } {
  const num = (s?: string) => {
    if (!s) return undefined;
    const n = Number(s.replace(/[^\d.,]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 && n < 1_000_000 ? n : undefined;
  };
  let price = num(metaTag(html, ["product:price:amount", "og:price:amount", "twitter:data1"]));
  let currency = metaTag(html, ["product:price:currency", "og:price:currency"]);
  if (!price) {
    const m = html.match(/"price"\s*:\s*"?([\d.,]+)"?/) ?? html.match(/itemprop=["']price["'][^>]*content=["']([\d.,]+)/i);
    price = num(m?.[1]);
    currency ??= html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/)?.[1];
  }
  return price ? { price, currency: currency ?? "ILS" } : {};
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .trim();
}

function metaTag(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i");
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i");
    const m = html.match(re1) ?? html.match(re2);
    if (m?.[1]) return decodeEntities(m[1]);
  }
}

async function readHtml(res: Response): Promise<string> {
  const buf = new Uint8Array(await res.arrayBuffer()).slice(0, 1_500_000);
  const ctCharset = res.headers.get("content-type")?.match(/charset=([\w-]+)/i)?.[1];
  let charset = ctCharset;
  if (!charset) {
    const head = new TextDecoder("latin1").decode(buf.slice(0, 4096));
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  }
  try {
    return new TextDecoder(charset ?? "utf-8").decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

async function oembed(endpoint: string, url: string): Promise<Partial<Meta> | null> {
  try {
    const r = await fetch(`${endpoint}?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, image: j.thumbnail_url, site_name: j.provider_name, description: j.author_name };
  } catch {
    return null;
  }
}

async function scrape(url: string): Promise<Meta> {
  const host = new URL(url).hostname.replace(/^www\./, "");
  // YouTube/TikTok block datacenter IPs on the page itself but serve oEmbed fine.
  if (/youtube\.com|youtu\.be/.test(host)) {
    const o = await oembed("https://www.youtube.com/oembed", url);
    if (o?.title) return { url, domain: host, ...o, site_name: "YouTube" };
  }
  if (/tiktok\.com/.test(host)) {
    const o = await oembed("https://www.tiktok.com/oembed", url);
    if (o?.title) return { url, domain: host, ...o, site_name: "TikTok" };
  }
  const isMeta = /(instagram\.com|facebook\.com|fb\.watch|fb\.com|threads\.net)$/.test(host);
  const res = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": isMeta ? CRAWLER_UA : BROWSER_UA, "Accept-Language": "he-IL,he;q=0.9,en;q=0.8" },
    signal: AbortSignal.timeout(9000),
  });
  const finalUrl = res.url || url;
  const domain = new URL(finalUrl).hostname.replace(/^www\./, "");
  const out: Meta = { url: finalUrl, domain };

  if (/accounts\/login|google\.com\/sorry/.test(finalUrl)) {
    await res.body?.cancel();
    return { url, domain: host };
  }
  if (res.headers.get("content-type")?.includes("html")) {
    const html = await readHtml(res);
    out.title ??= metaTag(html, ["og:title", "twitter:title"]) ??
      (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] && decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)![1]));
    out.description ??= metaTag(html, ["og:description", "twitter:description", "description"]);
    out.image ??= metaTag(html, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]);
    out.site_name ??= metaTag(html, ["og:site_name", "application-name"]);
    Object.assign(out, extractPrice(html));
    if (out.image && !/^https?:/.test(out.image)) out.image = new URL(out.image, finalUrl).toString();
  } else {
    await res.body?.cancel();
  }
  return out;
}

async function storeImage(admin: ReturnType<typeof createClient>, imageUrl: string): Promise<string | undefined> {
  try {
    const r = await fetch(imageUrl, { headers: { "User-Agent": BROWSER_UA }, signal: AbortSignal.timeout(8000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !type.startsWith("image/")) return;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.byteLength > 2_500_000) return imageUrl;
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(imageUrl.split("?")[0]))))
      .map((b) => b.toString(16).padStart(2, "0")).join("");
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const path = `${hash}.${ext}`;
    const { error } = await admin.storage.from("thumbs").upload(path, bytes, { contentType: type, upsert: true });
    if (error) return imageUrl;
    return admin.storage.from("thumbs").getPublicUrl(path).data.publicUrl;
  } catch {
    return;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  // `meta` lets the app send what it scraped on-device (Instagram blocks cloud IPs);
  // the server then only persists the image and writes the item.
  const { url, item_id, meta: clientMeta } = await req.json().catch(() => ({}));
  if (typeof url !== "string" || !/^https?:\/\//i.test(url) || isPrivateHost(url)) return json({ error: "bad_url" }, 400);

  // Only items the caller can see; storage writes happen only for those.
  let item: Record<string, unknown> | null = null;
  if (typeof item_id === "string") {
    const { data } = await userClient.from("items").select("id,kind,title,description,image_url,site_name,price").eq("id", item_id).maybeSingle();
    if (!data) return json({ error: "not_found" }, 404);
    item = data;
  }

  let meta: Meta;
  if (clientMeta && (clientMeta.title || clientMeta.image)) {
    meta = {
      url,
      domain: new URL(url).hostname.replace(/^www\./, ""),
      title: typeof clientMeta.title === "string" ? clientMeta.title : undefined,
      description: typeof clientMeta.description === "string" ? clientMeta.description : undefined,
      image: typeof clientMeta.image === "string" && /^https:\/\//.test(clientMeta.image) && !isPrivateHost(clientMeta.image) ? clientMeta.image : undefined,
      site_name: typeof clientMeta.site_name === "string" ? clientMeta.site_name : undefined,
      price: typeof clientMeta.price === "number" && clientMeta.price > 0 && clientMeta.price < 1_000_000 ? clientMeta.price : undefined,
      currency: typeof clientMeta.currency === "string" ? clientMeta.currency.slice(0, 3) : undefined,
    };
  } else {
    try {
      meta = await scrape(url);
    } catch {
      meta = { url, domain: new URL(url).hostname.replace(/^www\./, "") };
    }
  }
  if (meta.title) meta.title = meta.title.slice(0, 300);
  if (meta.description) meta.description = meta.description.slice(0, 1000);

  if (item) {
    if (meta.image && !item.image_url) {
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      meta.image = await storeImage(admin, meta.image);
    }
    // Fill only empty fields; coupons/notes keep their own text (only a thumbnail is added).
    const patch: Record<string, unknown> = { domain: meta.domain, meta_status: meta.title || meta.image ? "done" : "failed" };
    if (!item.image_url && meta.image) patch.image_url = meta.image;
    if (item.kind === "link") {
      if (!item.title && meta.title) patch.title = meta.title;
      if (!item.description && meta.description) patch.description = meta.description;
      if (!item.site_name && meta.site_name) patch.site_name = meta.site_name;
      if (item.price == null && meta.price) {
        patch.price = meta.price;
        patch.currency = meta.currency ?? "ILS";
      }
    }
    // Through the caller's client so RLS decides who may edit it.
    await userClient.from("items").update(patch).eq("id", item_id);
  }
  return json(meta);
});

function isPrivateHost(u: string): boolean {
  try {
    const h = new URL(u).hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".") && !h.includes(":")) return true;
    if (/^(10|127|0)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
    if (/^(::1|fc|fd|fe80)/.test(h)) return true;
    return false;
  } catch {
    return true;
  }
}
