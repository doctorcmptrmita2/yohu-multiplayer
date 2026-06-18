import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import {
  signGuest,
  signUser,
  verifyToken,
  hashPassword,
  verifyPassword,
  validateEmail,
  validatePassword,
} from "@yohu/auth";
import {
  ensureGuest,
  registerUser,
  getUserByEmail,
  getPlayerXp,
  recentMatches,
  getUnlockedIds,
  getWallet,
  buyItem,
  setAvatar,
  topPlayers,
  topByGame,
} from "@yohu/db";
import { shopItemById, DEFAULT_AVATAR_ID } from "@yohu/protocol";
import { registerAllGames } from "./games.js";
import { RoomManager } from "./room-manager.js";
import { attachGateway } from "./gateway.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// .env yükle (önce app dizini, sonra repo kökü). Node 22 process.loadEnvFile.
for (const p of [join(__dirname, "..", ".env"), join(__dirname, "..", "..", "..", ".env")]) {
  if (existsSync(p)) {
    try {
      process.loadEnvFile(p);
    } catch {
      /* ignore */
    }
    break;
  }
}
// Bulut servisleri (Railway/Render) PORT verir; lokalde RT_PORT.
const PORT = Number(process.env.PORT ?? process.env.RT_PORT ?? 8787);
const HOST = process.env.RT_HOST ?? "0.0.0.0";

registerAllGames();
const rooms = new RoomManager();

// Basit HTTP: sağlık kontrolü + test client'ı sun.
// Production'da WEB_ORIGIN=https://app.yohu.io ile sınırla; dev'de açık (*).
const CORS = {
  "access-control-allow-origin": process.env.WEB_ORIGIN ?? "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  vary: "Origin",
};
const NICK_ADJ = ["Hızlı", "Şanslı", "Gizemli", "Neşeli", "Cesur", "Sakin", "Çevik", "Bilge"];
const NICK_NOUN = ["Tilki", "Kaplan", "Baykuş", "Panda", "Şahin", "Kurt", "Ayı", "Kartal"];
function randomNick(): string {
  const a = NICK_ADJ[Math.floor(Math.random() * NICK_ADJ.length)];
  const n = NICK_NOUN[Math.floor(Math.random() * NICK_NOUN.length)];
  return `${a}${n}${Math.floor(10 + Math.random() * 90)}`;
}

function jwtSecretEnv(): string {
  return process.env.JWT_SECRET ?? "dev_change_me_in_production";
}

