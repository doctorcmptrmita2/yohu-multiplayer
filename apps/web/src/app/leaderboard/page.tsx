import type { Metadata } from "next";
import { Leaderboard } from "@/components/Leaderboard";
import { liveGames } from "@/lib/games";

export const metadata: Metadata = {
  title: "Liderlik Tablosu",
  description:
    "YoHU liderlik tablosu — en yüksek XP'li oyuncular ve oyun bazlı en çok kazananlar. Sen de oyna, sıralamaya gir.",
  alternates: { canonical: "/leaderboard" },
};

export default function LeaderboardPage() {
  const games = liveGames();
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Liderlik Tablosu</h1>
      <p className="mb-6 text-[var(--color-muted)]">
        En yüksek XP'li oyuncular ve her oyunun şampiyonları. Maç oyna, XP kazan, yüksel.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <Leaderboard title="Genel — En Yüksek XP" />
        {games.map((g) => (
          <Leaderboard key={g.slug} game={g.slug} title={`${g.emoji} ${g.title}`} />
        ))}
      </div>
    </div>
  );
}
