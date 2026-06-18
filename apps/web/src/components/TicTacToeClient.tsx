"use client";

import { useRoom } from "@/lib/useRoom";
import { RoomChrome } from "@/components/RoomChrome";

interface TttView {
  board: number[]; // 9
  turn: 1 | 2;
  winner: 1 | 2 | "draw" | null;
  winLine: number[] | null;
}

const GLYPH = ["", "✕", "◯"];

export function TicTacToeClient({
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
  const view = (room.snap?.gameView as TttView | null) ?? null;

  const myMark = room.mySeat === null ? null : ((room.mySeat + 1) as 1 | 2);
  const myTurn = !!(playing && view && !view.winner && view.turn === myMark);
  const winSet = new Set(view?.winLine ?? []);

  return (
    <RoomChrome room={room} status={status}>
      {view && (playing || status === "finished") && (
        <div className="mt-4">
          <div className="mb-2 text-center font-semibold">
            {view.winner
              ? view.winner === "draw"
                ? "Berabere"
                : view.winner === myMark
                  ? "🏆 Kazandın!"
                  : "Kaybettin"
              : myTurn
                ? `Sıra sende (${GLYPH[myMark ?? 0]})`
                : `Sıra: ${GLYPH[view.turn]}`}
          </div>

          <div className="mx-auto grid w-full max-w-[18rem] grid-cols-3 gap-2">
            {view.board.map((v, i) => {
              const win = winSet.has(i);
              const color = v === 1 ? "text-[var(--color-p1)]" : "text-[var(--color-p2)]";
              return (
                <button
                  key={i}
                  disabled={!myTurn || v !== 0}
                  onClick={() => room.send({ t: "game_action", action: { type: "mark", cell: i } })}
                  className={`flex aspect-square items-center justify-center rounded-xl border text-4xl font-bold ${
                    win
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)]/10"
                      : "border-[var(--color-line)] bg-[var(--color-panel)]"
                  } ${color} ${myTurn && v === 0 ? "hover:border-[var(--color-accent)]" : ""} disabled:cursor-default`}
                >
                  {GLYPH[v]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </RoomChrome>
  );
}
