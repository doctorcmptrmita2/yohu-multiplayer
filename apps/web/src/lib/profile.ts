import { rtHttp } from "./rt";

export interface MatchRow {
  gameId: string;
  endedAt: string;
  result: "win" | "loss" | "draw";
  score: number;
  xpEarned: number;
}

export interface MeData {
  nick: string;
  type: "guest" | "user";
  xp: number;
  coins: number;
  avatar: string; // kuşanılan item id
  inventory: string[]; // sahip olunan item id'leri
  matches: MatchRow[];
  achievements: string[]; // açık başarım id'leri
}

/** Kimlik doğrulanmış profil verisi (XP + maç geçmişi). */
export async function fetchMe(token: string): Promise<MeData | null> {
  try {
    const res = await fetch(`${rtHttp()}/me?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as MeData;
  } catch {
    return null;
  }
}
