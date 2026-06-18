// Draw & Guess uçtan uca: 3 oyuncu. Gizli kelime maskeleme + stroke relay + skor.
import WebSocket from "ws";
const BASE = process.env.RT_WS ?? "ws://localhost:8787/ws";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const fail = (m) => { failed = true; console.error("✗", m); };
const ok = (m) => console.log("✓", m);

function client(name, query) {
  const ws = new WebSocket(`${BASE}?${query}`);
  const c = { name, ws, me: null, snap: null, events: [] };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "game_event") c.events.push(m.event);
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
const gv = (c) => c.snap?.gameView;

(async () => {
  const a = client("A", "nick=Ali&game=draw-and-guess");
  await until(() => a.snap?.code, "A oda");
  const code = a.snap.code;
  ok(`A draw-and-guess odası kurdu: ${code}`);

  const b = client("B", `nick=Veli&game=draw-and-guess&room=${code}`);
  const c = client("C", `nick=Ayse&game=draw-and-guess&room=${code}`);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 3, "3 oyuncu");
  ok("B ve C kodla katıldı (3 oyuncu)");

  a.send({ t: "ready", value: true });
  b.send({ t: "ready", value: true });
  c.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing" && gv(a), "playing");
  ok("oyun başladı");

  // A çizen (seat 0). Gizli kelime maskeleme testi:
  await until(() => gv(a)?.word && gv(b)?.word === null, "view maskeleme");
  if (typeof gv(a).word === "string" && gv(b).word === null) {
    ok(`gizli kelime: çizen görür ("${gv(a).word}"), tahminci görmez (null)`);
  } else {
    fail(`maskeleme hatalı: A.word=${gv(a)?.word} B.word=${gv(b)?.word}`);
  }
  const word = gv(a).word;

  // A bir stroke çizer → B 'stroke' event'i almalı (silent relay)
  a.send({ t: "game_action", action: { type: "stroke", color: "#111", size: 5, points: [[0.2, 0.2], [0.4, 0.5]] } });
  await until(() => b.events.some((e) => e.type === "stroke"), "stroke relay");
  ok("çizim stroke'u event olarak iletildi (B aldı)");

  // B ve C doğru tahmin (test için kelimeyi A'nın view'ından okuduk)
  b.send({ t: "game_action", action: { type: "guess", text: word } });
  await until(() => gv(b)?.players?.find((p) => p.id === b.me)?.guessed, "B bildi");
  ok(`B bildi — skor ${gv(b).players.find((p) => p.id === b.me).score}`);

  c.send({ t: "game_action", action: { type: "guess", text: word } });
  await until(() => gv(a)?.phase === "reveal", "herkes bilince reveal");
  ok("iki tahminci de bildi → tur 'reveal' fazına geçti");

  const drawerScore = gv(a).players.find((p) => p.id === a.me)?.score ?? 0;
  if (drawerScore > 0) ok(`çizen de puan kazandı (${drawerScore})`);
  else fail("çizen puan kazanmalıydı");

  // reveal fazında kelime herkese açılır
  if (gv(b).word === word) ok("reveal'de kelime tahminciye de açıldı");
  else fail("reveal'de kelime açılmalıydı");

  a.ws.close(); b.ws.close(); c.ws.close();
  await wait(80);
  console.log(failed ? "\n✗ DRAW&GUESS E2E BAŞARISIZ" : "\n✓ DRAW&GUESS E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})();
