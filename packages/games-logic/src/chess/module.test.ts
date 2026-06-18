import { test } from "node:test";
import assert from "node:assert/strict";
import { chessModule, type ChessState } from "./module.js";
import { chooseMove } from "./bot.js";

const players = [
  { seat: 0, playerId: "white", nickname: "W", isBot: false },
  { seat: 1, playerId: "black", nickname: "B", isBot: false },
];

function start(): ChessState {
  return chessModule.init({ variant: "casual" }, players, null as never);
}

function move(s: ChessState, by: string, from: string, to: string): ChessState {
  const r = chessModule.reduce(s, { type: "move", from, to }, by, null as never);
  assert.ok(r.ok, `hamle reddedildi: ${from}${to} ${"reason" in r ? r.reason : ""}`);
  return r.state;
}

test("başlangıçta beyaz sırada, mat yok", () => {
  const s = start();
  assert.equal(s.status, "playing");
  assert.equal(s.seatByColor.w, "white");
  assert.equal(chessModule.outcome(s), null);
});

test("sıra dışı oyuncu hamle yapamaz", () => {
  const s = start();
  const r = chessModule.reduce(s, { type: "move", from: "e7", to: "e5" }, "black", null as never);
  assert.equal(r.ok, false);
});

test("geçersiz hamle reddedilir", () => {
  const s = start();
  const r = chessModule.reduce(s, { type: "move", from: "e2", to: "e5" }, "white", null as never);
  assert.equal(r.ok, false);
});

test("Fool's mate — siyah 2 hamlede mat eder", () => {
  let s = start();
  s = move(s, "white", "f2", "f3");
  s = move(s, "black", "e7", "e5");
  s = move(s, "white", "g2", "g4");
  s = move(s, "black", "d8", "h4"); // Qh4#
  assert.equal(s.status, "checkmate");
  assert.equal(s.winner, "black");
  const o = chessModule.outcome(s);
  assert.deepEqual(o?.winners, ["black"]);
  assert.equal(o?.scores["black"], 1);
  assert.equal(o?.scores["white"], 0);
});

test("resign — pes eden kaybeder, rakip kazanır", () => {
  const s = start();
  const r = chessModule.reduce(s, { type: "resign" }, "white", null as never);
  assert.ok(r.ok);
  assert.equal(r.state.status, "resigned");
  assert.equal(r.state.winner, "black");
});

test("bot legal bir hamle üretir", () => {
  const s = start();
  const mv = chooseMove(s.fen, "medium");
  assert.ok(mv, "bot hamle üretmeli");
  // üretilen hamleyi uygulayabilmeliyiz
  const r = chessModule.reduce(s, { type: "move", ...mv! }, "white", null as never);
  assert.ok(r.ok, "bot hamlesi legal olmalı");
});

test("bot serbest vezir alımını görür (materyal kazanır)", () => {
  // Legal pozisyon: krallar köşede ve hizasız; beyaz vezir e4, siyah vezir d5 (korumasız).
  // Beyaz Qe4xd5 ile bedava vezir kazanır.
  const fen = "k7/8/8/3q4/4Q3/8/8/K7 w - - 0 1";
  const mv = chooseMove(fen, "medium");
  assert.ok(mv);
  assert.equal(mv!.from, "e4");
  assert.equal(mv!.to, "d5"); // veziri al
});
