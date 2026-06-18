"use client";

import { useRoom } from "@/lib/useRoom";
import { RoomChrome } from "@/components/RoomChrome";

interface GameView {
  board: number[][]; // [row][col], row 0 = alt
  turn: 1 | 2;
  winner: 1 | 2 | "draw" | null;
  winLine: [number, number][] | null;
}

export function FourDropClient({
  roomCode,
  game,
  bot,
}: {
  roomCode: string;
  game: string;
  bot: boolean;
}) {
  const room = useRoom(roomCode, game, bot);
  const status = room.snap?.status;
  const playing = status === "playing";
  const view = (room.snap?.gameView as GameView | null) ?? null;

  const myDisc = room.mySeat === null ? null : ((room.mySeat + 1) as 1 | 2);
  const myTurn = !!(playing && view && !view.winner && view.turn === myDisc);
  const winSet = new Set((view?.winLine ?? []).map(([r, c]) => `${r},${c}`));

  return (
    <RoomChrome room={room} status={status}>
      {view && (playing || status === "finished") && (
        <div className="mt-4">
          <div className="mb-2 text-center font-semibold">
            {view.winner
              ? view.winner === "draw"
                ? "Berabere"
                : view.winner === myDisc
                  ? "🏆 Kazandın!"
                  : "Kaybettin"
              : myTurn
                ? "Sıra sende"
                : `Sıra: oyuncu ${view.turn}`}
          </div>

          <div className="grid grid-cols-7 gap-1.5 rounded-xl bg-[#10204a] p-2">
            {Array.from({ length: 6 }, (_, ri) => 5 - ri).flatMap((r) =>
              Array.from({ length: 7 }, (_, c) => {
                const v = view.board[r]?.[c] ?? 0;
                const win = winSet.has(`${r},${c}`);
                const color =
                  v === 1
                    ? "bg-[var(--color-p1)]"
                    : v === 2
                      ? "bg-[var(--color-p2)]"
                      : "bg-[#0a1430]";
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`aspect-square rounded-full ${color} ${win ? "ring-2 ring-white" : ""}`}
                  />
                );
              }),
            )}
          </div>

          <div className="mt-1.5 grid grid-cols-7 gap-1.5 px-2">
            {Array.from({ length: 7 }, (_, c) => (
              <button
                key={c}
                disabled={!myTurn}
                onClick={() => room.send({ t: "game_action", action: { type: "drop", column: c } })}
                className="rounded bg-[var(--color-line)] py-1.5 text-sm font-bold disabled:opacity-30 enabled:hover:bg-[var(--color-accent)] enabled:hover:text-[var(--color-accent-ink)]"
              >
                ▼
              </button>
            ))}
          </div>
        </div>
      )}
    </RoomChrome>
  );
}
