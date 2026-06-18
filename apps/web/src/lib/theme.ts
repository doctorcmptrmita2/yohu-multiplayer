import type { GameCategory } from "./games";

/** Kategori bazlı vurgu renkleri (modern, canlı portal hissi). Inline gradient için hex. */
export const CATEGORY_COLORS: Record<GameCategory, { from: string; to: string; glow: string }> = {
  board: { from: "#3b82f6", to: "#1d4ed8", glow: "rgba(59,130,246,.35)" },
  card: { from: "#a855f7", to: "#7c3aed", glow: "rgba(168,85,247,.35)" },
  word: { from: "#10b981", to: "#059669", glow: "rgba(16,185,129,.35)" },
  puzzle: { from: "#f59e0b", to: "#d97706", glow: "rgba(245,158,11,.35)" },
  party: { from: "#ec4899", to: "#db2777", glow: "rgba(236,72,153,.35)" },
  skill: { from: "#06b6d4", to: "#0891b2", glow: "rgba(6,182,212,.35)" },
  classic: { from: "#14b8a6", to: "#0d9488", glow: "rgba(20,184,166,.35)" },
};

export function gradient(cat: GameCategory): string {
  const c = CATEGORY_COLORS[cat];
  return `linear-gradient(135deg, ${c.from}, ${c.to})`;
}
