/**
 * YoHU Tic Tac Toe — GameModule. Onboarding oyunu.
 * Bot: 3x3 tam çözülür → hard/expert yenilmez (minimax). easy rastgele oynar.
 */
import type {
  GameModule,
  PlayerSeat,
  ReduceResult,
  GameOutcome,
  BotLevel,
} from "@yohu/game-core";
import type { PlayerId } from "@yohu/protocol";
import { type TttState, type Mark, initState, applyMark, legalCells } from "./rules.js";

export interface TttConfig {
  turnSeconds: number;
}

export type TttAction = { type: "mark"; cell: number };

interface FullState extends TttState {
  seatByMark: Record<1 | 2, PlayerId>;
}

function isMark(a: unknown): a is TttAction {
  return (
    typeof a === "object" &&
    a !== null &&
    (a as { type?: unknown }).type === "mark" &&
    Number.isInteger((a as { cell?: unknown }).cell)
  );
}

// --- minimax (3x3, tam) ---------------------------------------------------
function score(state: TttState, me: 1 | 2, depth: number): number {
  if (state.winner === me) return 10 - depth;
  if (state.winner && state.winner !== "draw") return depth - 10;
  return 0;
}

function minimax(state: TttState, me: 1 | 2, depth: number, maximizing: boolean): number {
  if (state.winner) return score(state, me, depth);
  const cells = legalCells(state);
  if (cells.length === 0) return 0;

  if (maximizing) {
    let best = -Infinity;
    for (const c of cells) best = Math.max(best, minimax(applyMark(state, c)!, me, depth + 1, false));
    return best;
  }
  let best = Infinity;
  for (const c of cells) best = Math.min(best, minimax(applyMark(state, c)!, me, depth + 1, true));
  return best;
}

function bestCell(state: TttState): number | null {
  const cells = legalCells(state);
  if (cells.length === 0) return null;
  const me = state.turn;
  let bestScore = -Infinity;
  let best = cells[0]!;
  for (const c of cells) {
    const s = minimax(applyMark(state, c)!, me, 0, false);
    if (s > bestScore) {
      bestScore = s;
      best = c;
    }
  }
  return best;
}

export const ticTacToeModule: GameModule<FullState, TttAction, TttConfig> = {
  id: "tic-tac-toe",
  minPlayers: 2,
  maxPlayers: 2,
  supportsBots: true,
  supportsLocal: true,

  defaultConfig() {
    return { turnSeconds: 20 };
  },

  init(_config, players) {
    const base = initState();
    const x = players.find((p) => p.seat === 0)!;
    const o = players.find((p) => p.seat === 1)!;
    return { ...base, seatByMark: { 1: x.playerId, 2: o.playerId } };
  },

  reduce(state, action, by): ReduceResult<FullState> {
    if (state.winner) return { ok: false, reason: "Maç bitti." };
    if (!isMark(action)) return { ok: false, reason: "Geçersiz aksiyon." };
    if (state.seatByMark[state.turn] !== by) return { ok: false, reason: "Sıra sizde değil." };

    const next = applyMark(state, action.cell);
    if (!next) return { ok: false, reason: "Hücre dolu veya geçersiz." };

    return {
      ok: true,
      state: { ...next, seatByMark: state.seatByMark },
      events: [{ type: "mark", cell: action.cell, by, winLine: next.winLine }],
    };
  },

  outcome(state): GameOutcome | null {
    if (!state.winner) return null;
    if (state.winner === "draw") {
      return { winners: [], scores: { [state.seatByMark[1]]: 0, [state.seatByMark[2]]: 0 } };
    }
    const winnerId = state.seatByMark[state.winner];
    const loserId = state.seatByMark[state.winner === 1 ? 2 : 1];
    return { winners: [winnerId], scores: { [winnerId]: 1, [loserId]: 0 } };
  },

  view(state) {
    const { seatByMark: _s, ...visible } = state;
    return visible;
  },

  botMove(state, seat, level: BotLevel): TttAction | null {
    const botMark: Mark = state.seatByMark[1] === seat.playerId ? 1 : 2;
    if (state.turn !== botMark) return null;
    const cells = legalCells(state);
    if (cells.length === 0) return null;
    // easy: rastgele; diğerleri: tam minimax (yenilmez)
    if (level === "easy") {
      return { type: "mark", cell: cells[Math.floor(cells.length / 2)]! };
    }
    const cell = bestCell(state);
    return cell === null ? null : { type: "mark", cell };
  },

  onTimeout(state) {
    const cells = legalCells(state);
    return cells.length === 0 ? "forfeit" : { type: "mark", cell: cells[0]! };
  },
};
