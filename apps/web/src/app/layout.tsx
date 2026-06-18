import type { Metadata } from "next";
import Link from "next/link";
import { AccountBadge } from "@/components/AccountBadge";
import { SITE_URL } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "YoHU — Arkadaşlarınla Hemen Oyna",
    template: "%s · YoHU",
  },
  description:
    "Tarayıcıda multiplayer oyunlar. Oda kur, linki gönder, arkadaşınla saniyeler içinde oyna. İndirme yok, hesap şart değil.",
  openGraph: { siteName: "YoHU", type: "website" },
  twitter: { card: "summary_large_image" },
};

const NAV = [
  { href: "/", label: "Oyunlar", icon: "🎮" },
  { href: "/leaderboard", label: "Liderlik", icon: "🏆" },
  { href: "/shop", label: "Dükkân", icon: "🛍️" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <header className="sticky top-0 z-50 border-b border-[var(--color-line)]/70 bg-[var(--color-bg)]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
            <Link href="/" className="mr-2 flex items-center gap-2 text-xl font-extrabold tracking-tight">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl text-base"
                style={{ background: "linear-gradient(135deg,#ffc233,#ff8a3d)", color: "#2a1a05" }}
              >
                Y
              </span>
              <span>
                Yo<span className="text-[var(--color-accent)]">HU</span>
              </span>
            </Link>

            <nav className="hidden gap-1 sm:flex">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-panel)] hover:text-[var(--color-txt)]"
                >
                  <span className="mr-1">{n.icon}</span>
                  {n.label}
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2 text-sm">
              <span className="hidden items-center gap-1.5 rounded-full bg-[var(--color-panel)] px-3 py-1.5 text-[var(--color-muted)] md:flex">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-good)]" />
                canlı
              </span>
              <span className="rounded-full bg-[var(--color-panel)] px-3 py-1.5">
                <AccountBadge />
              </span>
            </div>
          </div>

          {/* mobil nav */}
          <nav className="flex gap-1 overflow-x-auto px-4 pb-2 sm:hidden">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="whitespace-nowrap rounded-full bg-[var(--color-panel)] px-3 py-1.5 text-sm text-[var(--color-muted)]"
              >
                <span className="mr-1">{n.icon}</span>
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

        <footer className="mt-16 border-t border-[var(--color-line)]">
          <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-[var(--color-muted)]">
            <div className="text-lg font-bold text-[var(--color-txt)]">
              Yo<span className="text-[var(--color-accent)]">HU</span>
            </div>
            <p className="mt-1">Multiplayer HTML5 oyunlar · Arkadaşlarınla hemen oyna · İndirme yok.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
