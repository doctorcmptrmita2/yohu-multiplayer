"use client";

import { useState } from "react";
import { Chess, type Square } from "chess.js";
import { useRoom } from "@/lib/useRoom";
import { RoomChrome } from "@/components/RoomChrome";

interface ChessView {
  fen: string;
  history: string[];
  status: "playing" | "checkmate" | "stalemate" | "draw" | "resigned";
  winner: string | "draw" | null;
  lastMove: { from: string; to: string } | null;
  check: boolean;
}

const GLYPH: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

export function ChessClient({
  roomCode,
  game,
  bot,
}: {
  roomCode: string;
  game: string;
  bot: boolean;
}) {
  const room = useRoom(roomCode, game, bot);
  const [selected, setSelected] = useState<Square | null>(null);

  const status = room.snap?.status;
  const playing = status === "playing";
  const view = (room.snap?.gameView as ChessView | null) ?? null;

  const myColor: "w" | "b" | null =
    room.mySeat === null ? null : room.mySeat === 0 ? "w" : "b";

  // chess.js'i FEN'den kur (render + legal hamle highlight için)
  const chess = view ? new Chess(view.fen) : null;
  const myTurn = !!(playing && chess && myColor && chess.turn() === myColor && !view!.winner);

  const legalTargets: Set<string> = new Set();
  if (chess && selected && myTurn) {
    for (const m of chess.moves({ square: selected, verbose: true })) {
      legalTargets.add(m.to);
    }
  }

  function onSquare(sq: Square) {
    if (!chess || !myTurn) return;
    if (selected && legalTargets.has(sq)) {
      room.send({ t: "game_action", action: { type: "move", from: selected, to: sq, promotion: "q" } });
      setSelected(null);
      return;
    }
    const piece = chess.get(sq);
    if (piece && piece.color === myColor) setSelected(sq);
    else setSelected(null);
  }

  // Beyazsam beyaz altta (rank 8 üstte). Siyahsam tahtayı çevir.
  const ranks = myColor === "b" ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = myColor === "b" ? [...FILES].reverse() : FILES;

  const turnLabel = (() => {
    if (!view) return "";
    if (view.winner) {
      if (view.winner === "draw") return "Berabere";
      return view.winner === room.me ? "🏆 Kazandın!" : "Kaybettin";
    }
    if (myTurn) return view.check ? "Şah! Sıra sende" : "Sıra sende";
    return view.check ? "Şah! Rakip oynuyor" : "Rakip oynuyor";
  })();

  return (
    <RoomChrome room={room} status={status}>
      {view && (playing || status === "finished") && (
        <div className="mt-4">
          <div className="mb-2 text-center font-semibold">{turnLabel}</div>

          <div className="overflow-hidden rounded-xl border border-[var(--color-line)]">
            {ranks.map((rank) => (
              <div key={rank} className="flex">
                {files.map((file) => {
                  const sq = `${file}${rank}` as Square;
                  const piece = chess!.get(sq);
                  const dark = (FILES.indexOf(file) + rank) % 2 === 0;
                  const isSel = selected === sq;
                  const isTarget = legalTargets.has(sq);
                  const isLast =
                    view.lastMove && (view.lastMove.from === sq || view.lastMove.to === sq);
                  return (
                    <button
                      key={sq}
                      onClick={() => onSquare(sq)}
                      disabled={!myTurn}
                      className={`relative flex aspect-square w-[12.5%] items-center justify-center text-3xl leading-none sm:text-4xl ${
                        dark ? "bg-[#46618a]" : "bg-[#cdd7e8]"
                      } ${isSel ? "outline outline-2 -outline-offset-2 outline-[var(--color-accent)]" : ""} ${
                        isLast ? "brightness-110" : ""
                      }`}
                    >
                      {piece && (
                        <span className={piece.color === "w" ? "text-white drop-shadow" : "text-[#101522]"}>
                          {GLYPH[`${piece.color}${piece.type}`]}
                        </span>
                      )}
                      {isTarget && (
                        <span
                          className={`absolute h-3 w-3 rounded-full ${
                            piece ? "ring-2 ring-[var(--color-good)]" : "bg-[var(--color-good)]/70"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* hamle geçmişi */}
          {view.history.length > 0 && (
            <div className="mt-2 max-h-16 overflow-y-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2 font-mono text-xs text-[var(--color-muted)]">
              {view.history
                .map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san))
                .join(" ")}
            </div>
          )}

          {playing && (
            <button
              onClick={() => room.send({ t: "game_action", action: { type: "resign" } })}
              className="mt-2 w-full rounded-lg border border-[var(--color-line)] py-2 text-sm text-[var(--color-muted)] hover:border-[var(--color-p1)] hover:text-[var(--color-p1)]"
            >
              Pes Et
            </button>
          )}
        </div>
      )}
    </RoomChrome>
  );
}
