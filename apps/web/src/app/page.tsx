import Link from "next/link";
import { GAMES, liveGames } from "@/lib/games";
import { GameGrid } from "@/components/GameGrid";
import { GameCard } from "@/components/GameCard";
import { gradient } from "@/lib/theme";

export default function HomePage() {
  const live = liveGames();
  const featured = live[0];
  const quickPlay = live.slice(0, 6);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--color-line)] p-6 sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(40rem 30rem at 0% 0%, rgba(255,138,61,.18), transparent 55%), radial-gradient(40rem 30rem at 100% 100%, rgba(51,181,255,.16), transparent 55%)",
          }}
        />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-panel)] px-3 py-1 text-xs font-semibold text-[var(--color-muted)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-good)]" />
              {live.length} oyun canlı
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Arkadaşlarınla
              <br />
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: "linear-gradient(120deg,#ffc233,#ff8a3d)" }}
              >
                hemen oyna.
              </span>
            </h1>
            <p className="mt-4 max-w-md text-[var(--color-muted)]">
              İndirme yok. Hesap şart değil. Oda aç, linki gönder, oyuna başla. Masaüstü ve mobilde
              multiplayer HTML5 oyunlar.
            </p>
            {featured && (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={`/play?game=${featured.slug}`}
                  className="rounded-xl px-5 py-3 font-bold text-[var(--color-accent-ink)] shadow-lg transition hover:brightness-105"
                  style={{ background: "linear-gradient(135deg,#ffc233,#ff8a3d)" }}
                >
                  ▶ {featured.title} oyna
                </Link>
                <Link
                  href="#oyunlar"
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] px-5 py-3 font-semibold transition hover:border-[var(--color-accent)]"
                >
                  Tüm oyunları gör
                </Link>
              </div>
            )}
          </div>

          {/* öne çıkan oyun kartı */}
          {featured && (
            <div className="hidden lg:block">
              <div className="animate-floaty">
                <GameCard game={featured} featured />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* HIZLI OYNA */}
      {quickPlay.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            ⚡ Hızlı oyna
          </h2>
          <div className="flex flex-wrap gap-2">
            {quickPlay.map((g) => (
              <Link
                key={g.slug}
                href={`/play?game=${g.slug}`}
                className="flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] py-2 pl-2 pr-4 text-sm font-medium transition hover:-translate-y-0.5 hover:border-[var(--color-accent)]"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-lg"
                  style={{ background: gradient(g.category) }}
                >
                  {g.emoji}
                </span>
                {g.title.replace("YoHU ", "")}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* TÜM OYUNLAR */}
      <section id="oyunlar" className="mt-10 scroll-mt-20">
        <h2 className="mb-4 text-2xl font-bold">Tüm Oyunlar</h2>
        <GameGrid games={GAMES} />
      </section>
    </div>
  );
}
