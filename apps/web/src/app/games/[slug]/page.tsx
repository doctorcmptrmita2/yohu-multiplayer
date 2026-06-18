import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GAMES, getGame, CATEGORY_LABEL } from "@/lib/games";
import { JoinByCode } from "@/components/JoinByCode";
import { Leaderboard } from "@/components/Leaderboard";
import { gradient } from "@/lib/theme";
import { SITE_URL, BASE_PATH } from "@/lib/config";
import covers from "@/lib/covers.json";

const COVERS = new Set(covers as string[]);

// SSG: tüm oyun sayfalarını build-time üret.
export function generateStaticParams() {
  return GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) return {};
  return {
    title: game.h1,
    description: game.metaDescription,
    keywords: game.keywords,
    alternates: { canonical: `/games/${game.slug}` },
    openGraph: {
      title: game.h1,
      description: game.metaDescription,
      url: `/games/${game.slug}`,
    },
  };
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      <ul className="space-y-2 text-[var(--color-muted)]">
        {items.map((t, i) => (
          <li key={i} className="leading-relaxed">
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) notFound();

  const live = game.status === "live";
  const playHref = `/play?game=${game.slug}`;
  const botHref = `/play?game=${game.slug}&bot=1`;

  // JSON-LD: VideoGame + Breadcrumb + FAQ
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "VideoGame",
      name: game.title,
      description: game.metaDescription,
      genre: CATEGORY_LABEL[game.category],
      gamePlatform: "Web Browser",
      applicationCategory: "Game",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Oyunlar", item: `${SITE_URL}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: game.title,
          item: `${SITE_URL}/games/${game.slug}`,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: game.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  return (
    <article>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* breadcrumb */}
      <nav className="mb-4 text-sm text-[var(--color-muted)]">
        <Link href="/" className="hover:text-[var(--color-txt)]">
          Oyunlar
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[var(--color-txt)]">{game.title}</span>
      </nav>

      {/* hero + aksiyon paneli */}
      <div className="overflow-hidden rounded-3xl border border-[var(--color-line)] bg-[var(--color-panel)]">
        <div className="relative p-6" style={{ background: gradient(game.category) }}>
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: "linear-gradient(to top, rgba(10,14,26,.55), transparent)" }}
          />
          <div className="relative flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-black/20 text-5xl shadow-lg backdrop-blur-sm">
              {COVERS.has(game.slug) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`${BASE_PATH}/games/${game.slug}.jpg`}
                  alt={`${game.title} kapak görseli`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                game.emoji
              )}
            </div>
            <div>
              <span className="rounded-full bg-black/25 px-2 py-0.5 text-xs font-semibold text-white">
                {CATEGORY_LABEL[game.category]}
              </span>
              <h1 className="mt-1.5 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                {game.h1}
              </h1>
              <p className="mt-1 text-white/85">{game.tagline}</p>
            </div>
          </div>
        </div>
        <div className="p-6 pt-5">
          {live ? (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={playHref}
                className="rounded-xl px-5 py-2.5 font-bold text-[var(--color-accent-ink)] shadow-lg transition hover:brightness-105"
                style={{ background: "linear-gradient(135deg,#ffc233,#ff8a3d)" }}
              >
                ▶ Hemen Oyna
              </Link>
              {game.supportsBots && (
                <Link
                  href={botHref}
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-5 py-2.5 font-semibold transition hover:border-[var(--color-accent)]"
                >
                  🤖 Botlarla Oyna
                </Link>
              )}
              <Link
                href={playHref}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-5 py-2.5 font-semibold transition hover:border-[var(--color-accent)]"
              >
                ➕ Oda Oluştur
              </Link>
              <JoinByCode slug={game.slug} />
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-4 py-3 text-[var(--color-muted)]">
              Bu oyun yakında. Hazırlanıyor 🛠️
            </div>
          )}
        </div>
      </div>

      {/* SEO içerik */}
      <section className="mt-8 space-y-3 text-[var(--color-muted)]">
        {game.intro.map((p, i) => (
          <p key={i} className="leading-relaxed">
            {p}
          </p>
        ))}
      </section>

      <Section title="Nasıl Oynanır?" items={game.howToPlay} />
      <Section title="Kurallar" items={game.rules} />
      <Section title="Strateji İpuçları" items={game.strategy} />

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-semibold">Sık Sorulan Sorular</h2>
        <div className="space-y-3">
          {game.faq.map((f, i) => (
            <details
              key={i}
              className="rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] p-4"
            >
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-[var(--color-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* liderlik tablosu (canlı oyunlar için) */}
      {live && (
        <section className="mt-10">
          <Leaderboard game={game.slug} title={`${game.title} — En Çok Kazananlar`} />
        </section>
      )}

      {/* benzer oyunlar */}
      <section className="mt-10">
        <h2 className="mb-3 text-xl font-semibold">Benzer Oyunlar</h2>
        <div className="flex flex-wrap gap-3">
          {GAMES.filter((g) => g.slug !== game.slug)
            .slice(0, 4)
            .map((g) => (
              <Link
                key={g.slug}
                href={`/games/${g.slug}`}
                className="rounded-lg border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-2 hover:border-[var(--color-accent)]"
              >
                {g.emoji} {g.title}
              </Link>
            ))}
        </div>
      </section>
    </article>
  );
}
