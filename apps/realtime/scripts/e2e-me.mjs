// /me doğrulaması: misafir 1 maç kazanır → /me xp=100 ve 1 maç geçmişi döner.
import WebSocket from "ws";
const WS = process.env.RT_WS ?? "ws://localhost:8787/ws";
const HTTP = process.env.RT_HTTP ?? "http://localhost:8787";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const ok = (m) => console.log("✓", m);
const fail = (m) => { failed = true; console.error("✗", m); };

function cl(tok, room) {
  const q = new URLSearchParams({ token: tok, game: "four-drop" });
  if (room) q.set("room", room);
  const ws = new WebSocket(`${WS}?${q}`);
  const c = { ws, me: null, snap: null, over: null };
  ws.on("message", (r) => {
    const m = JSON.parse(r);
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
const until = async (f, t = 5000) => {
  const s = Date.now();
  while (Date.now() - s < t) { if (f()) return; await wait(25); }
  throw new Error("timeout");
};

(async () => {
  const g = await (await fetch(`${HTTP}/guest`)).json();
  const opp = await (await fetch(`${HTTP}/guest`)).json();
  const a = cl(g.token);
  await until(() => a.snap?.code);
  const b = cl(opp.token, a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2);
  a.send({ t: "ready", value: true }); b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing");
  const am = [0, 1, 2, 3], bm = [6, 6, 6]; let i = 0, j = 0;
  for (let t = 0; t < 7 && !a.over; t++) {
    const gv = a.snap.gameView;
    if (gv.winner) break;
    if (gv.turn === 1) a.send({ t: "game_action", action: { type: "drop", column: am[i++] } });
    else b.send({ t: "game_action", action: { type: "drop", column: bm[j++] } });
    await wait(70);
  }
  await until(() => a.over);
  a.ws.close(); b.ws.close();
  await wait(300);

  const me = await (await fetch(`${HTTP}/me?token=${encodeURIComponent(g.token)}`)).json();
  if (me.xp === 100) ok(`/me xp=100`); else fail(`xp beklenmedik: ${JSON.stringify(me)}`);
  if (me.matches?.length >= 1 && me.matches[0].gameId === "four-drop" && me.matches[0].result === "win") {
    ok(`/me maç geçmişi: ${me.matches.length} maç, son: ${me.matches[0].gameId} ${me.matches[0].result} +${me.matches[0].xpEarned}`);
  } else fail(`geçmiş beklenmedik: ${JSON.stringify(me.matches)}`);
  if (me.type === "guest") ok("/me type=guest");

  console.log(failed ? "\n✗ /me E2E BAŞARISIZ" : "\n✓ /me E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
