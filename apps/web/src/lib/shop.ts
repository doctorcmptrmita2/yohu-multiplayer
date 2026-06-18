import { rtHttp } from "./rt";
import { getIdentity } from "./identity";

async function post(path: string, itemId: string): Promise<{ ok: boolean; error?: string; coins?: number; inventory?: string[]; avatar?: string }> {
  const id = getIdentity();
  if (!id) return { ok: false, error: "no_identity" };
  try {
    const res = await fetch(`${rtHttp()}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: id.token, itemId }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error };
    return { ok: true, ...data };
  } catch {
    return { ok: false, error: "network" };
  }
}

export function buyItem(itemId: string) {
  return post("/shop/buy", itemId);
}

export async function equipItem(itemId: string) {
  const r = await post("/shop/equip", itemId);
  return r;
}

export const SHOP_ERROR_TR: Record<string, string> = {
  insufficient_coins: "Yetersiz coin.",
  already_owned: "Zaten sahipsin.",
  not_owned: "Önce satın al.",
  no_identity: "Önce bir oyun aç (kimlik gerekli).",
};
