import type { MetadataRoute } from "next";
import { GAMES } from "@/lib/games";
import { SITE_URL as BASE } from "@/lib/config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/`, priority: 1 },
    { url: `${BASE}/leaderboard`, priority: 0.7 },
    ...GAMES.map((g) => ({
      url: `${BASE}/games/${g.slug}`,
      priority: g.status === "live" ? 0.9 : 0.5,
    })),
  ];
}
