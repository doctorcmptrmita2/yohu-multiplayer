// Satranç uçtan uca: iki oyuncu, Fool's mate (siyah 2 hamlede mat).
import WebSocket from "ws";
const BASE = process.env.RT_WS ?? "ws://localhost:8787/ws";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const fail = (m) => { failed = true; console.error("✗", m); };

function client(name, query) {
  const ws = new WebSocket(`${BASE}?${query}`);
  const c = { name, ws, me: null, snap: null, over: null };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
    else if (m.t === "error") console.log(`  [${name}] error: ${m.message}`);
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
async function until(fn, label, t = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fn()) return true; await wait(25); }
  fail(`timeout: ${label}`); return false;
}
const move = (c, from, to) => c.send({ t: "game_action", action: { type: "move", from, to } });

(async () => {
  const a = client("A", "nick=Beyaz&game=chess");
  await until(() => a.snap?.code, "A oda");
  const code = a.snap.code;
  console.log(`✓ A satranç odası kurdu: ${code}`);

  const b = client("B", `nick=Siyah&game=chess&room=${code}`);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "iki oyuncu");
  console.log("✓ B kodla katıldı");

  a.send({ t: "ready", value: true });
  b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing" && a.snap?.gameView, "playing");
  console.log("✓ oyun başladı (A=beyaz, B=siyah)");

  // Fool's mate: 1. f3 e5 2. g4 Qh4#
  move(a, "f2", "f3"); await wait(60);
  move(b, "e7", "e5"); await wait(60);
  move(a, "g2", "g4"); await wait(60);
  move(b, "d8", "h4"); await wait(60); // mat

  await until(() => a.over, "match_over");
  if (a.over) {
    const bWon = a.over.winners.includes(b.me);
    if (bWon) console.log(`✓ Fool's mate — siyah kazandı, XP B=${a.over.xp?.[b.me] ?? "-"}`);
    else fail(`siyah kazanmalıydı, winners=${JSON.stringify(a.over.winners)}`);
  }
  const st = a.snap?.gameView?.status;
  if (st === "checkmate") console.log("✓ durum=checkmate (sunucu mat algıladı)");
  else fail(`status checkmate olmalı, görülen: ${st}`);

  a.ws.close(); b.ws.close();
  await wait(80);
  console.log(failed ? "\n✗ SATRANÇ E2E BAŞARISIZ" : "\n✓ SATRANÇ E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})();
