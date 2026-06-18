import { WebSocketServer, type WebSocket } from "ws";
import { randomUUID } from "node:crypto";
import { type ClientMessage, decodeClient, PROTOCOL_VERSION } from "@yohu/protocol";
import { verifyToken } from "@yohu/auth";
import { avatarEmoji } from "@yohu/protocol";
import { getWallet } from "@yohu/db";
import { Connection } from "./connection.js";
import { RoomManager } from "./room-manager.js";
import type { Room } from "./room.js";
import { makeGuestId } from "./ids.js";

const DEFAULT_GAME = "four-drop";

function jwtSecret(): string {
  return process.env.JWT_SECRET ?? "dev_change_me_in_production";
}

/**
 * WebSocket gateway. Bağlantıyı kabul eder, (Sprint 0: guest) kimlik atar,
 * mesajları RoomManager/Room'a yönlendirir.
 *
 * Bağlantı URL'i: ws://host/?nick=Ali&game=four-drop&room=CODE
 *  - room boş/yoksa → yeni oda oluşturulur (host olur).
 *  - room varsa → mevcut odaya katılır.
 */
export function attachGateway(wss: WebSocketServer, rooms: RoomManager): void {
  wss.on("connection", (ws: WebSocket, req) => {
    void handleConnection(ws, req, rooms);
  });
}

async function handleConnection(
  ws: WebSocket,
  req: { url?: string },
  rooms: RoomManager,
): Promise<void> {
  {
    const url = new URL(req.url ?? "/", "http://localhost");
    let nick = (url.searchParams.get("nick") ?? "").slice(0, 24) || "Misafir";
    const gameId = url.searchParams.get("game") ?? DEFAULT_GAME;
    const roomParam = url.searchParams.get("room")?.trim().toUpperCase() || null;
    const token = url.searchParams.get("token");

    // Token varsa kalıcı kimlik (guest/user); yoksa geçici (kalıcılaşmayan) misafir.
    let playerId: string;
    if (token) {
      const claims = await verifyToken(jwtSecret(), token);
      if (claims) {
        playerId = claims.sub;
        nick = claims.nick || nick;
      } else {
        playerId = makeGuestId();
      }
    } else {
      playerId = makeGuestId();
    }
    const conn = new Connection(randomUUID(), playerId, nick, ws);

    conn.send({ t: "welcome", you: playerId, protocol: PROTOCOL_VERSION });

    // Bağlantı anında oda çöz: var olana katıl ya da yeni oluştur.
    const room = rooms.getOrCreate(roomParam, gameId, roomParam ? "private" : "private");
    if (!room) {
      conn.send({ t: "error", code: "room_not_found", message: `Bilinmeyen oyun: ${gameId}` });
      conn.close();
      return;
    }
    const joined = room.join(conn);
    if (!joined.ok) {
      conn.send({ t: "error", code: "room_full", message: joined.reason ?? "Katılınamadı." });
      conn.close();
      return;
    }

    // Kuşanılan avatarı ARKA PLANDA yükle — bağlantı el sıkışmasını bloklamasın
    // (DB yavaş/kapalıysa bile reconnect anında çalışır). Geldiğinde state'i tazele.
    if (token && process.env.DATABASE_URL) {
      getWallet(playerId)
        .then((wallet) => {
          conn.avatar = avatarEmoji(wallet?.avatar);
          room.refresh();
        })
        .catch(() => {
          /* avatar olmadan devam */
        });
    }

    ws.on("message", (data) => {
      const msg = decodeClient(data.toString());
      if (!msg) {
        conn.send({ t: "error", code: "bad_message", message: "Çözülemeyen mesaj." });
        return;
      }
      handleMessage(conn, room, msg);
    });

    ws.on("close", () => {
      room.leave(conn.playerId);
      // boş kaldıysa VE yeniden bağlanma beklemiyorsa temizle
      if (room.canDispose()) rooms.dispose(room.code);
    });

    ws.on("error", () => {
      /* close zaten tetiklenir */
    });
  }
}

function handleMessage(conn: Connection, room: Room, msg: ClientMessage): void {
  switch (msg.t) {
    case "ping":
      conn.send({ t: "pong", ts: msg.ts });
      break;

    case "ready":
      room.setReady(conn.playerId, msg.value);
      break;

    case "start_game": {
      const r = room.startGame(conn.playerId);
      if (!r.ok) conn.send({ t: "error", code: "not_host", message: r.reason ?? "" });
      break;
    }

    case "add_bot": {
      const r = room.addBot(msg.seat, msg.level ?? "medium");
      if (!r.ok) conn.send({ t: "error", code: "illegal_action", message: r.reason ?? "" });
      break;
    }

    case "remove_bot": {
      const r = room.removeBot(msg.seat);
      if (!r.ok) conn.send({ t: "error", code: "illegal_action", message: r.reason ?? "" });
      break;
    }

    case "game_action": {
      const r = room.handleAction(conn.playerId, msg.action);
      if (!r.ok) conn.send({ t: "error", code: "illegal_action", message: r.reason ?? "" });
      break;
    }

    case "rematch":
      room.rematch();
      break;

    case "chat":
      room.broadcastChat(conn.playerId, conn.nickname, msg.text.slice(0, 300));
      break;

    case "leave_room":
      room.leave(conn.playerId);
      conn.close();
      break;

    case "join_room":
      // Sprint 0: oda bağlantı anında çözülüyor; oda değiştirme Faz 1.
      conn.send({ t: "error", code: "bad_message", message: "Oda değiştirme henüz yok." });
      break;
  }
}
