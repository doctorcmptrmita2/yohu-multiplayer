const RT_URL = process.env.NEXT_PUBLIC_RT_URL ?? "ws://localhost:8787/ws";

/** WebSocket endpoint (ws://host/ws). */
export function rtWs(): string {
  return RT_URL;
}

/** HTTP tabanı (http://host) — /guest, /register, /login, /leaderboard için. */
export function rtHttp(): string {
  return RT_URL.replace(/^ws/, "http").replace(/\/ws$/, "");
}
