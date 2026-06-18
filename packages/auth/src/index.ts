/**
 * @yohu/auth — guest/kullanıcı JWT imzalama ve doğrulama (jose, HS256).
 *
 * Web tarafı guest token üretir (mint), realtime gateway WS bağlantısında doğrular.
 * `sub` = kalıcı oyuncu kimliği (guest_sessions.guest_uuid ya da users.id).
 */
import { SignJWT, jwtVerify } from "jose";

export * from "./password.js";

export type Principal = "guest" | "user";

export interface TokenClaims {
  sub: string; // kalıcı oyuncu kimliği
  type: Principal;
  nick: string;
}

const ALG = "HS256";
const ISSUER = "yohu";
const GUEST_TTL = "30d";
const USER_TTL = "7d";

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signGuest(
  secret: string,
  guestUuid: string,
  nick: string,
): Promise<string> {
  return new SignJWT({ type: "guest", nick })
    .setProtectedHeader({ alg: ALG })
    .setSubject(guestUuid)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(GUEST_TTL)
    .sign(key(secret));
}

export async function signUser(secret: string, userId: string, nick: string): Promise<string> {
  return new SignJWT({ type: "user", nick })
    .setProtectedHeader({ alg: ALG })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(USER_TTL)
    .sign(key(secret));
}

/** Doğrula; geçersizse null döner (gateway fallback'e düşer). */
export async function verifyToken(secret: string, token: string): Promise<TokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { issuer: ISSUER });
    if (
      typeof payload.sub === "string" &&
      (payload.type === "guest" || payload.type === "user") &&
      typeof payload.nick === "string"
    ) {
      return { sub: payload.sub, type: payload.type, nick: payload.nick };
    }
    return null;
  } catch {
    return null;
  }
}
