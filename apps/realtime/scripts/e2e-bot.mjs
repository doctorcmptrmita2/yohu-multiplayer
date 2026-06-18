// Bot akışı: tek insan + bot, oyun sonuna kadar. Bot hamle üretiyor mu?
import WebSocket from "ws";
const BASE = process.env.RT_WS ?? "ws://localhost:8790/ws";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const ws = new WebSocket(`${BASE}?nick=Solo&game=four-drop`);
let me = null, snap = null, over = null;
ws.on("message", (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.t === "welcome") me = m.you;
  else if (m.t === "room_state") snap = m.snapshot;
  else if (m.t === "match_over") over = m.result;
  else if (m.t === "error") console.log("error:", m.message);
});
const send = (o) => ws.send(JSON.stringify(o));
async function until(fn, label, t = 5000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fn()) return true; await wait(30); }
  console.error("✗ timeout:", label); process.exit(1);
}

(async () => {
  await until(() => snap?.code, "oda");
  console.log("✓ insan oda kurdu:", snap.code);
  send({ t: "ready", value: true });
  send({ t: "add_bot", level: "hard" });
  await until(() => snap?.seats?.some((s) => s.isBot), "bot eklendi");
  console.log("✓ bot eklendi (hard)");
  await until(() => snap?.status === "ready", "ready");
  send({ t: "start_game" });
  await until(() => snap?.status === "playing", "playing");
  console.log("✓ oyun başladı");

  // İnsan disc=1, sırası gelince ilk LEGAL sütuna oyna; bot otomatik oynar.
  const legalCol = (g) => {
    for (let c = 0; c < 7; c++) if (g.board[5][c] === 0) return c; // üst sıra boşsa sütun açık
    return -1;
  };
  let moves = 0;
  while (!over && moves < 50) {
    const g = snap.gameView;
    if (g?.winner) break;
    if (g?.turn === 1) {
      const c = legalCol(g);
      if (c >= 0) { send({ t: "game_action", action: { type: "drop", column: c } }); moves++; }
    }
    await wait(120);
  }
  await until(() => over || snap?.gameView?.winner, "maç bitti");
  const w = snap.gameView.winner;
  console.log(`✓ maç sonuçlandı — winner=${w} (bot hamlelerini ürettiği için maç ilerledi)`);
  ws.close();
  console.log("\n✓ BOT E2E GEÇTİ");
  process.exit(0);
})();
