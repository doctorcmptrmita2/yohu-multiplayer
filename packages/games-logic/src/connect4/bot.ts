/**
 * Four Drop botu — minimax + alpha-beta.
 * Derinlik seviyeye göre: easy=2, medium=4, hard=6, expert=8.
 */
import type { BotLevel } from "@yohu/game-core";
import {
  type Connect4State,
  type Disc,
  COLS,
  ROWS,
  applyDrop,
  legalColumns,
} from "./rules.js";

const DEPTH: Record<BotLevel, number> = { easy: 2, medium: 4, hard: 6, expert: 8 };

// Merkez sütunlar daha değerli (klasik connect-4 heuristiği).
const COLUMN_WEIGHT = [1, 2, 3, 4, 3, 2, 1];

function scoreWindow(cells: Disc[], me: Disc, opp: Disc): number {
  const myCount = cells.filter((c) => c === me).length;
  const oppCount = cells.filter((c) => c === opp).length;
  const empty = cells.filter((c) => c === 0).length;
  if (myCount > 0 && oppCount > 0) return 0; // karışık pencere değersiz
  if (myCount === 4) return 10000;
  if (myCount === 3 && empty === 1) return 50;
  if (myCount === 2 && empty === 2) return 10;
  if (oppCount === 3 && empty === 1) return -80; // rakip tehdidini engelle
  if (oppCount === 2 && empty === 2) return -8;
  return 0;
}

function evaluate(board: Disc[][], me: Disc): number {
  const opp: Disc = me === 1 ? 2 : 1;
  let score = 0;

  // merkez kontrolü
  for (let r = 0; r < ROWS; r++) {
    if (board[r]![3] === me) score += 6;
  }

  const windows: Disc[][] = [];
  // yatay
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c <= COLS - 4; c++)
      windows.push([board[r]![c]!, board[r]![c + 1]!, board[r]![c + 2]!, board[r]![c + 3]!]);
  // dikey
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r <= ROWS - 4; r++)
      windows.push([board[r]![c]!, board[r + 1]![c]!, board[r + 2]![c]!, board[r + 3]![c]!]);
  // çapraz ↗
  for (let r = 0; r <= ROWS - 4; r++)
    for (let c = 0; c <= COLS - 4; c++)
      windows.push([
        board[r]![c]!,
        board[r + 1]![c + 1]!,
        board[r + 2]![c + 2]!,
        board[r + 3]![c + 3]!,
      ]);
  // çapraz ↖
  for (let r = 0; r <= ROWS - 4; r++)
    for (let c = 3; c < COLS; c++)
      windows.push([
        board[r]![c]!,
        board[r + 1]![c - 1]!,
        board[r + 2]![c - 2]!,
        board[r + 3]![c - 3]!,
      ]);

  for (const w of windows) score += scoreWindow(w, me, opp);
  return score;
}

function minimax(
  state: Connect4State,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  me: Disc,
): number {
  if (state.winner === me) return 100000 + depth;
  if (state.winner && state.winner !== "draw") return -100000 - depth;
  if (state.winner === "draw" || depth === 0) return evaluate(state.board, me);

  const cols = legalColumns(state);
  if (maximizing) {
    let best = -Infinity;
    for (const c of cols) {
      const next = applyDrop(state, c)!;
      best = Math.max(best, minimax(next, depth - 1, alpha, beta, false, me));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const c of cols) {
      const next = applyDrop(state, c)!;
      best = Math.min(best, minimax(next, depth - 1, alpha, beta, true, me));
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return best;
  }
}

/** Bot için en iyi sütun. state.turn = botun koltuğu olmalı. */
export function chooseColumn(state: Connect4State, level: BotLevel): number | null {
  const cols = legalColumns(state);
  if (cols.length === 0) return null;

  const me: Disc = state.turn;
  const depth = DEPTH[level];

  let bestScore = -Infinity;
  let bestCols: number[] = [];
  for (const c of cols) {
    const next = applyDrop(state, c)!;
    // merkez tercihini eşitlik bozucu olarak ekle
    const score =
      minimax(next, depth - 1, -Infinity, Infinity, false, me) + COLUMN_WEIGHT[c]! * 0.1;
    if (score > bestScore) {
      bestScore = score;
      bestCols = [c];
    } else if (score === bestScore) {
      bestCols.push(c);
    }
  }
  // eşit skorlar arası deterministik olmayan küçük çeşitlilik gerekmez; merkeze yakın seç
  return bestCols.length ? bestCols[Math.floor(bestCols.length / 2)]! : cols[0]!;
}
