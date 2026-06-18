import type { WebSocket } from "ws";
import { type ServerMessage, encode } from "@yohu/protocol";

/** Bir WS bağlantısı + ona bağlı oyuncu kimliği. */
export class Connection {
  readonly id: string;
  readonly playerId: string;
  nickname: string;
  roomCode: string | null = null;
  avatar: string | null = null; // kuşanılan avatar emojisi (bağlantıda yüklenir)

  constructor(
    id: string,
    playerId: string,
    nickname: string,
    private readonly ws: WebSocket,
  ) {
    this.id = id;
    this.playerId = playerId;
    this.nickname = nickname;
  }

  send(msg: ServerMessage): void {
    if (this.ws.readyState === this.ws.OPEN) {
      this.ws.send(encode(msg));
    }
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      /* yoksay */
    }
  }
}
