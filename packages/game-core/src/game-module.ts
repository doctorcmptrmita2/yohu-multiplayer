/**
 * GameModule — projenin can damarı.
 *
 * Her oyun bu arayüzü implemente eder. Çekirdek (RoomManager, gateway, lobby,
 * leaderboard) GameModule'ü bilir ama oyunun *içini* bilmez. Yeni oyun eklemek =
 * bu arayüzü doldurmak + bir React render component'i yazmak. Çekirdeğe dokunulmaz.
 *
 * KURALLAR:
 *  - reduce() SAF olmalı: yan etki yok, aynı (state, action) → aynı sonuç.
 *  - Otorite server'dadır: client "şunu yapmak istiyorum" der, reduce karar verir.
 *  - Gizli bilgi (el, gemi konumu) view() ile maskelenir; tam state asla client'a gitmez.
 */

import type { PlayerId, BotLevel } from "@yohu/protocol";
import type { SeededRng } from "./rng.js";

export type { BotLevel };

/** Maça oturmuş bir oyuncu/koltuk. */
export interface PlayerSeat {
  seat: number;
  playerId: PlayerId;
  nickname: string;
  isBot: boolean;
}

/** reduce() sonucu yayılan, animasyon/efekt tetikleyen olay (oyun-spesifik). */
export interface GameEvent {
  type: string;
  [key: string]: unknown;
}

export type ReduceResult<TState> =
  | {
      ok: true;
      state: TState;
      events: GameEvent[];
      /**
       * true ise Room tam state snapshot'ı YAYINLAMAZ, yalnızca `events` iletilir.
       * Yüksek-frekanslı, durumu önemsiz olaylar için (çizim stroke'ları gibi).
       */
      silent?: boolean;
    }
  | { ok: false; reason: string };

export interface GameOutcome {
  winners: PlayerId[];
  scores: Record<PlayerId, number>;
}

export interface GameModule<
  TState = unknown,
  TAction = unknown,
  TConfig = Record<string, unknown>,
> {
  readonly id: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly supportsBots: boolean;
  readonly supportsLocal: boolean;

  /** Config'in geçerli/eksiksiz halini döndür (varsayılanları doldur). */
  defaultConfig(): TConfig;

  /** Yeni maç başlangıç state'i. RNG server-authoritative rastgelelik içindir. */
  init(config: TConfig, players: PlayerSeat[], rng: SeededRng): TState;

  /**
   * Aksiyonu doğrula + uygula. SAF. Authoritative karar burada verilir.
   * Sıra kontrolü, legal-move kontrolü, vs. hepsi burada.
   */
  reduce(state: TState, action: TAction, by: PlayerId, rng: SeededRng): ReduceResult<TState>;

  /** Maç bitti mi? null = devam ediyor. */
  outcome(state: TState): GameOutcome | null;

  /** Belirli oyuncuya gönderilecek görünür state (gizli bilgi maskelenir). */
  view(state: TState, forPlayer: PlayerId): unknown;

  /** Bot bu durumda ne oynar? (supportsBots ise zorunlu) */
  botMove?(state: TState, seat: PlayerSeat, level: BotLevel, rng: SeededRng): TAction | null;

  /** Süre dolunca otomatik aksiyon. 'forfeit' = oyuncu yenik sayılır. */
  onTimeout?(state: TState, seat: PlayerSeat): TAction | "forfeit";

  /**
   * Zamanlayıcı destekli oyunlar için. Bir sonraki otomatik ilerlemenin mutlak
   * zaman damgası (ms, Date.now ölçeği) veya null (zamanlayıcı yok). Room bu ana
   * timer kurar ve geldiğinde onDeadline çağırır. (tur süresi, satranç saati...)
   */
  nextDeadline?(state: TState): number | null;

  /** Zamanlayıcı dolunca state'i ilerlet (tur bitir, faz geçir). */
  onDeadline?(state: TState): ReduceResult<TState>;
}

/**
 * Tip silme yardımcı — heterojen modülleri tek kayıt defterinde tutmak için.
 * Config'te `any`: her oyunun kendi config arayüzü (interface) buraya sığsın.
 * Otorite/güvenlik reduce() içinde; bu alias yalnızca depolama/dağıtım için.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameModule = GameModule<any, any, any>;
