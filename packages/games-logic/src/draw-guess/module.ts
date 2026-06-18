/**
 * YoHU Draw & Guess — GameModule.
 *
 * Tur tabanlı: sırayla bir oyuncu çizer, diğerleri tahmin eder. Çizim stroke'ları
 * `silent` event olarak iletilir (her noktada full state yok). Kelime gizlidir:
 * view() çizen dışındakilere kelimeyi göstermez. Zamanlayıcı çekirdeğin
 * nextDeadline/onDeadline mekanizmasıyla turları ilerletir. Bot yok.
 */
import type {
  GameModule,
  PlayerSeat,
  ReduceResult,
  GameOutcome,
  SeededRng,
} from "@yohu/game-core";
import type { PlayerId } from "@yohu/protocol";
import { wordPool, isCorrectGuess } from "./words.js";

const REVEAL_MS = 5000;
const MAX_POINTS_PER_STROKE = 256;

export interface DrawGuessConfig {
  lang: "tr" | "en";
  drawSeconds: number;
  laps: number; // her oyuncu kaç kez çizer
}

export interface Stroke {
  color: string;
  size: number;
  points: [number, number][]; // normalize 0..1
}

export type DrawGuessAction =
  | { type: "stroke"; color: string; size: number; points: [number, number][] }
  | { type: "clear" }
  | { type: "guess"; text: string };

interface Player {
  id: PlayerId;
  nickname: string;
}

export interface DrawGuessState {
  phase: "drawing" | "reveal" | "gameOver";
  players: Player[];
  drawerIndex: number;
  turn: number; // 1..totalTurns
  totalTurns: number;
  wordQueue: string[]; // init'te belirlenir (deterministik)
  word: string;
  strokes: Stroke[];
  guessedOrder: PlayerId[]; // bu turda doğru bilenler (sırayla)
  scores: Record<PlayerId, number>;
  deadline: number; // mutlak ms
  drawMs: number; // tur süresi (ms) — advance için state'te taşınır
}

function buildWordQueue(pool: string[], n: number, rng: SeededRng): string[] {
  const q: string[] = [];
  while (q.length < n) {
    q.push(...rng.shuffle([...pool]));
  }
  return q.slice(0, n);
}

function isStroke(a: unknown): a is { color: string; size: number; points: [number, number][] } {
  return (
    typeof a === "object" &&
    a !== null &&
    (a as { type?: unknown }).type === "stroke" &&
    Array.isArray((a as { points?: unknown }).points)
  );
}

function sanitizeStroke(a: {
  color: string;
  size: number;
  points: [number, number][];
}): Stroke {
  const color = typeof a.color === "string" ? a.color.slice(0, 16) : "#111";
  const size = Math.max(1, Math.min(48, Number(a.size) || 4));
  const points = a.points
    .slice(0, MAX_POINTS_PER_STROKE)
    .filter((p) => Array.isArray(p) && p.length === 2)
    .map(([x, y]) => [clamp01(x), clamp01(y)] as [number, number]);
  return { color, size, points };
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, Number(n) || 0));
}

function drawerId(s: DrawGuessState): PlayerId {
  return s.players[s.drawerIndex]!.id;
}

function nicknameOf(s: DrawGuessState, id: PlayerId): string {
  return s.players.find((p) => p.id === id)?.nickname ?? "?";
}

function endTurn(s: DrawGuessState): DrawGuessState {
  return { ...s, phase: "reveal", deadline: Date.now() + REVEAL_MS };
}

function advance(s: DrawGuessState): DrawGuessState {
  if (s.turn >= s.totalTurns) {
    return { ...s, phase: "gameOver", deadline: 0 };
  }
  const turn = s.turn + 1;
  return {
    ...s,
    phase: "drawing",
    turn,
    drawerIndex: (turn - 1) % s.players.length,
    word: s.wordQueue[turn - 1]!,
    strokes: [],
    guessedOrder: [],
    deadline: Date.now() + s.drawMs,
  };
}

