// Uçtan uca akış testi: iki istemci, oda kur → kodla katıl → oyna → kazan.
// Çalıştırma: realtime klasöründen `node scripts/e2e.mjs` (server ayrı çalışıyor olmalı).
import WebSocket from "ws";

const BASE = process.env.RT_WS ?? "ws://localhost:8787/ws";
const log = (...a) => console.log(...a);
let failed = false;
const fail = (m) => { failed = true; console.error("✗", m); };

function client(name, query) {
  const ws = new WebSocket(`${BASE}?${query}`);
  const c = { name, ws, me: null, snap: null, lastEvent: null, matchOver: null };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.matchOver = m.result;
    else if (m.t === "error") log(`  [${name}] error: ${m.message}`);
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label, timeout = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (fn()) return true; await wait(25); }
  fail(`timeout: ${label}`);
  return false;
}

(async () => {
  // 1) A bağlanır → yeni oda kurar
  const a = client("A", "nick=Ali&game=four-drop");
  await until(() => a.snap?.code, "A oda kodu aldı");
  const code = a.snap.code;
  log(`✓ A oda kurdu: ${code}  (host=${a.snap.hostId === a.me})`);

  // 2) B aynı kodla katılır
  const b = client("B", `nick=Veli&game=four-drop&room=${code}`);
  await until(() => b.snap?.seats?.some((s) => s.playerId === b.me), "B katıldı");
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "A iki dolu koltuk görüyor");
  log("✓ B kodla katıldı, iki oyuncu odada");

  // 3) İkisi de hazır
  a.send({ t: "ready", value: true });
  b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "durum ready");
  log("✓ ikisi hazır, durum=ready");

  // 4) Host başlatır
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing" && a.snap?.gameView, "oyun başladı");
  log("✓ host başlattı, oyun durumu=playing");

  // 5) A yatay 4 yapar: A→0,1,2,3 / B→6,6,6
  const aMoves = [0, 1, 2, 3];
  const bMoves = [6, 6, 6];
  let ai = 0, bi = 0;
  // seat 0 = disc 1 = A başlar
  for (let turn = 0; turn < 7 && !a.matchOver; turn++) {
    const g = a.snap.gameView;
    if (g.winner) break;
    if (g.turn === 1) { a.send({ t: "game_action", action: { type: "drop", column: aMoves[ai++] } }); }
    else { b.send({ t: "game_action", action: { type: "drop", column: bMoves[bi++] } }); }
    await wait(80);
  }

  await until(() => a.matchOver, "match_over geldi");
  if (a.matchOver) {
    const aWon = a.matchOver.winners.includes(a.me);
    if (aWon) log(`✓ maç bitti — A kazandı, XP A=${a.matchOver.xp[a.me]}`);
    else fail(`A kazanmalıydı, winners=${JSON.stringify(a.matchOver.winners)}`);
  }
  await until(() => b.matchOver, "B de match_over aldı");
  if (b.matchOver && b.snap.gameView.winner === 1) log("✓ B de sonucu gördü (winner=1)");

  a.ws.close(); b.ws.close();
  await wait(100);
  log(failed ? "\n✗ E2E BAŞARISIZ" : "\n✓ E2E TÜM ADIMLAR GEÇTİ");
  process.exit(failed ? 1 : 0);
})();
