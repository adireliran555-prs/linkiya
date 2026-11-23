import JSZip from 'jszip';

import { cleanUrl, detectCoupon, extractUrls } from './links';

export type FoundLink = { url: string; note: string; date: string | null; sender: string };
export type ParsedChat = { name: string; links: FoundLink[]; coupons: { code: string; note: string; date: string | null }[] };

// iOS:     [21/10/2026, 9:15:32] Name: text
// Android: 21/10/2026, 9:15 - Name: text   (also 21.10.26 and US m/d/yy variants)
const IOS_LINE = /^\[(\d{1,2})[./](\d{1,2})[./](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?(?:[\s ]?([AP]M))?\]\s([^:]{1,60}):\s?([\s\S]*)$/i;
const ANDROID_LINE = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?:[\s ]?([AP]M))?\s[-–]\s([^:]{1,60}):\s?([\s\S]*)$/i;

function toIso(d: string, m: string, y: string, hh: string, mm: string, ampm?: string): string | null {
  const year = y.length === 2 ? 2000 + Number(y) : Number(y);
  let day = Number(d);
  let month = Number(m);
  // 12-hour clocks come from US-locale exports, which are month-first.
  if ((ampm && month <= 12 && day <= 12) || (month > 12 && day <= 12)) [day, month] = [month, day];
  let hour = Number(hh) % (ampm ? 12 : 24);
  if (ampm?.toUpperCase() === 'PM') hour += 12;
  const date = new Date(year, month - 1, day, hour, Number(mm));
  return isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseChatText(text: string, fileName = ''): ParsedChat {
  const messages: { date: string | null; sender: string; text: string }[] = [];
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    const m = line.match(IOS_LINE) ?? line.match(ANDROID_LINE);
    if (m) {
      messages.push({ date: toIso(m[1], m[2], m[3], m[4], m[5], m[6]), sender: m[7].trim(), text: m[8] });
    } else if (messages.length) {
      messages[messages.length - 1].text += '\n' + raw;
    }
  }
  // Plain text without a recognisable WhatsApp header: treat the whole thing as one message.
  if (!messages.length && text.trim()) messages.push({ date: null, sender: '', text });

  const seen = new Set<string>();
  const links: FoundLink[] = [];
  const coupons: ParsedChat['coupons'] = [];
  for (const msg of messages) {
    const body = msg.text.replace(/‎/g, '').trim();
    const urls = extractUrls(body);
    const note = urls.reduce((acc, u) => acc.split(u).join(' '), body).replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/^[\s.,;:!?\-–]+/, '').trim();
    const cleanNote = /^(<.*>|‎?<מדיה הושמטה>|image omitted|‎?תמונה הושמטה)$/i.test(note) ? '' : note.slice(0, 500);
    for (const u of urls) {
      const url = cleanUrl(u);
      if (seen.has(url)) continue;
      seen.add(url);
      links.push({ url, note: cleanNote, date: msg.date, sender: msg.sender });
    }
    if (!urls.length) {
      const code = detectCoupon(body);
      if (code && !seen.has(`code:${code}`)) {
        seen.add(`code:${code}`);
        coupons.push({ code, note: body.slice(0, 300), date: msg.date });
      }
    }
  }
  return { name: chatNameFromFile(fileName), links, coupons };
}

// Group names may contain a literal "%" ("מבצעים 50%"), which decodeURIComponent rejects.
function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function chatNameFromFile(fileName: string): string {
  let n = safeDecode(fileName.split('/').pop() ?? '')
    .replace(/\.(zip|txt)$/i, '')
    .replace(/^_?chat$/i, '');
  n = n
    .replace(/^WhatsApp Chat( with|\s*-)?\s*/i, '')
    .replace(/^צ['׳]אט WhatsApp עם\s*/, '')
    .replace(/^שיחת WhatsApp עם\s*/, '')
    .replace(/^‏?צ'אט\s*/, '')
    .trim();
  return n.slice(0, 60);
}

/** Accepts a WhatsApp export as .zip (base64) or plain .txt. */
export async function parseExport(base64OrText: string, fileName: string, isZip: boolean): Promise<ParsedChat> {
  if (!isZip) return parseChatText(base64OrText, fileName);
  const zip = await JSZip.loadAsync(base64OrText, { base64: true });
  const txt = Object.values(zip.files).find((f) => !f.dir && /\.txt$/i.test(f.name));
  if (!txt) return { name: chatNameFromFile(fileName), links: [], coupons: [] };
  return parseChatText(await txt.async('string'), fileName);
}
