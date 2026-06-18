// Yeniden bağlanma: (1) maç ortasında kop → pencere içinde dön → devam.
// (2) kop ve dönme → süre dolunca forfeit, rakip kazanır.
// Bu testi kısa pencereyle çalıştır: RT_RECONNECT_MS=3000 ile server başlat.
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
const until = async (f, l, t = 6000) => {
  const s = Date.now();
  while (Date.now() - s < t) { if (f()) return; await wait(25); }
  throw new Error("timeout: " + l);
};
const gv = (c) => c.snap?.gameView;

async function startMatch() {
  const ga = await (await fetch(`${HTTP}/guest`)).json();
  const gb = await (await fetch(`${HTTP}/guest`)).json();
  const a = cl(ga.token);
  await until(() => a.snap?.code, "oda");
  const b = cl(gb.token, a.snap.code);
  await until(() => a.snap?.seats?.filter((s) => s.playerId).length === 2, "2p");
  a.send({ t: "ready", value: true }); b.send({ t: "ready", value: true });
  await until(() => a.snap?.status === "ready", "ready");
  a.send({ t: "start_game" });
  await until(() => a.snap?.status === "playing" && gv(a), "playing");
  return { a, b, ga, gb, code: a.snap.code };
}

(async () => {
  // --- senaryo 1: kop → dön → devam ---
  {
    const { a, b, gb, code } = await startMatch();
    // A bir hamle yapsın, sıra B'ye geçsin
    a.send({ t: "game_action", action: { type: "drop", column: 0 } });
    await wait(150);
    // B kopar
    b.ws.close();
    await wait(400);
    // A, B'yi "kopuk" görüyor mu?
    const bSeat = a.snap.seats.find((s) => s.playerId === b.me);
    if (bSeat && bSeat.connected === false) ok("B koptu, koltuk korunuyor (connected=false)");
    else fail(`B koltuğu beklenmedik: ${JSON.stringify(bSeat)}`);
    if (a.snap.status === "playing") ok("maç hâlâ playing (forfeit edilmedi)");
    else fail(`maç durumu: ${a.snap.status}`);

    // B yeniden bağlanır (aynı token → aynı playerId)
    const b2 = cl(gb.token, code);
    await until(() => b2.snap?.status === "playing" && gv(b2), "reconnect snapshot");
    ok("B yeniden bağlandı, room_state snapshot aldı");
    // B hamle yapabiliyor mu? (sıra B'de, disc 2)
    if (gv(b2).turn === 2) {
      b2.send({ t: "game_action", action: { type: "drop", column: 6 } });
      await until(() => gv(a)?.board?.[0]?.[6] === 2, "B'nin hamlesi işlendi");
      ok("B hamle yaptı → maç sorunsuz devam etti");
    } else fail(`reconnect sonrası sıra beklenmedik: ${gv(b2).turn}`);
    a.ws.close(); b2.ws.close(); await wait(200);
  }

  // --- senaryo 2: kop → dönme → forfeit ---
  {
    const { a, b } = await startMatch();
    a.send({ t: "game_action", action: { type: "drop", column: 0 } });
    await wait(120);
    b.ws.close(); // ve geri dönme
    // pencere (RT_RECONNECT_MS, testte ~3s) dolsun → A forfeit ile kazanır
    await until(() => a.over, "forfeit match_over", 8000);
    if (a.over.winners.includes(a.me)) ok(`B dönmedi → forfeit, A kazandı (XP +${a.over.xp?.[a.me]})`);
    else fail(`forfeit sonucu beklenmedik: ${JSON.stringify(a.over)}`);
    a.ws.close(); await wait(150);
  }

  console.log(failed ? "\n✗ RECONNECT E2E BAŞARISIZ" : "\n✓ RECONNECT E2E GEÇTİ");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
