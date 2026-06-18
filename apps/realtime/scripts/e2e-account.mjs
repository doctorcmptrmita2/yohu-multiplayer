// Dönüşüm akışı: misafir XP kazanır → kayıt (XP taşınır) → hesapla oyna (XP birikir) → giriş.
import WebSocket from "ws";
const WS = process.env.RT_WS ?? "ws://localhost:8787/ws";
const HTTP = process.env.RT_HTTP ?? "http://localhost:8787";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const ok = (m) => console.log("✓", m);
const fail = (m) => { failed = true; console.error("✗", m); };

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
async function winOnce(token) {
  const opp = await (await fetch(`${HTTP}/guest`)).json();
  const a = client(token);
  await until(() => a.snap?.code, "oda");
  const b = client(opp.token, a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "2p");
  a.send({ t: "ready", value: true }); b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing", "playing");
  const am = [0, 1, 2, 3], bm = [6, 6, 6]; let i = 0, j = 0;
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
  // 1) misafir + 1 galibiyet → 100 XP
  const g = await (await fetch(`${HTTP}/guest`)).json();
  await winOnce(g.token);
  ok("misafir 1 maç kazandı (→ 100 XP)");

  // 2) kayıt — misafir XP'si taşınmalı
  const email = `test_${Date.now()}_${Math.floor(Math.random() * 1e6)}@yohu.test`;
  const reg = await (await fetch(`${HTTP}/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "secret123", username: "TestOyuncu", guestUuid: g.sub }),
  })).json();
  if (reg.token && reg.xp === 100) ok(`kayıt başarılı — misafir XP taşındı (xp=${reg.xp})`);
  else fail(`kayıtta XP taşınmadı: ${JSON.stringify(reg)}`);
  const userId = reg.sub;

  // 3) hesapla 1 maç daha → 200 XP
  await winOnce(reg.token);
  ok("hesapla 1 maç daha kazandı (→ 200 XP beklenir)");

  // 4) giriş — birikmiş XP görünmeli
  const log = await (await fetch(`${HTTP}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "secret123" }),
  })).json();
  if (log.token && log.xp === 200) ok(`giriş başarılı — birikmiş XP doğru (xp=${log.xp})`);
  else fail(`giriş/xp hatalı: ${JSON.stringify(log)}`);

  // 5) yanlış şifre reddedilmeli
  const bad = await fetch(`${HTTP}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "wrong" }),
  });
  if (bad.status === 401) ok("yanlış şifre reddedildi (401)");
  else fail(`yanlış şifre kabul edildi: ${bad.status}`);

  console.log(`USERID=${userId}`);
  console.log(`GUESTSUB=${g.sub}`);
  console.log(failed ? "\n✗ HESAP E2E BAŞARISIZ" : "\n✓ HESAP E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
