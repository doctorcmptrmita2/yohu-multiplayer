// Ekonomi akışı: maç kazan → coin → dükkândan avatar al → kuşan → /me ve koltukta görün.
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
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
const until = async (f, l, t = 5000) => {
  const s = Date.now();
  while (Date.now() - s < t) { if (f()) return; await wait(25); }
  throw new Error("timeout: " + l);
};
async function winOnce(token) {
  const opp = await (await fetch(`${HTTP}/guest`)).json();
  const a = cl(token);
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
  await until(() => a.over, "over");
  a.ws.close(); b.ws.close(); await wait(250);
}
const postJson = (p, body) => fetch(`${HTTP}${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json().then((j) => ({ status: r.status, j })));

(async () => {
  const g = await (await fetch(`${HTTP}/guest`)).json();
  // 4 galibiyet → 100 coin (her biri +25)
  for (let k = 0; k < 4; k++) await winOnce(g.token);
  let me = await (await fetch(`${HTTP}/me?token=${encodeURIComponent(g.token)}`)).json();
  if (me.coins === 100) ok(`4 galibiyet → coin=${me.coins}`); else fail(`coin beklenmedik: ${me.coins}`);

  // 80 coin'lik 'av_ghost' al
  const buy = await postJson("/shop/buy", { token: g.token, itemId: "av_ghost" });
  if (buy.j.ok && buy.j.coins === 20) ok(`av_ghost alındı, kalan coin=${buy.j.coins}`);
  else fail(`satın alma hatalı: ${JSON.stringify(buy)}`);

  // tekrar almaya çalış → already_owned
  const buy2 = await postJson("/shop/buy", { token: g.token, itemId: "av_ghost" });
  if (buy2.status === 400 && buy2.j.error === "already_owned") ok("tekrar alım reddedildi (already_owned)");
  else fail(`tekrar alım: ${JSON.stringify(buy2)}`);

  // pahalı item → insufficient_coins
  const buy3 = await postJson("/shop/buy", { token: g.token, itemId: "av_crown" });
  if (buy3.status === 400 && buy3.j.error === "insufficient_coins") ok("pahalı item reddedildi (insufficient_coins)");
  else fail(`pahalı alım: ${JSON.stringify(buy3)}`);

  // kuşan
  const eq = await postJson("/shop/equip", { token: g.token, itemId: "av_ghost" });
  if (eq.j.ok && eq.j.avatar === "av_ghost") ok("av_ghost kuşanıldı");
  else fail(`kuşanma: ${JSON.stringify(eq)}`);

  // /me avatar=av_ghost, envanterde
  me = await (await fetch(`${HTTP}/me?token=${encodeURIComponent(g.token)}`)).json();
  if (me.avatar === "av_ghost" && me.inventory.includes("av_ghost")) ok("/me avatar + envanter doğru");
  else fail(`/me: ${JSON.stringify({ avatar: me.avatar, inv: me.inventory })}`);

  // koltukta avatar görünüyor mu? (yeniden bağlan → snapshot)
  const a = cl(g.token);
  await until(() => a.snap?.code, "oda2");
  const seat = a.snap.seats.find((s) => s.playerId === a.me);
  if (seat?.avatar === "👻") ok("koltukta avatar emojisi görünüyor (👻)");
  else fail(`koltuk avatarı: ${JSON.stringify(seat?.avatar)}`);
  a.ws.close(); await wait(80);

  console.log(failed ? "\n✗ DÜKKÂN E2E BAŞARISIZ" : "\n✓ DÜKKÂN E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