async function readJsonBody(req: import("node:http").IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 64 * 1024) throw new Error("body too large");
    chunks.push(c as Buffer);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const httpServer = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json", ...CORS });
    res.end(JSON.stringify({ ok: true, rooms: rooms.count }));
    return;
  }
  // Kozmetik satın al / kuşan (kimlik doğrulanmış).
  if ((req.url === "/shop/buy" || req.url === "/shop/equip") && req.method === "POST") {
    try {
      const body = (await readJsonBody(req)) as { token?: string; itemId?: string };
      const claims = body.token ? await verifyToken(jwtSecretEnv(), body.token) : null;
      if (!claims) {
        res.writeHead(401, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "unauthorized" }));
        return;
      }
      const item = shopItemById(String(body.itemId ?? ""));
      if (!item) {
        res.writeHead(400, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "bad_item" }));
        return;
      }

      if (req.url === "/shop/buy") {
        const r = await buyItem(claims.sub, item);
        if (!r.ok) {
          res.writeHead(400, { "content-type": "application/json", ...CORS });
          res.end(JSON.stringify({ error: r.reason }));
          return;
        }
        const w = await getWallet(claims.sub);
        res.writeHead(200, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ ok: true, coins: w?.coins ?? 0, inventory: w?.inventory ?? [] }));
        return;
      }

      // equip: ücretsiz varsayılan ya da sahip olunan
      const w = await getWallet(claims.sub);
      const owned = item.price <= 0 || (w?.inventory.includes(item.id) ?? false);
      if (!owned) {
        res.writeHead(400, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "not_owned" }));
        return;
      }
      await setAvatar(claims.sub, item.id);
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ ok: true, avatar: item.id }));
    } catch (err) {
      console.error("[/shop] hata:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "shop_failed" }));
    }
    return;
  }
  // Oyuncu profili: kimlik doğrulanmış XP + maç geçmişi.
  if (req.url?.startsWith("/me")) {
    const u = new URL(req.url, "http://localhost");
    const token = u.searchParams.get("token");
    const claims = token ? await verifyToken(jwtSecretEnv(), token) : null;
    if (!claims) {
      res.writeHead(401, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    try {
      const hasDb = !!process.env.DATABASE_URL;
      const stats = hasDb ? await getPlayerXp(claims.sub) : null;
      const history = hasDb ? await recentMatches(claims.sub, 10) : [];
      const unlocked = hasDb ? await getUnlockedIds(claims.sub) : [];
      const wallet = hasDb ? await getWallet(claims.sub) : null;
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(
        JSON.stringify({
          nick: claims.nick,
          type: claims.type,
          xp: stats?.xp ?? 0,
          coins: wallet?.coins ?? 0,
          avatar: wallet?.avatar ?? DEFAULT_AVATAR_ID,
          inventory: wallet?.inventory ?? [],
          matches: history,
          achievements: unlocked,
        }),
      );
    } catch (err) {
      console.error("[/me] hata:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "me_failed" }));
    }
    return;
  }
  // Liderlik tablosu: global XP + (opsiyonel) oyun bazlı galibiyet.
  if (req.url?.startsWith("/leaderboard")) {
    const u = new URL(req.url, "http://localhost");
    const game = u.searchParams.get("game");
    try {
      const hasDb = !!process.env.DATABASE_URL;
      const global = hasDb ? await topPlayers(10) : [];
      const perGame = hasDb && game ? await topByGame(game, 10) : [];
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ global, game: perGame }));
    } catch (err) {
      console.error("[/leaderboard] hata:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "leaderboard_failed" }));
    }
    return;
  }
  // Hesap oluştur (guest → user). Misafir XP'si taşınır.
  if (req.url === "/register" && req.method === "POST") {
    try {
      const body = (await readJsonBody(req)) as {
        email?: string;
        password?: string;
        username?: string;
        guestUuid?: string;
      };
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      if (!validateEmail(email) || !validatePassword(password)) {
        res.writeHead(400, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "invalid_input" }));
        return;
      }
      const username =
        String(body.username ?? "").trim().slice(0, 24) || email.split("@")[0]!.slice(0, 24);
      const passwordHash = await hashPassword(password);
      const user = await registerUser({
        email,
        passwordHash,
        username,
        fromGuestUuid: body.guestUuid,
      });
      if (!user) {
        res.writeHead(409, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "email_taken" }));
        return;
      }
      const token = await signUser(jwtSecretEnv(), user.id, username);
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ token, nick: username, sub: user.id, xp: user.xp }));
    } catch (err) {
      console.error("[/register] hata:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "register_failed" }));
    }
    return;
  }

  // Giriş — e-posta + şifre.
  if (req.url === "/login" && req.method === "POST") {
    try {
      const body = (await readJsonBody(req)) as { email?: string; password?: string };
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const user = await getUserByEmail(email);
      if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
        res.writeHead(401, { "content-type": "application/json", ...CORS });
        res.end(JSON.stringify({ error: "bad_credentials" }));
        return;
      }
      const nick = user.username ?? email.split("@")[0]!;
      const token = await signUser(jwtSecretEnv(), user.id, nick);
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ token, nick, sub: user.id, xp: user.xp }));
    } catch (err) {
      console.error("[/login] hata:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "login_failed" }));
    }
    return;
  }

  // Misafir oturumu üret: kalıcı guest_uuid + imzalı token (web buradan alır).
  if (req.url === "/guest") {
    const guestUuid = randomUUID();
    const nick = randomNick();
    const secret = process.env.JWT_SECRET ?? "dev_change_me_in_production";
    // Misafir satırını yazmayı dene ama BAŞARISIZSA token üretimini engelleme
    // (DB kapalıyken bile oyun oynanabilsin — kalıcılık sonra geri gelir).
    if (process.env.DATABASE_URL) {
      try {
        await ensureGuest(guestUuid, nick);
      } catch (err) {
        console.warn("[/guest] DB yazımı atlandı (kalıcılık devre dışı):", (err as Error).message);
      }
    }
    try {
      const token = await signGuest(secret, guestUuid, nick);
      res.writeHead(200, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ token, nick, sub: guestUuid }));
    } catch (err) {
      console.error("[/guest] token hatası:", err);
      res.writeHead(500, { "content-type": "application/json", ...CORS });
      res.end(JSON.stringify({ error: "guest_failed" }));
    }
    return;
  }
  if (req.url === "/" || req.url === "/index.html") {
    try {
      const html = await readFile(join(__dirname, "..", "public", "test-client.html"));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    } catch {
      res.writeHead(404);
      res.end("test client not found");
      return;
    }
  }
  res.writeHead(404);
  res.end("not found");
});

const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
attachGateway(wss, rooms);

// boş oda temizliği
setInterval(() => {
  const n = rooms.sweepEmpty();
  if (n > 0) console.log(`[sweep] ${n} boş oda temizlendi`);
}, 30_000);

httpServer.listen(PORT, HOST, () => {
  console.log(`\n  YoHU realtime ▸ http://localhost:${PORT}`);
  console.log(`  WS endpoint   ▸ ws://localhost:${PORT}/ws`);
  console.log(`  Test client   ▸ http://localhost:${PORT}/\n`);
});
