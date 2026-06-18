// Kalıcılık akışı: iki kalıcı misafir (/guest token) Four Drop oynar, A kazanır.
// Çıktı: SUBA/SUBB (guest_uuid'ler) — DB doğrulamasını bash psql ile yapacağız.
import WebSocket from "ws";

const WS = process.env.RT_WS ?? "ws://localhost:8787/ws";
const HTTP = process.env.RT_HTTP ?? "http://localhost:8787";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function client(token, room) {
  const q = new URLSearchParams({ token, game: "four-drop" });
  if (room) q.set("room", room);
  const ws = new WebSocket(`${WS}?${q}`);
  const c = { ws, me: null, snap: null, over: null };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
async function until(fn, label, t = 5000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fn()) return true; await wait(25); }
  throw new Error("timeout: " + label);
}

(async () => {
  const ga = await (await fetch(`${HTTP}/guest`)).json();
  const gb = await (await fetch(`${HTTP}/guest`)).json();
  if (!ga.token || !gb.token) throw new Error("token alınamadı");

  const a = client(ga.token);
  await until(() => a.snap?.code, "A oda");
  const code = a.snap.code;
  const b = client(gb.token, code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "iki oyuncu");

  a.send({ t: "ready", value: true });
  b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing", "playing");

  // A (seat0=disc1) yatay 4: 0,1,2,3 ; B: 6,6,6
  const aMoves = [0, 1, 2, 3], bMoves = [6, 6, 6];
  let ai = 0, bi = 0;
  for (let t = 0; t < 7 && !a.over; t++) {
    const g = a.snap.gameView;
    if (g.winner) break;
    if (g.turn === 1) a.send({ t: "game_action", action: { type: "drop", column: aMoves[ai++] } });
    else b.send({ t: "game_action", action: { type: "drop", column: bMoves[bi++] } });
    await wait(70);
  }
  await until(() => a.over, "match_over");

  const aWon = a.over.winners.includes(a.me);
  a.ws.close(); b.ws.close();
  await wait(300); // DB yazımının (fire-forget) tamamlanması için
  console.log(`AWON=${aWon}`);
  console.log(`SUBA=${ga.sub}`);
  console.log(`SUBB=${gb.sub}`);
  console.log(`CODE=${code}`);
  process.exit(0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
