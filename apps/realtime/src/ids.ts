import { randomBytes, randomUUID } from "node:crypto";

// Karışan karakterler yok: 0/O, 1/I/L çıkarıldı.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** 6 karakterlik okunabilir oda kodu (örn. K7P2QM). */
export function makeRoomCode(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return code;
}

export function makeGuestId(): string {
  return `guest_${randomUUID()}`;
}

export function makeBotId(seat: number): string {
  return `bot_${seat}_${randomUUID().slice(0, 8)}`;
}
