import { getGame } from "@yohu/game-core";
import { type RoomType, achievementById } from "@yohu/protocol";
import { recordMatch } from "@yohu/db";
import { Room } from "./room.js";
import { makeRoomCode } from "./ids.js";

/** Tüm aktif odaları tutar (Sprint 0: in-memory; Faz 2: Redis ile oda→sunucu eşlemesi). */
export class RoomManager {
  private rooms = new Map<string, Room>();

  createRoom(
    gameId: string,
    type: RoomType = "private",
    config?: Record<string, unknown>,
  ): Room | null {
    const mod = getGame(gameId);
    if (!mod) return null;

    let code = makeRoomCode();
    while (this.rooms.has(code)) code = makeRoomCode();

    const room = new Room({
      code,
      module: mod,
      type,
      config: { ...mod.defaultConfig(), ...(config ?? {}) },
      onMatchOver: (room, result, players) => {
        console.log(`[match-over] room=${code} winners=${result.winners.join(",")}`);
        if (!process.env.DATABASE_URL) return; // DB yoksa atla (token'sız e2e)
        // Maçı kalıcılaştır (ateşle-unut; oyunu bloklamasın), sonra başarım bildir.
        recordMatch({
          gameId: room.module.id,
          roomCode: code,
          winners: result.winners,
          scores: result.scores,
          players,
        })
          .then(({ unlocked }) => {
            for (const [playerId, ids] of Object.entries(unlocked)) {
              const defs = ids.map(achievementById).filter((d) => d !== undefined);
              if (defs.length > 0) room.sendToPlayer(playerId, { t: "unlocked", achievements: defs });
            }
          })
          .catch((err) => console.error(`[persist] hata room=${code}:`, err));
      },
    });
    this.rooms.set(code, room);
    return room;
  }

  /** Oda yoksa belirtilen oyun için oluşturup döndürür (join-or-create). */
  getOrCreate(code: string | null, gameId: string, type: RoomType): Room | null {
    if (code) {
      const existing = this.rooms.get(code.toUpperCase());
      if (existing) return existing;
    }
    return this.createRoom(gameId, type);
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  dispose(code: string): void {
    const room = this.rooms.get(code);
    if (room) {
      room.dispose();
      this.rooms.delete(code);
    }
  }

  /** Boş odaları temizle (periyodik sweep tarafından çağrılır). */
  sweepEmpty(): number {
    let removed = 0;
    for (const [code, room] of this.rooms) {
      if (room.canDispose()) {
        room.dispose();
        this.rooms.delete(code);
        removed++;
      }
    }
    return removed;
  }

  get count(): number {
    return this.rooms.size;
  }
}
