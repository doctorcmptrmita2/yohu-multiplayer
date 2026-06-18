"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ServerMessage,
  ClientMessage,
  RoomSnapshot,
  MatchResult,
  AchievementDef,
} from "@yohu/protocol";
import { rtWs } from "./rt";
import { ensureIdentity } from "./identity";
import { BASE_PATH } from "./config";

export interface UseRoom {
  me: string | null;
  snap: RoomSnapshot | null;
  result: MatchResult | null;
  connected: boolean;
  /** Bu oyuncunun koltuk indeksi (yoksa null). */
  mySeat: number | null;
  isHost: boolean;
  send: (msg: ClientMessage) => void;
  shareLink: string;
  clearResult: () => void;
  /** Bu oturumda açılan başarımlar (maç sonrası gelir). */
  unlocked: AchievementDef[];
  dismissUnlocked: () => void;
}

/**
 * Tüm oyunların paylaştığı oda bağlantı/lobby state'i. Oyun-spesifik kısım
 * (tahta) component'lere bırakılır; bu hook bağlantı, koltuk, davet, bot-kurulum
 * ve maç-sonu akışını yönetir.
 */
export function useRoom(
  roomCode: string,
  game: string,
  bot: boolean,
  onGameEvent?: (ev: unknown) => void,
): UseRoom {
  const wsRef = useRef<WebSocket | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [snap, setSnap] = useState<RoomSnapshot | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [connected, setConnected] = useState(false);
  const [unlocked, setUnlocked] = useState<AchievementDef[]>([]);
  const botSetupDone = useRef(false);
  // En güncel handler'ı tut (effect mount'ta bir kez kurulur).
  const eventCbRef = useRef(onGameEvent);
  eventCbRef.current = onGameEvent;

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const id = await ensureIdentity();
      if (cancelled) return;

      const params = new URLSearchParams({ game });
      if (id) params.set("token", id.token);
      else params.set("nick", "Misafir");
      if (roomCode !== "new") params.set("room", roomCode);

      const ws = new WebSocket(`${rtWs()}?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => setConnected(false);
      ws.onmessage = (e) => {
        const m: ServerMessage = JSON.parse(e.data);
        switch (m.t) {
          case "welcome":
            setMe(m.you);
            break;
          case "room_state":
            setSnap(m.snapshot);
            if (roomCode === "new" && m.snapshot.code) {
              const q = bot
                ? `?room=${m.snapshot.code}&game=${game}&bot=1`
                : `?room=${m.snapshot.code}&game=${game}`;
              window.history.replaceState(null, "", `${BASE_PATH}/play${q}`);
            }
            break;
          case "game_event":
            eventCbRef.current?.(m.event);
            break;
          case "match_over":
            setResult(m.result);
            break;
          case "unlocked":
            setUnlocked((prev) => [...prev, ...m.achievements]);
            break;
          case "error":
            console.warn("server error:", m.message);
            break;
        }
      };
    })();

    return () => {
      cancelled = true;
      wsRef.current?.close();
    };
    // mount başında sabit; tekrar bağlanma istemiyoruz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bot modu: host olunca bir kez ready + bot ekle
  useEffect(() => {
    if (!bot || botSetupDone.current || !snap || !me) return;
    if (snap.hostId === me && snap.status === "waiting") {
      botSetupDone.current = true;
      send({ t: "ready", value: true });
      send({ t: "add_bot", level: "hard" });
    }
  }, [bot, snap, me, send]);

  const mySeat = snap?.seats.find((s) => s.playerId === me)?.seat ?? null;
  const isHost = snap?.hostId === me && me !== null;

  const shareLink =
    typeof window !== "undefined" && snap?.code
      ? `${window.location.origin}${BASE_PATH}/play?room=${snap.code}&game=${game}`
      : "";

  return {
    me,
    snap,
    result,
    connected,
    mySeat,
    isHost,
    send,
    shareLink,
    clearResult: () => setResult(null),
    unlocked,
    dismissUnlocked: () => setUnlocked([]),
  };
}
