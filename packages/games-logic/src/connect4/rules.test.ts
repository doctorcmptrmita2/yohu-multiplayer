import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, applyDrop, dropRow, findWinLine, legalColumns, COLS } from "./rules.js";

test("yeni tahta boş ve sıra 1. oyuncuda", () => {
  const s = initState();
  assert.equal(s.turn, 1);
  assert.equal(s.winner, null);
  assert.equal(s.moves, 0);
  assert.deepEqual(legalColumns(s), [0, 1, 2, 3, 4, 5, 6]);
});

test("taş en alt boş satıra düşer", () => {
  const s = initState();
  const s1 = applyDrop(s, 3)!;
  assert.equal(s1.board[0]![3], 1);
  assert.equal(s1.turn, 2);
  const s2 = applyDrop(s1, 3)!;
  assert.equal(s2.board[1]![3], 2);
});

test("dolu sütuna bırakmak null döner", () => {
  let s = initState();
  for (let i = 0; i < 6; i++) {
    s = applyDrop(s, 0)!;
  }
  assert.equal(dropRow(s.board, 0), -1);
  assert.equal(applyDrop(s, 0), null);
});

test("yatay 4 kazanır", () => {
  let s = initState();
  // 1: 0,1,2,3 ; 2: 0,1,2 (üst sıra)
  s = applyDrop(s, 0)!; // 1
  s = applyDrop(s, 0)!; // 2
  s = applyDrop(s, 1)!; // 1
  s = applyDrop(s, 1)!; // 2
  s = applyDrop(s, 2)!; // 1
  s = applyDrop(s, 2)!; // 2
  s = applyDrop(s, 3)!; // 1 kazanır
  assert.equal(s.winner, 1);
  assert.ok(s.winLine);
  assert.equal(s.winLine!.length, 4);
});

test("dikey 4 kazanır", () => {
  let s = initState();
  s = applyDrop(s, 0)!; // 1
  s = applyDrop(s, 1)!; // 2
  s = applyDrop(s, 0)!; // 1
  s = applyDrop(s, 1)!; // 2
  s = applyDrop(s, 0)!; // 1
  s = applyDrop(s, 1)!; // 2
  s = applyDrop(s, 0)!; // 1 kazanır (dikey)
  assert.equal(s.winner, 1);
});

test("findWinLine çapraz tespit eder", () => {
  // elle çapraz kur
  const s = initState();
  const board = s.board.map((r) => r.slice());
  board[0]![0] = 1;
  board[1]![1] = 1;
  board[2]![2] = 1;
  board[3]![3] = 1;
  const line = findWinLine(board as typeof s.board, 3, 3);
  assert.ok(line);
  assert.equal(line!.length, 4);
});

test("kazanılınca legal hamle kalmaz", () => {
  let s = initState();
  s = applyDrop(s, 0)!;
  s = applyDrop(s, 1)!;
  s = applyDrop(s, 0)!;
  s = applyDrop(s, 1)!;
  s = applyDrop(s, 0)!;
  s = applyDrop(s, 1)!;
  s = applyDrop(s, 0)!;
  assert.equal(s.winner, 1);
  assert.deepEqual(legalColumns(s), []);
  assert.equal(COLS, 7);
});
