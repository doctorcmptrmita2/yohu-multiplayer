import Link from "next/link";
import type { GameContent } from "@/lib/games";
import { CATEGORY_LABEL } from "@/lib/games";
import { CATEGORY_COLORS, gradient } from "@/lib/theme";
import { BASE_PATH } from "@/lib/config";
import covers from "@/lib/covers.json";

const COVERS = new Set(covers as string[]);

export function GameCard({ game, featured = false }: { game: GameContent; featured?: boolean }) {
  const live = game.status === "live";
  const c = CATEGORY_COLORS[game.category];

  return (
    <Link
      href={`/games/${game.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] transition-all duration-200 hover:-translate-y-1 hover:border-transparent"
      style={{ ["--glow" as string]: c.glow }}
    >
      {/* hover glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{ boxShadow: `0 12px 40px -8px ${c.glow}`, borderRadius: "1rem" }}
      />

      {/* görsel/ikon alanı */}
      <div
        className={`relative flex items-center justify-center overflow-hidden ${featured ? "h-44" : "h-28"}`}
        style={{ background: gradient(game.category) }}
      >
        {COVERS.has(game.slug) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`${BASE_PATH}/games/${game.slug}.jpg`}
            alt={`${game.title} kapak görseli`}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span
            className={`drop-shadow-lg transition-transform duration-200 group-hover:scale-110 ${
              featured ? "text-7xl" : "text-5xl"
            }`}
          >
            {game.emoji}
          </span>
        )}

        <span className="absolute left-2 top-2 rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
          {CATEGORY_LABEL[game.category]}
        </span>

        {live ? (
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-good)]" /> CANLI
          </span>
        ) : (
          <span className="absolute right-2 top-2 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-bold text-white/80 backdrop-blur-sm">
            YAKINDA
          </span>
        )}

        {/* hover play overlay */}
        {live && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 backdrop-blur-[1px] transition-opacity duration-200 group-hover:opacity-100">
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black shadow-lg">
              ▶ Oyna
            </span>
          </div>
        )}
      </div>

      {/* içerik */}
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="font-bold leading-tight group-hover:text-[var(--color-accent)]">{game.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--color-muted)]">{game.tagline}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[var(--color-muted)]">
          <span className="rounded-md bg-[var(--color-bg)] px-2 py-1">👥 {game.players}</span>
          {game.supportsBots && <span className="rounded-md bg-[var(--color-bg)] px-2 py-1">🤖 Bot</span>}
          {game.supportsLocal && <span className="rounded-md bg-[var(--color-bg)] px-2 py-1">📱 Mobil</span>}
        </div>
      </div>
    </Link>
  );
}
