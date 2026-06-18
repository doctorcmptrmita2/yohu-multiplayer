/**
 * Four Drop'u çekirdeğe bağlayan GameModule adaptörü.
 * Saf kuralları (rules.ts) ve botu (bot.ts) GameModule sözleşmesine sarar.
 */
import type {
  GameModule,
  PlayerSeat,
  ReduceResult,
  GameOutcome,
  BotLevel,
} from "@yohu/game-core";
import type { PlayerId } from "@yohu/protocol";
import { type Connect4State, initState, applyDrop, legalColumns } from "./rules.js";
import { chooseColumn } from "./bot.js";

export interface FourDropConfig {
  /** Hamle başına saniye (0 = süresiz). */
  turnSeconds: number;
}

export type FourDropAction = { type: "drop"; column: number };

/** İç state + koltuk→disc eşlemesi (seat 0 → disc 1, seat 1 → disc 2). */
interface FullState extends Connect4State {
  seatByDisc: Record<1 | 2, PlayerId>;
}

function isDropAction(a: unknown): a is FourDropAction {
  return (
    typeof a === "object" &&
    a !== null &&
    (a as { type?: unknown }).type === "drop" &&
    Number.isInteger((a as { column?: unknown }).column)
  );
}

export const fourDropModule: GameModule<FullState, FourDropAction, FourDropConfig> = {
  id: "four-drop",
  minPlayers: 2,
  maxPlayers: 2,
  supportsBots: true,
  supportsLocal: true,

  defaultConfig() {
    return { turnSeconds: 30 };
  },

  init(_config, players) {
    const base = initState();
    const p1 = players.find((p) => p.seat === 0)!;
    const p2 = players.find((p) => p.seat === 1)!;
    return {
      ...base,
      seatByDisc: { 1: p1.playerId, 2: p2.playerId },
    };
  },

  reduce(state, action, by): ReduceResult<FullState> {
    if (state.winner) return { ok: false, reason: "Maç bitti." };
    if (!isDropAction(action)) return { ok: false, reason: "Geçersiz aksiyon." };

    const expected = state.seatByDisc[state.turn];
    if (expected !== by) return { ok: false, reason: "Sıra sizde değil." };

    const next = applyDrop(state, action.column);
    if (!next) return { ok: false, reason: "Sütun dolu veya geçersiz." };

    return {
      ok: true,
      state: { ...next, seatByDisc: state.seatByDisc },
      events: [{ type: "drop", column: action.column, by, winLine: next.winLine }],
    };
  },

  outcome(state): GameOutcome | null {
    if (!state.winner) return null;
    if (state.winner === "draw") {
      return { winners: [], scores: { [state.seatByDisc[1]]: 0, [state.seatByDisc[2]]: 0 } };
    }
    const winnerId = state.seatByDisc[state.winner];
    const loserId = state.seatByDisc[state.winner === 1 ? 2 : 1];
    return { winners: [winnerId], scores: { [winnerId]: 1, [loserId]: 0 } };
  },

  view(state) {
    // Four Drop'ta gizli bilgi yok — board herkese açık.
    const { seatByDisc: _seatByDisc, ...visible } = state;
    return visible;
  },

  botMove(state, seat, level: BotLevel): FourDropAction | null {
    // Botun koltuğu sırada mı?
    const botDisc = state.seatByDisc[1] === seat.playerId ? 1 : 2;
    if (state.turn !== botDisc) return null;
    const col = chooseColumn(state, level);
    if (col === null) return null;
    return { type: "drop", column: col };
  },

  onTimeout(state) {
    // Süre dolarsa rastgele legal sütuna oyna (forfeit yerine yumuşak ceza).
    const cols = legalColumns(state);
    if (cols.length === 0) return "forfeit";
    return { type: "drop", column: cols[0]! };
  },
};
