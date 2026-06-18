import {
  type AnyGameModule,
  type PlayerSeat,
  SeededRng,
  makeSeed,
} from "@yohu/game-core";
import {
  type RoomSnapshot,
  type RoomType,
  type RoomStatus,
  type SeatInfo,
  type BotLevel,
  type MatchResult,
} from "@yohu/protocol";
import type { Connection } from "./connection.js";
import { makeBotId } from "./ids.js";

// Yeniden bağlanma penceresi (PRD: 2 dk; demo için kısa, env ile ayarlanır).
const RECONNECT_MS = Number(process.env.RT_RECONNECT_MS ?? 30_000);

interface Seat {
  seat: number;
  playerId: string | null;
  nickname: string | null;
  isBot: boolean;
  botLevel: BotLevel;
  ready: boolean;
}

/** Maç sonu, oyuncu başına özet (kalıcılık için). */
export interface SeatResult {
  playerId: string;
  nickname: string;
  seat: number;
  isBot: boolean;
  result: "win" | "loss" | "draw";
  score: number;
  xpEarned: number;
}

export interface RoomOptions {
  code: string;
  module: AnyGameModule;
  type: RoomType;
  config: Record<string, unknown>;
  /** Maç bitince çağrılır (Postgres'e yazım buradan tetiklenir). */
  onMatchOver?: (room: Room, result: MatchResult, players: SeatResult[]) => void;
}

/**
 * Bir oyun odası. Tek bir GameModule örneğini barındırır, koltukları yönetir,
 * sıra/bot/timeout döngüsünü çevirir ve state'i üyelere yayınlar.
 *
 * Sprint 0/1: tamamen in-memory. Faz 2: Redis (reconnect/TTL) + Postgres (sonuç).
 */
export class Room {
  readonly code: string;
  readonly module: AnyGameModule;
  readonly type: RoomType;
  config: Record<string, unknown>;

  status: RoomStatus = "waiting";
  hostId: string | null = null;

  private seats: Seat[];
  private connections = new Map<string, Connection>(); // playerId → Connection (insanlar)
  private gameState: unknown = null;
  private rng = new SeededRng(makeSeed());
  private botTimers = new Set<NodeJS.Timeout>();
  private deadlineTimer: NodeJS.Timeout | null = null;
  /** Maç sırasında kopanlar için yeniden bağlanma penceresi (playerId → timer). */
  private reconnectTimers = new Map<string, NodeJS.Timeout>();
  private readonly onMatchOver?: (room: Room, result: MatchResult, players: SeatResult[]) => void;

  constructor(opts: RoomOptions) {
    this.code = opts.code;
    this.module = opts.module;
    this.type = opts.type;
    this.config = opts.config;
    this.onMatchOver = opts.onMatchOver;
    this.seats = Array.from({ length: opts.module.maxPlayers }, (_, i) => ({
      seat: i,
      playerId: null,
      nickname: null,
      isBot: false,
      botLevel: "medium" as BotLevel,
      ready: false,
    }));
  }

  // --- üyelik ---------------------------------------------------------------

  get memberCount(): number {
    return this.connections.size;
  }

  private freeSeat(): Seat | undefined {
    return this.seats.find((s) => s.playerId === null);
  }

  /** İnsan oyuncuyu odaya/koltuğa ekle (veya reconnect: aynı playerId koltuğuna döner). */
  join(conn: Connection): { ok: boolean; reason?: string } {
    // reconnect: zaten bir koltukta mı?
    const existing = this.seats.find((s) => s.playerId === conn.playerId && !s.isBot);
    if (existing) {
      this.cancelReconnect(conn.playerId); // pencere açıksa kapat
      this.connections.set(conn.playerId, conn);
      conn.roomCode = this.code;
      this.broadcastState();
      return { ok: true };
    }

    if (this.status === "playing" || this.status === "finished") {
      return { ok: false, reason: "Maç başlamış, izleyici modu henüz yok." };
    }

    const seat = this.freeSeat();
    if (!seat) return { ok: false, reason: "Oda dolu." };

    seat.playerId = conn.playerId;
    seat.nickname = conn.nickname;
    seat.isBot = false;
    seat.ready = false;
    this.connections.set(conn.playerId, conn);
    conn.roomCode = this.code;

    if (this.hostId === null) this.hostId = conn.playerId;

    this.broadcastState();
    return { ok: true };
  }

