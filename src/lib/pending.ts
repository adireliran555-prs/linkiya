// A share/invite/import link that arrived while logged out, replayed after login.
let pending: string | null = null;

export function setPendingHref(href: string) {
  pending = href;
}

export function peekPendingHref(): string | null {
  return pending;
}

export function takePendingHref(): string | null {
  const h = pending;
  pending = null;
  return h;
}
