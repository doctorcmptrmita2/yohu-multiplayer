import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, applyMark, findWinLine, legalCells, type Mark } from "./rules.js";
import { ticTacToeModule } from "./module.js";

const players = [
  { seat: 0, playerId: "x", nickname: "X", isBot: false },
  { seat: 1, playerId: "o", nickname: "O", isBot: false },
];
function start() {
  return ticTacToeModule.init({ turnSeconds: 20 }, players, null as never);
}
type S = ReturnType<typeof start>;
/** İşaret koy, ok olduğunu doğrula, yeni state'i döndür. */
function apply(s: S, by: string, cell: number): S {
  const r = ticTacToeModule.reduce(s, { type: "mark", cell }, by, null as never);
  assert.ok(r.ok, `reduce reddedildi: ${"reason" in r ? r.reason : ""}`);
  return r.state;
}

test("yeni tahta boş, sıra X'te", () => {
  const s = initState();
  assert.equal(s.turn, 1);
  assert.equal(legalCells(s).length, 9);
});

test("satır kazanır", () => {
  let s = initState();
  s = applyMark(s, 0)!; // X
  s = applyMark(s, 3)!; // O
  s = applyMark(s, 1)!; // X
  s = applyMark(s, 4)!; // O
  s = applyMark(s, 2)!; // X kazanır (0,1,2)
  assert.equal(s.winner, 1);
  assert.deepEqual(s.winLine, [0, 1, 2]);
});

test("çapraz kazanır", () => {
  const board: Mark[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  assert.deepEqual(findWinLine(board), [0, 4, 8]);
});

test("dolu hücreye işaret null döner", () => {
  let s = initState();
  s = applyMark(s, 4)!;
  assert.equal(applyMark(s, 4), null);
});

test("beraberlik", () => {
  // X O X / X O O / O X X  → kimse kazanmaz
  // hamle sırası: X:0 O:1 X:2 O:4 X:3 O:5 X:7 O:6 X:8
  let s = initState();
  for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) s = applyMark(s, c)!;
  assert.equal(s.winner, "draw");
});

test("modül: sıra dışı oyuncu işaret koyamaz", () => {
  const s = start();
  const r = ticTacToeModule.reduce(s, { type: "mark", cell: 0 }, "o", null as never);
  assert.equal(r.ok, false);
});

test("perfect bot kazanma hamlesini bulur", () => {
  // X:0 O:3 X:1 O:4 → sıra X (bot), 2 ile kazanır
  let s = start();
  s = apply(s, "x", 0);
  s = apply(s, "o", 3);
  s = apply(s, "x", 1);
  s = apply(s, "o", 4);
  const mv = ticTacToeModule.botMove!(s, players[0]!, "hard", null as never);
  assert.deepEqual(mv, { type: "mark", cell: 2 });
});

test("perfect bot rakibin kazanmasını engeller", () => {
  // X:0 O:4 X:1 → sıra O (bot), X'in 0,1,_2 tehdidini kapatmalı → 2
  let s = start();
  s = apply(s, "x", 0);
  s = apply(s, "o", 4);
  s = apply(s, "x", 1);
  const mv = ticTacToeModule.botMove!(s, players[1]!, "expert", null as never);
  assert.deepEqual(mv, { type: "mark", cell: 2 });
});
