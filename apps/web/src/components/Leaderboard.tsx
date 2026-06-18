"use client";

import { useEffect, useState } from "react";
import { fetchLeaderboard, type GlobalRow, type GameRow } from "@/lib/leaderboard";

const MEDAL = ["🥇", "🥈", "🥉"];

/**
 * Liderlik tablosu. `game` verilirse o oyunda en çok galibiyet; verilmezse global XP.
 * Veri realtime /leaderboard endpoint'inden client-side çekilir (canlı, SEO'ya girmez).
 */
export function Leaderboard({ game, title }: { game?: string; title?: string }) {
  const [global, setGlobal] = useState<GlobalRow[]>([]);
  const [perGame, setPerGame] = useState<GameRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchLeaderboard(game).then((d) => {
      if (!alive) return;
      setGlobal(d.global);
      setPerGame(d.game);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [game]);

  const rows: { name: string; value: number }[] = game
    ? perGame.map((r) => ({ name: r.nickname, value: r.wins }))
    : global.map((r) => ({ name: r.nickname, value: r.xp }));
  const unit = game ? "galibiyet" : "XP";
  const heading = title ?? (game ? "En Çok Kazananlar" : "En Yüksek XP");

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-4">
      <h3 className="mb-3 flex items-center gap-2 font-semibold">🏆 {heading}</h3>
      {loading ? (
        <p className="text-sm text-[var(--color-muted)]">Yükleniyor…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          Henüz veri yok — ilk maçı sen oyna ve sıralamaya gir!
        </p>
      ) : (
        <ol className="space-y-1.5">
          {rows.map((r, i) => (
            <li
              key={i}
              className="flex items-center justify-between rounded-lg bg-[var(--color-bg)] px-3 py-2 text-sm"
            >
              <span className="flex items-center gap-2">
                <span className="w-6 text-center">{MEDAL[i] ?? `${i + 1}.`}</span>
                {r.name}
              </span>
              <span className="font-mono text-[var(--color-accent)]">
                {r.value} {unit}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
