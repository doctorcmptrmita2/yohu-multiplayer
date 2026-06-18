import { test } from "node:test";
import assert from "node:assert/strict";
import { drawGuessModule, type DrawGuessState } from "./module.js";
import { normalizeGuess, isCorrectGuess } from "./words.js";
import { SeededRng } from "@yohu/game-core";

const players = [
  { seat: 0, playerId: "p0", nickname: "Ali", isBot: false },
  { seat: 1, playerId: "p1", nickname: "Veli", isBot: false },
  { seat: 2, playerId: "p2", nickname: "Ayşe", isBot: false },
];

function start(): DrawGuessState {
  return drawGuessModule.init({ lang: "tr", drawSeconds: 80, laps: 1 }, players, new SeededRng(42));
}

test("normalizasyon: Türkçe harf ve işaretleri sadeleştirir", () => {
  assert.equal(normalizeGuess("Köpek!"), "kopek");
  assert.equal(normalizeGuess("  ŞAPKA "), "sapka");
  assert.ok(isCorrectGuess("kopek", "köpek"));
});

test("init: ilk çizen p0, faz drawing, herkesin skoru 0", () => {
  const s = start();
  assert.equal(s.phase, "drawing");
  assert.equal(s.players[0]!.id, "p0");
  assert.equal(s.totalTurns, 3); // 3 oyuncu × 1 lap
  assert.equal(Object.values(s.scores).every((v) => v === 0), true);
});

test("view: kelime çizene açık, tahmin edenlere gizli", () => {
  const s = start();
  const drawerView = drawGuessModule.view(s, "p0") as { word: string | null; wordLen: number };
  const guesserView = drawGuessModule.view(s, "p1") as { word: string | null; wordLen: number };
  assert.equal(typeof drawerView.word, "string"); // çizen görür
  assert.equal(guesserView.word, null); // tahmin eden görmez
  assert.equal(guesserView.wordLen, s.word.length); // ama uzunluğu bilir
});

test("çizen tahmin edemez, çizmeyen çizemez", () => {
  const s = start();
  const r1 = drawGuessModule.reduce(s, { type: "guess", text: s.word }, "p0", new SeededRng(1));
  assert.equal(r1.ok, false); // çizen (p0) tahmin edemez
  const r2 = drawGuessModule.reduce(
    s,
    { type: "stroke", color: "#000", size: 4, points: [[0.1, 0.1]] },
    "p1",
    new SeededRng(1),
  );
  assert.equal(r2.ok, false); // çizmeyen (p1) çizemez
});

test("doğru tahmin puan verir; çizen de puan alır", () => {
  const s = start();
  const r = drawGuessModule.reduce(s, { type: "guess", text: s.word }, "p1", new SeededRng(1));
  assert.ok(r.ok);
  assert.equal(r.state.scores["p1"], 100); // ilk bilen 100
  assert.equal(r.state.scores["p0"], 30); // çizen +30
  assert.equal(r.state.guessedOrder[0], "p1");
  assert.equal(r.events[0]!.type, "correct");
});

test("herkes bilince tur 'reveal'e geçer", () => {
  let s = start();
  const r1 = drawGuessModule.reduce(s, { type: "guess", text: s.word }, "p1", new SeededRng(1));
  assert.ok(r1.ok);
  s = r1.state;
  assert.equal(s.phase, "drawing"); // hâlâ p2 var
  const r2 = drawGuessModule.reduce(s, { type: "guess", text: s.word }, "p2", new SeededRng(1));
  assert.ok(r2.ok);
  assert.equal(r2.state.phase, "reveal"); // iki tahminci de bildi → tur bitti
});

test("yanlış tahmin silent event, state değişmez", () => {
  const s = start();
  const r = drawGuessModule.reduce(s, { type: "guess", text: "kesinlikleyanlis" }, "p1", new SeededRng(1));
  assert.ok(r.ok);
  assert.equal(r.silent, true);
  assert.equal(r.events[0]!.type, "guessChat");
  assert.equal(r.state.scores["p1"], 0);
});

test("onDeadline: drawing→reveal→sonraki tur, son turda gameOver", () => {
  const tick = (st: DrawGuessState): DrawGuessState => {
    const r = drawGuessModule.onDeadline!(st);
    assert.ok(r.ok);
    return r.state;
  };
  let s = start();
  s = tick(s); // tur1 drawing → reveal
  assert.equal(s.phase, "reveal");
  s = tick(s); // reveal → tur2 drawing
  assert.equal(s.phase, "drawing");
  assert.equal(s.turn, 2);
  assert.equal(s.drawerIndex, 1); // p1 çizer
  // tur2 reveal, tur3 drawing, tur3 reveal → gameOver
  for (let i = 0; i < 4; i++) s = tick(s);
  assert.equal(s.phase, "gameOver");
  assert.ok(drawGuessModule.outcome(s));
});

test("stroke silent event ve state'e eklenir; clear temizler", () => {
  const s = start();
  const r = drawGuessModule.reduce(
    s,
    { type: "stroke", color: "#f00", size: 6, points: [[0.2, 0.3], [0.25, 0.35]] },
    "p0",
    new SeededRng(1),
  );
  assert.ok(r.ok);
  assert.equal(r.silent, true);
  assert.equal(r.state.strokes.length, 1);
  const r2 = drawGuessModule.reduce(r.state, { type: "clear" }, "p0", new SeededRng(1));
  assert.ok(r2.ok);
  assert.equal(r2.state.strokes.length, 0);
});
