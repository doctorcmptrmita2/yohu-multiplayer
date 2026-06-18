/** Tic Tac Toe (3x3) — SAF kurallar. Render/ağ yok. */

export type Mark = 0 | 1 | 2; // 0=boş, 1=X (seat0), 2=O (seat1)

export interface TttState {
  board: Mark[]; // 9 hücre, 0..8 (satır-major)
  turn: 1 | 2;
  moves: number;
  winner: 1 | 2 | "draw" | null;
  winLine: number[] | null;
}

export const LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // satırlar
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // sütunlar
  [0, 4, 8],
  [2, 4, 6], // çaprazlar
];

export function initState(): TttState {
  return { board: Array<Mark>(9).fill(0), turn: 1, moves: 0, winner: null, winLine: null };
}

export function legalCells(state: TttState): number[] {
  if (state.winner) return [];
  const cells: number[] = [];
  for (let i = 0; i < 9; i++) if (state.board[i] === 0) cells.push(i);
  return cells;
}

/** Verilen tahtada kazanan çizgi (varsa). */
export function findWinLine(board: Mark[]): number[] | null {
  for (const line of LINES) {
    const [a, b, c] = line as [number, number, number];
    if (board[a] !== 0 && board[a] === board[b] && board[a] === board[c]) return line;
  }
  return null;
}

/** Bir hücreye işaret koy. Geçersizse null. SAF. */
export function applyMark(state: TttState, cell: number): TttState | null {
  if (state.winner) return null;
  if (cell < 0 || cell >= 9 || state.board[cell] !== 0) return null;

  const board = state.board.slice() as Mark[];
  board[cell] = state.turn;
  const moves = state.moves + 1;
  const winLine = findWinLine(board);
  let winner: TttState["winner"] = null;
  if (winLine) winner = state.turn;
  else if (moves >= 9) winner = "draw";

  return {
    board,
    turn: state.turn === 1 ? 2 : 1,
    moves,
    winner,
    winLine,
  };
}
