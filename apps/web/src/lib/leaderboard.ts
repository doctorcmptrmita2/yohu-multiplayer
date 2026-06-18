import { rtHttp } from "./rt";

export interface GlobalRow {
  nickname: string;
  xp: number;
}
export interface GameRow {
  nickname: string;
  wins: number;
}

/** Realtime /leaderboard endpoint'inden global XP + (opsiyonel) oyun bazlı galibiyet. */
export async function fetchLeaderboard(
  game?: string,
): Promise<{ global: GlobalRow[]; game: GameRow[] }> {
  try {
    const url = `${rtHttp()}/leaderboard${game ? `?game=${encodeURIComponent(game)}` : ""}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return { global: [], game: [] };
    return (await res.json()) as { global: GlobalRow[]; game: GameRow[] };
  } catch {
    return { global: [], game: [] };
  }
}
