import { rtHttp } from "./rt";

export interface Identity {
  token: string;
  nick: string;
  sub: string;
  type: "guest" | "user";
}

const KEY = "yohu_identity";

export function getIdentity(): Identity | null {
  try {
    const s = localStorage.getItem(KEY);
    return s ? (JSON.parse(s) as Identity) : null;
  } catch {
    return null;
  }
}

export function storeIdentity(id: Identity): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(id));
  } catch {
    /* ignore */
  }
}

export function clearIdentity(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Mevcut kimliği döndür; yoksa realtime'dan misafir token'ı al ve sakla.
 * Kimlik (misafir ya da kullanıcı) reload'lar arası sabit kalır.
 */
export async function ensureIdentity(): Promise<Identity | null> {
  const cur = getIdentity();
  if (cur) return cur;
  try {
    const res = await fetch(`${rtHttp()}/guest`);
    if (!res.ok) return null;
    const data = (await res.json()) as { token: string; nick: string; sub: string };
    const id: Identity = { token: data.token, nick: data.nick, sub: data.sub, type: "guest" };
    storeIdentity(id);
    return id;
  } catch {
    return null;
  }
}