  /**
   * Bağlantı koptu. Maç sürüyorsa koltuğu boşaltma — yeniden bağlanma penceresi başlat.
   * Lobby/bitmiş durumda koltuğu serbest bırak.
   */
  leave(playerId: string): void {
    this.connections.delete(playerId);
    const seat = this.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) {
      this.broadcastState();
      return;
    }

    if (this.status === "playing") {
      // koltuğu tut; oyuncu RECONNECT_MS içinde dönerse devam eder.
      this.startReconnect(playerId);
      this.broadcastState(); // connected=false görünür ("bekleniyor")
      return;
    }

    // lobby ya da bitmiş: koltuğu boşalt
    seat.playerId = null;
    seat.nickname = null;
    seat.ready = false;
    if (this.hostId === playerId) {
      const next = this.seats.find((s) => s.playerId && !s.isBot);
      this.hostId = next ? next.playerId : null;
    }
    this.recomputeStatus();
    this.broadcastState();
  }

  // --- yeniden bağlanma -----------------------------------------------------

  private startReconnect(playerId: string): void {
    this.cancelReconnect(playerId);
    const t = setTimeout(() => {
      this.reconnectTimers.delete(playerId);
      // Hâlâ kopuk ve maç sürüyorsa → forfeit.
      if (this.status === "playing" && !this.connections.has(playerId)) {
        this.forfeit(playerId);
      }
    }, RECONNECT_MS);
    this.reconnectTimers.set(playerId, t);
  }

  private cancelReconnect(playerId: string): void {
    const t = this.reconnectTimers.get(playerId);
    if (t) {
      clearTimeout(t);
      this.reconnectTimers.delete(playerId);
    }
  }

  /** Süre dolan oyuncu maçı terk eder; kalan oyuncular kazanır. */
  private forfeit(playerId: string): void {
    this.clearDeadline();
    const filled = this.filledSeats();
    const winners = filled.filter((s) => s.playerId !== playerId).map((s) => s.playerId!);
    const scores: Record<string, number> = {};
    for (const s of filled) scores[s.playerId!] = winners.includes(s.playerId!) ? 1 : 0;
    this.status = "finished";
    this.broadcastState();
    this.finishMatch({ winners, scores });
  }

  get hasPendingReconnects(): boolean {
    return this.reconnectTimers.size > 0;
  }

  setReady(playerId: string, value: boolean): void {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (seat) seat.ready = value;
    this.recomputeStatus();
    this.broadcastState();
  }

  // --- bot yönetimi (host) --------------------------------------------------

  addBot(seatIndex: number | undefined, level: BotLevel): { ok: boolean; reason?: string } {
    if (!this.module.supportsBots) return { ok: false, reason: "Bu oyun botu desteklemiyor." };
    const seat =
      seatIndex !== undefined ? this.seats[seatIndex] : this.freeSeat();
    if (!seat || seat.playerId) return { ok: false, reason: "Koltuk uygun değil." };
    seat.playerId = makeBotId(seat.seat);
    seat.nickname = `Bot (${level})`;
    seat.isBot = true;
    seat.botLevel = level;
    seat.ready = true;
    this.recomputeStatus();
    this.broadcastState();
    return { ok: true };
  }

  removeBot(seatIndex: number): { ok: boolean; reason?: string } {
    const seat = this.seats[seatIndex];
    if (!seat || !seat.isBot) return { ok: false, reason: "Koltukta bot yok." };
    seat.playerId = null;
    seat.nickname = null;
    seat.isBot = false;
    seat.ready = false;
    this.recomputeStatus();
    this.broadcastState();
    return { ok: true };
  }

  // --- maç akışı ------------------------------------------------------------

  private filledSeats(): Seat[] {
    return this.seats.filter((s) => s.playerId !== null);
  }

  private recomputeStatus(): void {
    if (this.status === "playing" || this.status === "finished") return;
    const filled = this.filledSeats();
    const enough = filled.length >= this.module.minPlayers;
    const allReady = filled.every((s) => s.ready);
    this.status = enough && allReady ? "ready" : "waiting";
  }

  startGame(byPlayerId: string): { ok: boolean; reason?: string } {
    if (byPlayerId !== this.hostId) return { ok: false, reason: "Sadece host başlatabilir." };
    const filled = this.filledSeats();
    if (filled.length < this.module.minPlayers) {
      return { ok: false, reason: "Yeterli oyuncu yok." };
    }

    const playerSeats: PlayerSeat[] = filled.map((s) => ({
      seat: s.seat,
      playerId: s.playerId!,
      nickname: s.nickname ?? "?",
      isBot: s.isBot,
    }));

    this.rng = new SeededRng(makeSeed());
    this.gameState = this.module.init(this.config, playerSeats, this.rng);
    this.status = "playing";
    this.broadcastState();
    this.scheduleDeadline();
    this.maybeRunBot();
    return { ok: true };
  }

  /** İnsan oyuncudan gelen oyun aksiyonu. */
  handleAction(playerId: string, action: unknown): { ok: boolean; reason?: string } {
    if (this.status !== "playing") return { ok: false, reason: "Maç başlamadı." };
    const res = this.module.reduce(this.gameState, action, playerId, this.rng);
    if (!res.ok) return { ok: false, reason: res.reason };
    this.applyResult(res);
    return { ok: true };
  }

  /** Bir başarılı reduce sonucunu uygula: state, events, broadcast, outcome, timer, bot. */
  private applyResult(res: {
    state: unknown;
    events: { type: string; [k: string]: unknown }[];
    silent?: boolean;
  }): void {
    this.gameState = res.state;

    for (const ev of res.events) {
      this.broadcast((c) => c.send({ t: "game_event", event: ev }));
    }

    const outcome = this.module.outcome(this.gameState);
    if (outcome) {
      this.clearDeadline();
      this.status = "finished";
      this.broadcastState();
      this.finishMatch(outcome);
      return;
    }

    // silent: yüksek-frekanslı olay (çizim) — tam state yayınlama, sadece events.
    if (!res.silent) this.broadcastState();
    this.scheduleDeadline();
    this.maybeRunBot();
  }

  /** GameModule.nextDeadline'a göre tek zamanlayıcı kur. */
  private scheduleDeadline(): void {
    this.clearDeadline();
    if (this.status !== "playing" || !this.module.nextDeadline || !this.module.onDeadline) return;
    const at = this.module.nextDeadline(this.gameState);
    if (at === null || at === undefined) return;
    const delay = Math.max(0, at - Date.now());
    this.deadlineTimer = setTimeout(() => {
      this.deadlineTimer = null;
      if (this.status !== "playing" || !this.module.onDeadline) return;
      const res = this.module.onDeadline(this.gameState);
      if (res.ok) this.applyResult(res);
    }, delay);
  }

  private clearDeadline(): void {
    if (this.deadlineTimer) {
      clearTimeout(this.deadlineTimer);
      this.deadlineTimer = null;
    }
  }

  /** Sırada bot varsa, insan gibi gecikmeyle oynat. */
  private maybeRunBot(): void {
    if (this.status !== "playing" || !this.module.botMove) return;

    // Hangi koltuk sırada? GameModule botMove'a bakar; biz tüm bot koltukları için deneriz.
    for (const seat of this.seats) {
      if (!seat.isBot || !seat.playerId) continue;
      const ps: PlayerSeat = {
        seat: seat.seat,
        playerId: seat.playerId,
        nickname: seat.nickname ?? "Bot",
        isBot: true,
      };
      const move = this.module.botMove(this.gameState, ps, seat.botLevel, this.rng);
      if (move !== null && move !== undefined) {
        const delay = 400 + Math.floor(Math.random() * 1200);
        const t = setTimeout(() => {
          this.botTimers.delete(t);
          if (this.status === "playing") this.handleAction(seat.playerId!, move);
        }, delay);
        this.botTimers.add(t);
        return; // bir botu oynat, sonraki state'te tekrar değerlendirilir
      }
    }
  }

  private finishMatch(outcome: { winners: string[]; scores: Record<string, number> }): void {
    // XP kuralı: kazanan 100, beraberlik 60, kayıp 30 (bot 0).
    const xp: Record<string, number> = {};
    const players: SeatResult[] = [];
    for (const s of this.filledSeats()) {
      if (!s.playerId) continue;
      const won = outcome.winners.includes(s.playerId);
      const draw = outcome.winners.length === 0;
      const result: SeatResult["result"] = won ? "win" : draw ? "draw" : "loss";
      const xpEarned = s.isBot ? 0 : won ? 100 : draw ? 60 : 30;
      if (!s.isBot) xp[s.playerId] = xpEarned;
      players.push({
        playerId: s.playerId,
        nickname: s.nickname ?? "?",
        seat: s.seat,
        isBot: s.isBot,
        result,
        score: outcome.scores[s.playerId] ?? 0,
        xpEarned,
      });
    }
    const result: MatchResult = { winners: outcome.winners, scores: outcome.scores, xp };
    this.broadcast((c) => c.send({ t: "match_over", result }));
    this.onMatchOver?.(this, result, players);
  }

  /** Yeniden bağlanma bekleyen yoksa ve bağlantı kalmadıysa oda atılabilir. */
  canDispose(): boolean {
    return this.memberCount === 0 && this.reconnectTimers.size === 0;
  }

  rematch(): void {
    this.clearBotTimers();
    this.clearDeadline();
    for (const t of this.reconnectTimers.values()) clearTimeout(t);
    this.reconnectTimers.clear();
    this.gameState = null;
    this.status = "waiting";
    for (const s of this.seats) {
      if (!s.isBot) s.ready = false;
    }
    this.recomputeStatus();
    this.broadcastState();
  }

  // --- yayın ----------------------------------------------------------------

  private seatInfos(): SeatInfo[] {
    return this.seats.map((s) => ({
      seat: s.seat,
      playerId: s.playerId,
      nickname: s.nickname,
      isBot: s.isBot,
      ready: s.ready,
      connected: s.isBot ? true : s.playerId ? this.connections.has(s.playerId) : false,
      avatar: s.isBot || !s.playerId ? null : (this.connections.get(s.playerId)?.avatar ?? null),
    }));
  }

  snapshotFor(playerId: string): RoomSnapshot {
    return {
      code: this.code,
      gameId: this.module.id,
      type: this.type,
      status: this.status,
      hostId: this.hostId,
      seats: this.seatInfos(),
      config: this.config,
      gameView:
        this.gameState !== null ? this.module.view(this.gameState, playerId) : null,
    };
  }

  private broadcast(fn: (c: Connection) => void): void {
    for (const c of this.connections.values()) fn(c);
  }

  private broadcastState(): void {
    for (const c of this.connections.values()) {
      c.send({ t: "room_state", snapshot: this.snapshotFor(c.playerId) });
    }
  }

  /** Tek bir oyuncuya mesaj gönder (bağlıysa). Başarım bildirimi gibi. */
  sendToPlayer(playerId: string, msg: import("@yohu/protocol").ServerMessage): void {
    this.connections.get(playerId)?.send(msg);
  }

  /** Dış değişiklik sonrası (ör. avatar geç yüklendi) state'i yeniden yayınla. */
  refresh(): void {
    this.broadcastState();
  }

  broadcastChat(fromId: string, nickname: string, text: string): void {
    const ts = Date.now();
    this.broadcast((c) => c.send({ t: "chat", from: fromId, nickname, text, ts }));
  }

  private clearBotTimers(): void {
    for (const t of this.botTimers) clearTimeout(t);
    this.botTimers.clear();
  }

  dispose(): void {
    this.clearBotTimers();
    this.clearDeadline();
    for (const t of this.reconnectTimers.values()) clearTimeout(t);
    this.reconnectTimers.clear();
  }
}
