"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRoom } from "@/lib/useRoom";
import { RoomChrome } from "@/components/RoomChrome";

interface Stroke {
  color: string;
  size: number;
  points: [number, number][];
}
interface DGView {
  phase: "drawing" | "reveal" | "gameOver";
  turn: number;
  totalTurns: number;
  drawerId: string;
  drawerNickname: string;
  youAreDrawer: boolean;
  strokes: Stroke[];
  deadline: number;
  word: string | null;
  wordLen: number;
  youGuessed: boolean;
  players: { id: string; nickname: string; score: number; guessed: boolean }[];
}

const COLORS = ["#111827", "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ffffff"];
const SIZES = [3, 6, 12];
const BG = "#ffffff";

export function DrawGuessClient({
  roomCode,
  game,
  bot,
}: {
  roomCode: string;
  game: string;
  bot: boolean;
}) {
  // Canlı stroke'lar (event'lerle gelir; room_state baz alır)
  const [liveStrokes, setLiveStrokes] = useState<Stroke[]>([]);
  const [chat, setChat] = useState<{ nick: string; text: string; ok?: boolean }[]>([]);
  const meRef = useRef<string | null>(null);

  const onEvent = useCallback((ev: unknown) => {
    const e = ev as { type: string; [k: string]: unknown };
    if (e.type === "stroke") {
      if (e.by === meRef.current) return; // kendi stroke'umu yerel çizdim
      setLiveStrokes((s) => [...s, e.stroke as Stroke]);
    } else if (e.type === "clear") {
      setLiveStrokes([]);
    } else if (e.type === "guessChat") {
      setChat((c) => [...c.slice(-30), { nick: e.nickname as string, text: e.text as string }]);
    } else if (e.type === "correct") {
      setChat((c) => [...c.slice(-30), { nick: e.nickname as string, text: "bildi! ✅", ok: true }]);
    } else if (e.type === "timeUp") {
      setChat((c) => [...c.slice(-30), { nick: "•", text: `Süre doldu — kelime: ${e.word}`, ok: true }]);
    }
  }, []);

  const room = useRoom(roomCode, game, bot, onEvent);
  meRef.current = room.me;

  const view = (room.snap?.gameView as DGView | null) ?? null;
  const status = room.snap?.status;
  const playing = status === "playing";

  // room_state geldiğinde stroke baz çizgisini otoriteden al
  useEffect(() => {
    if (view) setLiveStrokes(view.strokes);
  }, [view?.strokes]); // eslint-disable-line react-hooks/exhaustive-deps

  // timer
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const secLeft = view && view.phase !== "gameOver" ? Math.max(0, Math.ceil((view.deadline - now) / 1000)) : 0;

  // çizim araçları
  const [color, setColor] = useState(COLORS[0]!);
  const [size, setSize] = useState(SIZES[1]!);
  const drawing = useRef(false);
  const buffer = useRef<[number, number][]>([]);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const canDraw = !!(playing && view?.youAreDrawer && view.phase === "drawing");

  function ptFromEvent(e: React.PointerEvent): [number, number] {
    const rect = svgRef.current!.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ];
  }
  function flush(final = false) {
    if (buffer.current.length < (final ? 1 : 2)) return;
    const seg = buffer.current.slice();
    room.send({ t: "game_action", action: { type: "stroke", color, size, points: seg } });
    setLiveStrokes((s) => [...s, { color, size, points: seg }]); // yerel optimistik
    buffer.current = [seg[seg.length - 1]!]; // sürekliliği koru
  }
  function onDown(e: React.PointerEvent) {
    if (!canDraw) return;
    drawing.current = true;
    buffer.current = [ptFromEvent(e)];
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    if (!canDraw || !drawing.current) return;
    buffer.current.push(ptFromEvent(e));
    if (buffer.current.length >= 6) flush();
  }
  function onUp() {
    if (!drawing.current) return;
    drawing.current = false;
    flush(true);
    buffer.current = [];
  }

  // tahmin
  const [guess, setGuess] = useState("");
  function sendGuess() {
    const g = guess.trim();
    if (g) {
      room.send({ t: "game_action", action: { type: "guess", text: g } });
      setGuess("");
    }
  }

  const wordDisplay = (() => {
    if (!view) return "";
    if (view.word) return view.word.toLocaleUpperCase("tr");
    return Array.from({ length: view.wordLen }, () => "_").join(" ");
  })();

  return (
    <RoomChrome room={room} status={status}>
      {view && (playing || status === "finished") && (
        <div className="mt-4">
          {/* tur / süre / kelime */}
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-[var(--color-muted)]">
              Tur {view.turn}/{view.totalTurns}
            </span>
            <span className="font-mono text-lg tracking-widest">{wordDisplay}</span>
            <span className={secLeft <= 10 ? "text-[var(--color-p1)]" : "text-[var(--color-muted)]"}>
              ⏱ {secLeft}s
            </span>
          </div>

          <div className="mb-2 text-center text-sm font-semibold">
            {view.phase === "reveal" ? (
              <span className="text-[var(--color-accent)]">Kelime: {view.word}</span>
            ) : view.youAreDrawer ? (
              "✏️ Sıra sende — çiz!"
            ) : (
              `${view.drawerNickname} çiziyor`
            )}
          </div>

          {/* tuval */}
          <svg
            ref={svgRef}
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={onUp}
            className={`aspect-square w-full rounded-xl border border-[var(--color-line)] ${
              canDraw ? "cursor-crosshair touch-none" : ""
            }`}
            style={{ background: BG }}
          >
            {liveStrokes.map((st, i) => (
              <polyline
                key={i}
                points={st.points.map(([x, y]) => `${x},${y}`).join(" ")}
                fill="none"
                stroke={st.color}
                strokeWidth={st.size}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {/* çizen araçları */}
          {canDraw && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex gap-1">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full border ${color === c ? "ring-2 ring-[var(--color-accent)]" : "border-[var(--color-line)]"}`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
              </div>
              <div className="ml-auto flex gap-1">
                {SIZES.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setSize(sz)}
                    className={`flex h-7 w-7 items-center justify-center rounded ${size === sz ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]" : "bg-[var(--color-line)]"}`}
                  >
                    <span className="rounded-full bg-current" style={{ width: sz + 2, height: sz + 2 }} />
                  </button>
                ))}
                <button
                  onClick={() => room.send({ t: "game_action", action: { type: "clear" } })}
                  className="rounded bg-[var(--color-line)] px-2 text-sm"
                >
                  Temizle
                </button>
              </div>
            </div>
          )}

          {/* tahmin kutusu (çizmeyenler) */}
          {!view.youAreDrawer && view.phase === "drawing" && (
            <div className="mt-3 flex gap-2">
              <input
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendGuess()}
                disabled={view.youGuessed}
                placeholder={view.youGuessed ? "Bildin! ✅" : "Tahminini yaz…"}
                className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2 text-sm disabled:opacity-50"
              />
              <button
                onClick={sendGuess}
                disabled={view.youGuessed}
                className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-ink)] disabled:opacity-40"
              >
                Tahmin
              </button>
            </div>
          )}

          {/* skor tablosu */}
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {[...view.players]
              .sort((a, b) => b.score - a.score)
              .map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm ${
                    p.id === view.drawerId
                      ? "border-[var(--color-accent)]"
                      : "border-[var(--color-line)]"
                  } ${p.id === room.me ? "bg-[var(--color-panel)]" : ""}`}
                >
                  <span>
                    {p.id === view.drawerId ? "✏️ " : p.guessed ? "✅ " : ""}
                    {p.nickname}
                  </span>
                  <span className="font-mono text-[var(--color-accent)]">{p.score}</span>
                </div>
              ))}
          </div>

          {/* tahmin akışı */}
          {chat.length > 0 && (
            <div className="mt-3 max-h-24 overflow-y-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2 text-xs">
              {chat.map((c, i) => (
                <div key={i} className={c.ok ? "text-[var(--color-good)]" : "text-[var(--color-muted)]"}>
                  <b className="text-[var(--color-txt)]">{c.nick}:</b> {c.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </RoomChrome>
  );
}
