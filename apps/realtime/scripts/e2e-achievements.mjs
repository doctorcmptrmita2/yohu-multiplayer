// Başarım akışı: misafir 1 maç kazanır → 'unlocked' mesajıyla first_match + first_win gelir,
// ve /me bu başarımları kalıcı gösterir.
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
  const c = { ws, me: null, snap: null, over: null, unlocked: [] };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
    else if (m.t === "unlocked") c.unlocked.push(...m.achievements);
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
const until = async (f, l, t = 5000) => {
  const s = Date.now();
  while (Date.now() - s < t) { if (f()) return; await wait(25); }
  throw new Error("timeout: " + l);
};

(async () => {
  const g = await (await fetch(`${HTTP}/guest`)).json();
  const opp = await (await fetch(`${HTTP}/guest`)).json();
  const a = cl(g.token);
  await until(() => a.snap?.code, "oda");
  const b = cl(opp.token, a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "2p");
  a.send({ t: "ready", value: true }); b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing", "playing");
  const am = [0, 1, 2, 3], bm = [6, 6, 6]; let i = 0, j = 0;
  for (let t = 0; t < 7 && !a.over; t++) {
    const gv = a.snap.gameView;
    if (gv.winner) break;
    if (gv.turn === 1) a.send({ t: "game_action", action: { type: "drop", column: am[i++] } });
    else b.send({ t: "game_action", action: { type: "drop", column: bm[j++] } });
    await wait(70);
  }
  await until(() => a.over, "match_over");
  ok("maç bitti (A kazandı)");

  // 'unlocked' mesajını bekle (recordMatch async, match_over'dan sonra gelir)
  await until(() => a.unlocked.some((x) => x.id === "first_win"), "unlocked first_win", 4000);
  const ids = a.unlocked.map((x) => x.id);
  if (ids.includes("first_match") && ids.includes("first_win")) {
    ok(`realtime toast: ${a.unlocked.map((x) => x.icon + x.title).join(", ")}`);
  } else fail(`beklenen başarımlar gelmedi: ${JSON.stringify(ids)}`);

  // /me kalıcı gösteriyor mu?
  const me = await (await fetch(`${HTTP}/me?token=${encodeURIComponent(g.token)}`)).json();
  if (me.achievements?.includes("first_win") && me.achievements?.includes("first_match")) {
    ok(`/me kalıcı başarımlar: ${me.achievements.join(", ")}`);
  } else fail(`/me başarımları eksik: ${JSON.stringify(me.achievements)}`);

  // ikinci maç tekrar açmamalı (idempotent)
  a.ws.close(); b.ws.close(); await wait(100);
  console.log(failed ? "\n✗ BAŞARIM E2E BAŞARISIZ" : "\n✓ BAŞARIM E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