export const drawGuessModule: GameModule<DrawGuessState, DrawGuessAction, DrawGuessConfig> = {
  // Web slug'ı ile aynı (client `game` param'ında slug gönderir → getGame(slug)).
  id: "draw-and-guess",
  minPlayers: 2,
  maxPlayers: 8,
  supportsBots: false,
  supportsLocal: false,

  defaultConfig() {
    return { lang: "tr", drawSeconds: 80, laps: 2 };
  },

  init(config, players, rng) {
    const order: Player[] = players
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((p) => ({ id: p.playerId, nickname: p.nickname }));
    const totalTurns = order.length * Math.max(1, config.laps);
    const queue = buildWordQueue(wordPool(config.lang), totalTurns, rng);
    const scores: Record<PlayerId, number> = {};
    for (const p of order) scores[p.id] = 0;
    const drawMs = Math.max(15, config.drawSeconds) * 1000;

    return {
      phase: "drawing",
      players: order,
      drawerIndex: 0,
      turn: 1,
      totalTurns,
      wordQueue: queue,
      word: queue[0]!,
      strokes: [],
      guessedOrder: [],
      scores,
      deadline: Date.now() + drawMs,
      drawMs,
    };
  },

  reduce(state, action, by): ReduceResult<DrawGuessState> {
    if (state.phase !== "drawing") return { ok: false, reason: "Şu an çizim turu değil." };
    const drawer = drawerId(state);

    if (action.type === "stroke") {
      if (by !== drawer) return { ok: false, reason: "Sadece çizen çizebilir." };
      if (!isStroke(action)) return { ok: false, reason: "Geçersiz stroke." };
      const stroke = sanitizeStroke(action);
      if (stroke.points.length === 0) return { ok: false, reason: "Boş stroke." };
      return {
        ok: true,
        state: { ...state, strokes: [...state.strokes, stroke] },
        events: [{ type: "stroke", by, stroke }],
        silent: true, // yüksek-frekanslı — full state yayınlama
      };
    }

    if (action.type === "clear") {
      if (by !== drawer) return { ok: false, reason: "Sadece çizen silebilir." };
      return {
        ok: true,
        state: { ...state, strokes: [] },
        events: [{ type: "clear", by }],
      };
    }

    if (action.type === "guess") {
      if (by === drawer) return { ok: false, reason: "Çizen tahmin edemez." };
      if (!state.players.some((p) => p.id === by)) {
        return { ok: false, reason: "Oyuncu değilsiniz." };
      }
      if (state.guessedOrder.includes(by)) {
        return { ok: false, reason: "Zaten bildin." };
      }
      const text = String(action.text ?? "").slice(0, 64);

      if (isCorrectGuess(text, state.word)) {
        const idx = state.guessedOrder.length; // 0-based sıra
        const guesserPts = Math.max(40, 100 - idx * 15);
        const scores = { ...state.scores };
        scores[by] = (scores[by] ?? 0) + guesserPts;
        scores[drawer] = (scores[drawer] ?? 0) + 30; // çizen de kazanır
        const guessedOrder = [...state.guessedOrder, by];

        let next: DrawGuessState = { ...state, scores, guessedOrder };
        const nonDrawers = state.players.length - 1;
        const allGuessed = guessedOrder.length >= nonDrawers;
        if (allGuessed) next = endTurn(next);

        return {
          ok: true,
          state: next,
          events: [{ type: "correct", by, nickname: nicknameOf(state, by) }],
        };
      }

      // yanlış tahmin → herkese sohbet olarak göster (state değişmez → silent)
      return {
        ok: true,
        state,
        events: [{ type: "guessChat", by, nickname: nicknameOf(state, by), text }],
        silent: true,
      };
    }

    return { ok: false, reason: "Geçersiz aksiyon." };
  },

  nextDeadline(state) {
    return state.phase === "gameOver" ? null : state.deadline;
  },

  onDeadline(state): ReduceResult<DrawGuessState> {
    if (state.phase === "drawing") {
      // süre doldu, kimse (ya da herkes değil) bildi → turu kapat
      return {
        ok: true,
        state: endTurn(state),
        events: [{ type: "timeUp", word: state.word }],
      };
    }
    if (state.phase === "reveal") {
      const next = advance(state);
      const ev =
        next.phase === "gameOver"
          ? [{ type: "gameOver" as const }]
          : [{ type: "nextTurn" as const, turn: next.turn, drawerId: drawerId(next) }];
      return { ok: true, state: next, events: ev };
    }
    return { ok: false, reason: "Zamanlayıcı geçersiz fazda." };
  },

  outcome(state): GameOutcome | null {
    if (state.phase !== "gameOver") return null;
    const max = Math.max(0, ...Object.values(state.scores));
    const winners = state.players.filter((p) => (state.scores[p.id] ?? 0) === max).map((p) => p.id);
    return { winners, scores: state.scores };
  },

  view(state, forPlayer) {
    const drawer = drawerId(state);
    const youAreDrawer = forPlayer === drawer;
    const reveal = state.phase === "reveal" || state.phase === "gameOver";
    // Kelimeyi gör: çizen, reveal fazı, veya doğru bilen oyuncu.
    const showWord = youAreDrawer || reveal || state.guessedOrder.includes(forPlayer);
    return {
      phase: state.phase,
      turn: state.turn,
      totalTurns: state.totalTurns,
      drawerId: drawer,
      drawerNickname: nicknameOf(state, drawer),
      youAreDrawer,
      strokes: state.strokes,
      deadline: state.deadline,
      word: showWord ? state.word : null,
      wordLen: state.word.length,
      youGuessed: state.guessedOrder.includes(forPlayer),
      players: state.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        score: state.scores[p.id] ?? 0,
        guessed: state.guessedOrder.includes(p.id),
      })),
    };
  },
};
