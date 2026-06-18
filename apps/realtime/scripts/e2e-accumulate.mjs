// Kararlı kimlik: AYNI token ile iki ayrı maç → XP birikir (100 → 200).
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
async function until(fn, l, t = 5000) {
  const t0 = Date.now();
  while (Date.now() - t0 < t) { if (fn()) return; await wait(25); }
  throw new Error("timeout: " + l);
}

async function winOnce(tokenWinner) {
  const opp = await (await fetch(`${HTTP}/guest`)).json(); // taze rakip
  const a = client(tokenWinner);
  await until(() => a.snap?.code, "oda");
  const b = client(opp.token, a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "2p");
  a.send({ t: "ready", value: true });
  b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing", "playing");
  const am = [0, 1, 2, 3], bm = [6, 6, 6];
  let i = 0, j = 0;
  for (let t = 0; t < 7 && !a.over; t++) {
    const g = a.snap.gameView;
    if (g.winner) break;
    if (g.turn === 1) a.send({ t: "game_action", action: { type: "drop", column: am[i++] } });
    else b.send({ t: "game_action", action: { type: "drop", column: bm[j++] } });
    await wait(70);
  }
  await until(() => a.over, "over");
  a.ws.close(); b.ws.close();
  await wait(250);
}

(async () => {
  const g = await (await fetch(`${HTTP}/guest`)).json();
  await winOnce(g.token); // maç 1
  await winOnce(g.token); // maç 2 (aynı kimlik, yeni bağlantı)
  console.log(`SUB=${g.sub}`);
  process.exit(0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
