"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FourDropClient } from "@/components/FourDropClient";
import { ChessClient } from "@/components/ChessClient";
import { DrawGuessClient } from "@/components/DrawGuessClient";
import { TicTacToeClient } from "@/components/TicTacToeClient";

/**
 * Oyun runtime — STATİK sayfa. Oda kodu ve oyun query'den okunur (/play?room=CODE&game=...).
 * Statik export'ta arbitrary dinamik segment olamadığı için tek statik sayfa + query param.
 */
function PlayInner() {
  const sp = useSearchParams();
  const game = sp.get("game") ?? "four-drop";
  const roomCode = sp.get("room") ?? "new";
  const bot = sp.get("bot") === "1";

  return (
    <div>
      <Link
        href={`/games/${game}`}
        className="mb-4 inline-block text-sm text-[var(--color-muted)] hover:text-[var(--color-txt)]"
      >
        ← Oyun sayfasına dön
      </Link>
      {game === "four-drop" ? (
        <FourDropClient roomCode={roomCode} game={game} bot={bot} />
      ) : game === "chess" ? (
        <ChessClient roomCode={roomCode} game={game} bot={bot} />
      ) : game === "draw-and-guess" ? (
        <DrawGuessClient roomCode={roomCode} game={game} bot={bot} />
      ) : game === "tic-tac-toe" ? (
        <TicTacToeClient roomCode={roomCode} game={game} bot={bot} />
      ) : (
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 text-center text-[var(--color-muted)]">
          Bu oyun henüz oynanabilir değil.
        </div>
      )}
    </div>
  );
}

export default function PlayPage() {
  return (
    <Suspense fallback={<div className="text-[var(--color-muted)]">Yükleniyor…</div>}>
      <PlayInner />
    </Suspense>
  );
}
