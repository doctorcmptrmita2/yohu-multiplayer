/**
 * @yohu/protocol — Client ↔ Realtime WebSocket sözleşmesi.
 *
 * TEK KAYNAK. Hem web (client) hem realtime (server) bu tipleri paylaşır.
 * Oyun-spesifik `action` / `event` payload'ları burada `unknown`'dur; onları
 * ilgili GameModule doğrular ve yorumlar (bkz. @yohu/game-core).
 */

export const PROTOCOL_VERSION = 1;

// ---------------------------------------------------------------------------
// Ortak kimlikler
// ---------------------------------------------------------------------------

export type PlayerId = string;
export type RoomCode = string;

export type RoomType = "private" | "public" | "matchmaking" | "bot";

export type RoomStatus =
  | "waiting" // oyuncu bekleniyor
  | "ready" // herkes hazır, host başlatabilir
  | "playing"
  | "finished";

export interface SeatInfo {
  seat: number;
  playerId: PlayerId | null; // boş koltuk = null
  nickname: string | null;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  avatar: string | null; // kuşanılan avatar emojisi (kozmetik)
}

export interface RoomSnapshot {
  code: RoomCode;
  gameId: string;
  type: RoomType;
  status: RoomStatus;
  hostId: PlayerId | null;
  seats: SeatInfo[];
  config: Record<string, unknown>;
  /** GameModule.view(state, you) — sadece sizin görebildiğiniz oyun durumu. */
  gameView: unknown | null;
}

// ---------------------------------------------------------------------------
// Client → Server
// ---------------------------------------------------------------------------

export type ClientMessage =
  | { t: "join_room"; roomCode: RoomCode; nickname?: string }
  | { t: "leave_room" }
  | { t: "ready"; value: boolean }
  | { t: "start_game" } // sadece host
  | { t: "add_bot"; seat?: number; level?: BotLevel } // sadece host
  | { t: "remove_bot"; seat: number } // sadece host
  | { t: "game_action"; action: unknown } // GameModule doğrular
  | { t: "rematch" }
  | { t: "chat"; text: string }
  | { t: "ping"; ts: number };

export type BotLevel = "easy" | "medium" | "hard" | "expert";

// ---------------------------------------------------------------------------
// Server → Client
// ---------------------------------------------------------------------------

export type ServerMessage =
  | { t: "welcome"; you: PlayerId; protocol: number }
  | { t: "room_state"; snapshot: RoomSnapshot } // tam state (join / reconnect / büyük değişim)
  | { t: "patch"; ops: JsonPatchOp[] } // küçük delta
  | { t: "game_event"; event: unknown } // animasyon tetikleyici (zar attı, taş yakaladı, stroke)
  | { t: "chat"; from: PlayerId; nickname: string; text: string; ts: number }
  | { t: "match_over"; result: MatchResult }
  | { t: "unlocked"; achievements: AchievementDef[] } // yeni açılan başarımlar (maç sonrası)
  | { t: "error"; code: ErrorCode; message: string }
  | { t: "pong"; ts: number };

export interface MatchResult {
  winners: PlayerId[];
  scores: Record<PlayerId, number>;
  /** Oyuncuya gösterilecek XP (Faz 1: sadece gösterim). */
  xp: Record<PlayerId, number>;
}

export type ErrorCode =
  | "bad_message"
  | "unauthorized"
  | "room_not_found"
  | "room_full"
  | "not_host"
  | "not_your_turn"
  | "illegal_action"
  | "game_not_started"
  | "internal";

// ---------------------------------------------------------------------------
// Başarımlar (achievements) — katalog hem web hem realtime tarafından paylaşılır
// ---------------------------------------------------------------------------

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_match", title: "İlk Adım", description: "İlk maçını oyna.", icon: "🎮" },
  { id: "first_win", title: "İlk Zafer", description: "İlk maçını kazan.", icon: "🥇" },
  { id: "veteran", title: "Gazi", description: "Toplam 10 galibiyet al.", icon: "🎖️" },
  { id: "champion", title: "Şampiyon", description: "Toplam 50 galibiyet al.", icon: "👑" },
  { id: "explorer", title: "Kaşif", description: "4 farklı oyun oyna.", icon: "🧭" },
  { id: "polyglot", title: "Çok Yönlü", description: "3 farklı oyunda galibiyet al.", icon: "🌟" },
];

export function achievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

// ---------------------------------------------------------------------------
// Kozmetik dükkânı — avatarlar (coin ile alınır). Katalog web + realtime paylaşır.
// ---------------------------------------------------------------------------

export interface ShopItem {
  id: string;
  name: string;
  icon: string; // avatar emojisi
  price: number; // coin
}

/** Maç başına coin ödülü. */
export const COIN_REWARD = { win: 25, draw: 15, loss: 8 } as const;

export const DEFAULT_AVATAR_ID = "av_smile";

export const SHOP_ITEMS: ShopItem[] = [
  { id: "av_smile", name: "Gülümseme", icon: "🙂", price: 0 }, // varsayılan, herkeste açık
  { id: "av_ghost", name: "Hayalet", icon: "👻", price: 80 },
  { id: "av_robot", name: "Robot", icon: "🤖", price: 100 },
  { id: "av_cool", name: "Havalı", icon: "😎", price: 120 },
  { id: "av_fox", name: "Tilki", icon: "🦊", price: 150 },
  { id: "av_alien", name: "Uzaylı", icon: "👽", price: 180 },
  { id: "av_dragon", name: "Ejderha", icon: "🐉", price: 250 },
  { id: "av_crown", name: "Kral", icon: "👑", price: 400 },
];

export function shopItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((s) => s.id === id);
}

/** Avatar id → emoji (bilinmeyen/boşsa varsayılan). */
export function avatarEmoji(id: string | null | undefined): string {
  return shopItemById(id ?? DEFAULT_AVATAR_ID)?.icon ?? "🙂";
}

// ---------------------------------------------------------------------------
// Minimal JSON-Patch (RFC 6902 alt kümesi) — delta senkron için
// ---------------------------------------------------------------------------

export type JsonPatchOp =
  | { op: "replace"; path: string; value: unknown }
  | { op: "add"; path: string; value: unknown }
  | { op: "remove"; path: string };

// ---------------------------------------------------------------------------
// Tip-güvenli serialize/parse yardımcıları
// ---------------------------------------------------------------------------

export function encode(msg: ServerMessage | ClientMessage): string {
  return JSON.stringify(msg);
}

export function decodeClient(raw: string): ClientMessage | null {
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj.t === "string") return obj as ClientMessage;
    return null;
  } catch {
    return null;
  }
}

export function decodeServer(raw: string): ServerMessage | null {
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj.t === "string") return obj as ServerMessage;
    return null;
  } catch {
    return null;
  }
}
