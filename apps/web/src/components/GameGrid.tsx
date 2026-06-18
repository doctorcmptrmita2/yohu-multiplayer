"use client";

import { useState } from "react";
import { GameCard } from "@/components/GameCard";
import { CATEGORY_LABEL, type GameContent, type GameCategory } from "@/lib/games";

export function GameGrid({ games }: { games: GameContent[] }) {
  const [filter, setFilter] = useState<GameCategory | "all">("all");

  const cats = Array.from(new Set(games.map((g) => g.category)));
  const shown = filter === "all" ? games : games.filter((g) => g.category === filter);

  const chip = (active: boolean) =>
    `whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]"
        : "bg-[var(--color-panel)] text-[var(--color-muted)] hover:text-[var(--color-txt)]"
    }`;

  return (
    <div>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setFilter("all")} className={chip(filter === "all")}>
          Tümü
        </button>
        {cats.map((cat) => (
          <button key={cat} onClick={() => setFilter(cat)} className={chip(filter === cat)}>
            {CATEGORY_LABEL[cat]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((g) => (
          <GameCard key={g.slug} game={g} />
        ))}
      </div>
    </div>
  );
}
