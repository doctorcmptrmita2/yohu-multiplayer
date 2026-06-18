/**
 * YoHU Chess — GameModule adaptörü.
 *
 * Kural motoru chess.js. reduce() SAF kalsın diye state olarak FEN tutulur ve
 * her hamlede FEN'den yeni bir Chess örneği kurulur (mutasyon yok, otorite server'da).
 */
import { Chess } from "chess.js";
import type {
  GameModule,
  PlayerSeat,
  ReduceResult,
  GameOutcome,
  BotLevel,
} from "@yohu/game-core";
import type { PlayerId } from "@yohu/protocol";
import { chooseMove } from "./bot.js";

export type ChessColor = "w" | "b";

export interface ChessConfig {
  /** Etiket amaçlı; saat henüz zorlanmıyor (follow-up). */
  variant: "casual" | "blitz" | "rapid";
}

export type ChessAction =
  | { type: "move"; from: string; to: string; promotion?: string }
  | { type: "resign" };

export interface ChessState {
  fen: string;
  history: string[]; // SAN
  seatByColor: Record<ChessColor, PlayerId>;
  status: "playing" | "checkmate" | "stalemate" | "draw" | "resigned";
  winner: PlayerId | "draw" | null;
  lastMove: { from: string; to: string } | null;
  check: boolean;
}

function isMove(a: unknown): a is { type: "move"; from: string; to: string; promotion?: string } {
  return (
    typeof a === "object" &&
    a !== null &&
    (a as { type?: unknown }).type === "move" &&
    typeof (a as { from?: unknown }).from === "string" &&
    typeof (a as { to?: unknown }).to === "string"
  );
}

function colorOf(state: ChessState, player: PlayerId): ChessColor | null {
  if (state.seatByColor.w === player) return "w";
  if (state.seatByColor.b === player) return "b";
  return null;
}

export const chessModule: GameModule<ChessState, ChessAction, ChessConfig> = {
  id: "chess",
  minPlayers: 2,
  maxPlayers: 2,
  supportsBots: true,
  supportsLocal: true,

  defaultConfig() {
    return { variant: "casual" };
  },

  init(_config, players) {
    const white = players.find((p) => p.seat === 0)!;
    const black = players.find((p) => p.seat === 1)!;
    const chess = new Chess();
    return {
      fen: chess.fen(),
      history: [],
      seatByColor: { w: white.playerId, b: black.playerId },
      status: "playing",
      winner: null,
      lastMove: null,
      check: false,
    };
  },

  reduce(state, action, by): ReduceResult<ChessState> {
    if (state.status !== "playing") return { ok: false, reason: "Maç bitti." };

    const myColor = colorOf(state, by);
    if (!myColor) return { ok: false, reason: "Bu odanın oyuncusu değilsiniz." };

    if (action.type === "resign") {
      const winner = state.seatByColor[myColor === "w" ? "b" : "w"];
      return {
        ok: true,
        state: { ...state, status: "resigned", winner },
        events: [{ type: "resign", by }],
      };
    }

    if (!isMove(action)) return { ok: false, reason: "Geçersiz aksiyon." };

    const chess = new Chess(state.fen);
    if (chess.turn() !== myColor) return { ok: false, reason: "Sıra sizde değil." };

    let move;
    try {
      move = chess.move({ from: action.from, to: action.to, promotion: action.promotion ?? "q" });
    } catch {
      return { ok: false, reason: "Geçersiz hamle." };
    }
    if (!move) return { ok: false, reason: "Geçersiz hamle." };

    let status: ChessState["status"] = "playing";
    let winner: ChessState["winner"] = null;
    if (chess.isCheckmate()) {
      status = "checkmate";
      winner = by; // hamleyi yapan mat etti
    } else if (chess.isStalemate()) {
      status = "stalemate";
      winner = "draw";
    } else if (chess.isDraw() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition()) {
      status = "draw";
      winner = "draw";
    }

    return {
      ok: true,
      state: {
        ...state,
        fen: chess.fen(),
        history: [...state.history, move.san],
        status,
        winner,
        lastMove: { from: action.from, to: action.to },
        check: chess.inCheck(),
      },
      events: [
        {
          type: "move",
          from: action.from,
          to: action.to,
          san: move.san,
          captured: move.captured ?? null,
          check: chess.inCheck(),
          checkmate: status === "checkmate",
        },
      ],
    };
  },

  outcome(state): GameOutcome | null {
    if (state.status === "playing") return null;
    const w = state.seatByColor.w;
    const b = state.seatByColor.b;
    if (state.winner === "draw" || state.winner === null) {
      return { winners: [], scores: { [w]: 0, [b]: 0 } };
    }
    const loser = state.winner === w ? b : w;
    return { winners: [state.winner], scores: { [state.winner]: 1, [loser]: 0 } };
  },

  view(state) {
    // Satrançta gizli bilgi yok — tüm state görünür.
    return state;
  },

  botMove(state, seat, level: BotLevel): ChessAction | null {
    const botColor = colorOf(state, seat.playerId);
    if (!botColor) return null;
    const chess = new Chess(state.fen);
    if (chess.turn() !== botColor) return null;
    const mv = chooseMove(state.fen, level);
    if (!mv) return null;
    return { type: "move", from: mv.from, to: mv.to, promotion: mv.promotion };
  },

  onTimeout() {
    // Saat aktifleşince: süre dolan taraf yenik. Şimdilik forfeit.
    return "forfeit";
  },
};
