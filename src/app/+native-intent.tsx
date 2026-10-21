// Maps incoming system URLs onto routes:
// - linkiya://save?url=…&text=…  (iOS share extension) → /save
// - file:///…/Inbox/chat.zip     (WhatsApp "Export chat" → Linkiya) → /import
// - linkiya://join/CODE          (invite links) → /join
// - linkiya://dataUrl=…          (Android share-intent module) → home; the provider reads it
import { setPendingHref } from '@/lib/pending';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (/^file:\/\//i.test(path)) {
      const name = decodeURIComponent(path.split('/').pop() ?? '');
      return remember(`/import?file=${encodeURIComponent(path)}&name=${encodeURIComponent(name)}`);
    }
    if (path.includes('dataUrl=')) return '/';
    const join = path.match(/(?:^|\/)(?:join|j)\/([A-Za-z0-9]{4,10})/);
    if (join) return remember(`/join?code=${join[1].toUpperCase()}`);
    if (/^(?:linkiya:\/\/|\/)?save\b/.test(path)) return remember(path.startsWith('/') ? path : `/${path.replace(/^linkiya:\/\//, '')}`);
    return path;
  } catch {
    return '/';
  }
}

// Logged-out users land on the welcome screen; the layout replays this after login.
function remember(href: string) {
  setPendingHref(href);
  return href;
}
