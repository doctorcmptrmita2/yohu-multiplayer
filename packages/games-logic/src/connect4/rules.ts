/**
 * Four Drop (Connect-4 türevi) — SAF kurallar.
 *
 * Render yok, ağ yok, DOM yok. Sadece (state, action) → state.
 * Hem server (authoritative) hem client (preview) bu kodu çalıştırır.
 */

export const COLS = 7;
export const ROWS = 6;

/** 0 = boş, 1 = 1. oyuncu (seat 0), 2 = 2. oyuncu (seat 1). */
export type Disc = 0 | 1 | 2;

export interface Connect4State {
  /** board[row][col], row 0 = en alt sıra. */
  board: Disc[][];
  /** Sırası gelen koltuk: 1 veya 2. */
  turn: 1 | 2;
  moves: number;
  winner: 1 | 2 | "draw" | null;
  /** Kazanan dizilim [row,col][] — kazanma çizgisi animasyonu için. */
  winLine: [number, number][] | null;
}

export function createBoard(): Disc[][] {
  return Array.from({ length: ROWS }, () => Array<Disc>(COLS).fill(0));
}

export function initState(): Connect4State {
  return {
    board: createBoard(),
    turn: 1,
    moves: 0,
    winner: null,
    winLine: null,
  };
}

/** Sütunda taşın ineceği satır; sütun doluysa -1. */
export function dropRow(board: Disc[][], col: number): number {
  if (col < 0 || col >= COLS) return -1;
  for (let r = 0; r < ROWS; r++) {
    if (board[r]![col] === 0) return r;
  }
  return -1;
}

export function legalColumns(state: Connect4State): number[] {
  if (state.winner) return [];
  const cols: number[] = [];
  for (let c = 0; c < COLS; c++) {
    if (dropRow(state.board, c) !== -1) cols.push(c);
  }
  return cols;
}

const DIRECTIONS: [number, number][] = [
  [0, 1], // yatay
  [1, 0], // dikey
  [1, 1], // çapraz ↗
  [1, -1], // çapraz ↖
];

/** (row,col)'a konan taş 4'lük dizilim oluşturdu mu? Oluşturduysa çizgiyi döndürür. */
export function findWinLine(
  board: Disc[][],
  row: number,
  col: number,
): [number, number][] | null {
  const disc = board[row]![col]!;
  if (disc === 0) return null;

  for (const [dr, dc] of DIRECTIONS) {
    const line: [number, number][] = [[row, col]];
    // ileri yön
    for (let k = 1; k < 4; k++) {
      const r = row + dr * k;
      const c = col + dc * k;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || board[r]![c] !== disc) break;
      line.push([r, c]);
    }
    // geri yön
    for (let k = 1; k < 4; k++) {
      const r = row - dr * k;
      const c = col - dc * k;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || board[r]![c] !== disc) break;
      line.unshift([r, c]);
    }
    if (line.length >= 4) return line.slice(0, 4);
  }
  return null;
}

/** Bir sütuna taş bırak. Sütun doluysa / oyun bittiyse null. SAF: yeni state döner. */
export function applyDrop(state: Connect4State, col: number): Connect4State | null {
  if (state.winner) return null;
  const row = dropRow(state.board, col);
  if (row === -1) return null;

  // immutable kopya
  const board = state.board.map((r) => r.slice()) as Disc[][];
  board[row]![col] = state.turn;

  const moves = state.moves + 1;
  const winLine = findWinLine(board, row, col);
  let winner: Connect4State["winner"] = null;
  if (winLine) winner = state.turn;
  else if (moves >= ROWS * COLS) winner = "draw";

  return {
    board,
    turn: state.turn === 1 ? 2 : 1,
    moves,
    winner,
    winLine,
  };
}
