// Tic Tac Toe uçtan uca: X üst sırayı (0,1,2) dizip kazanır.
import WebSocket from "ws";
const WS = process.env.RT_WS ?? "ws://localhost:8787/ws";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const ok = (m) => console.log("✓", m);
const fail = (m) => { failed = true; console.error("✗", m); };

function client(name, room) {
  const q = new URLSearchParams({ nick: name, game: "tic-tac-toe" });
  if (room) q.set("room", room);
  const ws = new WebSocket(`${WS}?${q}`);
  const c = { ws, me: null, snap: null, over: null };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.t === "welcome") c.me = m.you;
    else if (m.t === "room_state") c.snap = m.snapshot;
    else if (m.t === "match_over") c.over = m.result;
    else if (m.t === "error") console.log(`  error: ${m.message}`);
  });
  c.send = (o) => ws.send(JSON.stringify(o));
  return c;
}
const until = async (f, l, t = 4000) => {
  const s = Date.now();
  while (Date.now() - s < t) { if (f()) return; await wait(25); }
  throw new Error("timeout: " + l);
};
const gv = (c) => c.snap?.gameView;

(async () => {
  const a = client("X");
  await until(() => a.snap?.code, "oda");
  const b = client("O", a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "2p");
  ok("iki oyuncu odada");
  a.send({ t: "ready", value: true }); b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing" && gv(a), "playing");
  ok("oyun başladı");

  // X:0 O:3 X:1 O:4 X:2 → X kazanır
  const seq = [["X", 0], ["O", 3], ["X", 1], ["O", 4], ["X", 2]];
  for (const [who, cell] of seq) {
    (who === "X" ? a : b).send({ t: "game_action", action: { type: "mark", cell } });
    await wait(80);
  }
  await until(() => a.over, "match_over");
  if (a.over?.winners?.includes(a.me)) ok(`X kazandı (üst sıra), XP +${a.over.xp?.[a.me]}`);
  else fail(`X kazanmalıydı: ${JSON.stringify(a.over)}`);
  if (gv(a)?.winner === 1 && JSON.stringify(gv(a)?.winLine) === "[0,1,2]") ok("winLine=[0,1,2] doğru");
  else fail(`winLine yanlış: ${JSON.stringify(gv(a)?.winLine)}`);

  a.ws.close(); b.ws.close(); await wait(80);
  console.log(failed ? "\n✗ XOX E2E BAŞARISIZ" : "\n✓ XOX E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
