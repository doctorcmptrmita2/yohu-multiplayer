/**
 * Satranç botu — negamax + alpha-beta, make/undo ile (hız için tek Chess örneği).
 * Derinlik seviyeye göre: easy=1, medium=2, hard=3, expert=4.
 *
 * Değerlendirme: materyal + hafif piece-square tablosu (merkez/gelişim eğilimi).
 * easy seviyesinde kasıtlı gürültü eklenmez ama derinlik sığ olduğu için zayıf oynar.
 * (Stockfish WASM ile expert yükseltmesi ileri faz.)
 */
import { Chess, type Move } from "chess.js";
import type { BotLevel } from "@yohu/game-core";

const DEPTH: Record<BotLevel, number> = { easy: 1, medium: 2, hard: 3, expert: 4 };

const VALUE: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Basit merkez-ağırlıklı piece-square tablosu (8x8, a8..h1 sırasıyla, beyaz perspektifi).
// Merkeze yakın kareler hafif ödüllendirilir; tüm taşlara uygulanır.
// prettier-ignore
const CENTER = [
  0,  0,  0,  0,  0,  0,  0,  0,
  0,  5, 10, 10, 10, 10,  5,  0,
  0, 10, 15, 20, 20, 15, 10,  0,
  0, 10, 20, 25, 25, 20, 10,  0,
  0, 10, 20, 25, 25, 20, 10,  0,
  0, 10, 15, 20, 20, 15, 10,  0,
  0,  5, 10, 10, 10, 10,  5,  0,
  0,  0,  0,  0,  0,  0,  0,  0,
];

/** Pozisyonu sıra kimin ise onun perspektifinden değerlendir (negamax). */
function evaluate(chess: Chess): number {
  let score = 0;
  const board = chess.board(); // 8x8, board[0] = 8. sıra
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r]![f];
      if (!piece) continue;
      const base = VALUE[piece.type]! + CENTER[r * 8 + f]! * 0.1;
      score += piece.color === "w" ? base : -base;
    }
  }
  // negamax: sıradaki tarafın lehine işaret
  return chess.turn() === "w" ? score : -score;
}

function orderMoves(moves: Move[]): Move[] {
  // Yakalamalar önce (MVV-LVA yaklaşımı): basit sıralama.
  return [...moves].sort((a, b) => {
    const av = a.captured ? VALUE[a.captured]! : 0;
    const bv = b.captured ? VALUE[b.captured]! : 0;
    return bv - av;
  });
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (chess.isGameOver()) {
    if (chess.isCheckmate()) return -100000 - depth; // sıradaki taraf mat olmuş
    return 0; // pat / beraberlik
  }
  if (depth === 0) return evaluate(chess);

  let best = -Infinity;
  for (const mv of orderMoves(chess.moves({ verbose: true }) as Move[])) {
    chess.move(mv);
    const score = -negamax(chess, depth - 1, -beta, -alpha);
    chess.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export interface BotMove {
  from: string;
  to: string;
  promotion?: string;
}

export function chooseMove(fen: string, level: BotLevel): BotMove | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true }) as Move[];
  if (moves.length === 0) return null;

  const depth = DEPTH[level];
  let bestScore = -Infinity;
  let best: Move | null = null;

  for (const mv of orderMoves(moves)) {
    chess.move(mv);
    const score = -negamax(chess, depth - 1, -Infinity, Infinity);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      best = mv;
    }
  }

  if (!best) best = moves[0]!;
  return {
    from: best.from,
    to: best.to,
    ...(best.promotion ? { promotion: best.promotion } : {}),
  };
}
