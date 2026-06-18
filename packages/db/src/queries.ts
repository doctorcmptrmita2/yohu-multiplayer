/** Uygulama sorgu yardımcıları (web + realtime paylaşır). */
import { eq, and, sql, desc } from "drizzle-orm";
import { COIN_REWARD, type ShopItem } from "@yohu/protocol";
import { getDb } from "./client.js";
import {
  users,
  guestSessions,
  matches,
  matchPlayers,
  userAchievements,
  userInventory,
} from "./schema.js";

/** guest_uuid yoksa oluştur, varsa nickname'i güncelle. Döner: kalıcı kimlik. */
export async function ensureGuest(guestUuid: string, nickname: string) {
  const db = getDb();
  const [row] = await db
    .insert(guestSessions)
    .values({ guestUuid, nickname })
    .onConflictDoUpdate({ target: guestSessions.guestUuid, set: { nickname } })
    .returning();
  return row!;
}

// --- hesap (guest → user dönüşümü) ----------------------------------------

export interface UserRow {
  id: string;
  email: string | null;
  username: string | null;
  xp: number;
}

/**
 * Yeni hesap oluştur. fromGuestUuid verilirse misafirin XP'sini hesaba taşı ve
 * guest_sessions.user_id ile bağla (geçmiş korunur, XP çift sayılmaz).
 * email zaten varsa null döner.
 */
export async function registerUser(input: {
  email: string;
  passwordHash: string;
  username: string;
  fromGuestUuid?: string;
}): Promise<UserRow | null> {
  const db = getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email));
  if (existing.length > 0) return null;

  let startXp = 0;
  let startCoins = 0;
  let startAvatar: string | null = null;
  let guestId: string | null = null;
  const guestUuid = input.fromGuestUuid;
  if (guestUuid) {
    const [g] = await db
      .select({
        id: guestSessions.id,
        xp: guestSessions.xp,
        coins: guestSessions.coins,
        avatar: guestSessions.avatar,
      })
      .from(guestSessions)
      .where(eq(guestSessions.guestUuid, guestUuid));
    if (g) {
      startXp = g.xp;
      startCoins = g.coins;
      startAvatar = g.avatar;
      guestId = g.id;
    }
  }

  const [user] = await db
    .insert(users)
    .values({
      email: input.email,
      username: input.username,
      passwordHash: input.passwordHash,
      xp: startXp,
      coins: startCoins,
      avatar: startAvatar,
    })
    .returning({ id: users.id, email: users.email, username: users.username, xp: users.xp });

  // Misafirin tüm ilerlemesini hesaba taşı: oturumu bağla, XP/coin'i sıfırla,
  // envanter + başarımları yeni kimliğe re-key et (çift sayım yok, kayıp yok).
  if (guestId && guestUuid) {
    await db
      .update(guestSessions)
      .set({ userId: user!.id, xp: 0, coins: 0 })
      .where(eq(guestSessions.id, guestId));
    await db
      .update(userInventory)
      .set({ playerId: user!.id })
      .where(eq(userInventory.playerId, guestUuid));
    await db
      .update(userAchievements)
      .set({ playerId: user!.id })
      .where(eq(userAchievements.playerId, guestUuid));
  }

  return user!;
}

/** E-posta ile kullanıcıyı (hash dahil) getir — giriş doğrulaması için. */
export async function getUserByEmail(email: string) {
  const db = getDb();
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      passwordHash: users.passwordHash,
      xp: users.xp,
    })
    .from(users)
    .where(eq(users.email, email));
  return row ?? null;
}

export interface PersistPlayer {
  playerId: string;
  nickname: string;
  seat: number;
  result: "win" | "loss" | "draw";
  score: number;
  xpEarned: number;
  isBot: boolean;
}

/**
 * Maç sonucunu kalıcılaştır: matches + match_players + kalıcı oyuncuların XP artışı.
 * Bot olmayan, guest_sessions'ta var olan oyuncuların xp'si artırılır.
 * Döner: { matchId, xpByPlayer } (güncel kümülatif XP, varsa).
 */
export async function recordMatch(input: {
  gameId: string;
  roomCode: string;
  winners: string[];
  scores: Record<string, number>;
  players: PersistPlayer[];
}): Promise<{
  matchId: string;
  cumulativeXp: Record<string, number>;
  unlocked: Record<string, string[]>;
}> {
  const db = getDb();
  const [match] = await db
    .insert(matches)
    .values({
      gameId: input.gameId,
      roomCode: input.roomCode,
      winners: input.winners,
      scores: input.scores,
    })
    .returning({ id: matches.id });

  const matchId = match!.id;

  if (input.players.length > 0) {
    await db.insert(matchPlayers).values(
      input.players.map((p) => ({
        matchId,
        playerId: p.playerId,
        nickname: p.nickname,
        seat: p.seat,
        result: p.result,
        score: p.score,
        xpEarned: p.xpEarned,
        isBot: p.isBot,
      })),
    );
  }

  // Kalıcı oyuncuların XP + coin'ini artır (önce misafir, yoksa kullanıcı).
  const cumulativeXp: Record<string, number> = {};
  for (const p of input.players) {
    if (p.isBot || p.xpEarned <= 0) continue;
    const coins = COIN_REWARD[p.result];
    const guestUpd = await db
      .update(guestSessions)
      .set({ xp: sql`${guestSessions.xp} + ${p.xpEarned}`, coins: sql`${guestSessions.coins} + ${coins}` })
      .where(eq(guestSessions.guestUuid, p.playerId))
      .returning({ xp: guestSessions.xp });
    if (guestUpd[0]) {
      cumulativeXp[p.playerId] = guestUpd[0].xp;
      continue;
    }
    const userUpd = await db
      .update(users)
      .set({ xp: sql`${users.xp} + ${p.xpEarned}`, coins: sql`${users.coins} + ${coins}` })
      .where(eq(users.id, p.playerId))
      .returning({ xp: users.xp });
    if (userUpd[0]) cumulativeXp[p.playerId] = userUpd[0].xp;
  }

  // Başarımları değerlendir (bot olmayan oyuncular için).
  const unlocked: Record<string, string[]> = {};
  for (const p of input.players) {
    if (p.isBot) continue;
    const newOnes = await awardAchievements(p.playerId);
    if (newOnes.length > 0) unlocked[p.playerId] = newOnes;
  }

  return { matchId, cumulativeXp, unlocked };
}

export async function getGuestXp(guestUuid: string): Promise<number | null> {
  const db = getDb();
  const [row] = await db
    .select({ xp: guestSessions.xp })
    .from(guestSessions)
    .where(eq(guestSessions.guestUuid, guestUuid));
  return row?.xp ?? null;
}

/**
 * Global leaderboard: en yüksek XP. Dönüşmemiş misafirler (user_id IS NULL) +
 * kayıtlı kullanıcılar birlikte (dönüşen misafir XP'si user'a taşındığı için çift sayılmaz).
 */
export async function topPlayers(limit = 10): Promise<{ nickname: string; xp: number }[]> {
  const db = getDb();
  const res = await db.execute(sql`
    SELECT nickname, xp FROM (
      SELECT nickname, xp FROM guest_sessions WHERE user_id IS NULL AND xp > 0
      UNION ALL
      SELECT COALESCE(username, 'Oyuncu') AS nickname, xp FROM users WHERE xp > 0
    ) t
    ORDER BY xp DESC
    LIMIT ${limit}
  `);
  return (res.rows as { nickname: string; xp: number }[]) ?? [];
}

// --- ekonomi (coin + kozmetik) ---------------------------------------------

export interface Wallet {
  type: "guest" | "user";
  coins: number;
  avatar: string | null; // kuşanılan item id
  inventory: string[]; // sahip olunan item id'leri
}

export async function getInventory(playerId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ itemId: userInventory.itemId })
    .from(userInventory)
    .where(eq(userInventory.playerId, playerId));
  return rows.map((r) => r.itemId);
}

/** Oyuncunun cüzdanı: coin, kuşanılan avatar, envanter. Yoksa null. */
export async function getWallet(playerId: string): Promise<Wallet | null> {
  const db = getDb();
  const [g] = await db
    .select({ coins: guestSessions.coins, avatar: guestSessions.avatar })
    .from(guestSessions)
    .where(eq(guestSessions.guestUuid, playerId));
  if (g) {
    return { type: "guest", coins: g.coins, avatar: g.avatar, inventory: await getInventory(playerId) };
  }
  const [u] = await db
    .select({ coins: users.coins, avatar: users.avatar })
    .from(users)
    .where(eq(users.id, playerId));
  if (u) {
    return { type: "user", coins: u.coins, avatar: u.avatar, inventory: await getInventory(playerId) };
  }
  return null;
}

async function setCoins(playerId: string, coins: number): Promise<void> {
  const db = getDb();
  const g = await db
    .update(guestSessions)
    .set({ coins })
    .where(eq(guestSessions.guestUuid, playerId))
    .returning({ id: guestSessions.id });
  if (g[0]) return;
  await db.update(users).set({ coins }).where(eq(users.id, playerId));
}

/** Avatar kuşan (guest ya da user). */
export async function setAvatar(playerId: string, itemId: string): Promise<void> {
  const db = getDb();
  const g = await db
    .update(guestSessions)
    .set({ avatar: itemId })
    .where(eq(guestSessions.guestUuid, playerId))
    .returning({ id: guestSessions.id });
  if (g[0]) return;
  await db.update(users).set({ avatar: itemId }).where(eq(users.id, playerId));
}

/** Kozmetik satın al: coin yeterli + sahip değilse düş ve envantere ekle. */
export async function buyItem(
  playerId: string,
  item: ShopItem,
): Promise<{ ok: boolean; reason?: string; coins?: number }> {
  const w = await getWallet(playerId);
  if (!w) return { ok: false, reason: "player_not_found" };
  if (item.price <= 0) return { ok: false, reason: "free_item" };
  if (w.inventory.includes(item.id)) return { ok: false, reason: "already_owned" };
  if (w.coins < item.price) return { ok: false, reason: "insufficient_coins" };

  const newCoins = w.coins - item.price;
  await setCoins(playerId, newCoins);
  const db = getDb();
  await db
    .insert(userInventory)
    .values({ playerId, itemId: item.id })
    .onConflictDoNothing({ target: [userInventory.playerId, userInventory.itemId] });
  return { ok: true, coins: newCoins };
}

// --- başarımlar ------------------------------------------------------------

export interface AchievementStats {
  totalMatches: number;
  totalWins: number;
  gamesPlayed: number; // farklı oyun sayısı
  gamesWon: number; // galibiyet alınan farklı oyun sayısı
}

/** Oyuncunun başarım koşulları için ihtiyaç duyulan toplu istatistikleri. */
export async function achievementStats(playerId: string): Promise<AchievementStats> {
  const db = getDb();
  const [row] = await db
    .select({
      totalMatches: sql<number>`count(*)::int`,
      totalWins: sql<number>`count(*) filter (where ${matchPlayers.result} = 'win')::int`,
      gamesPlayed: sql<number>`count(distinct ${matches.gameId})::int`,
      gamesWon: sql<number>`count(distinct ${matches.gameId}) filter (where ${matchPlayers.result} = 'win')::int`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(eq(matchPlayers.playerId, playerId));
  return {
    totalMatches: row?.totalMatches ?? 0,
    totalWins: row?.totalWins ?? 0,
    gamesPlayed: row?.gamesPlayed ?? 0,
    gamesWon: row?.gamesWon ?? 0,
  };
}

/** İstatistiklere göre açık olması gereken başarım id'leri (saf koşullar). */
export function evaluateAchievements(s: AchievementStats): string[] {
  const ids: string[] = [];
  if (s.totalMatches >= 1) ids.push("first_match");
  if (s.totalWins >= 1) ids.push("first_win");
  if (s.totalWins >= 10) ids.push("veteran");
  if (s.totalWins >= 50) ids.push("champion");
  if (s.gamesPlayed >= 4) ids.push("explorer");
  if (s.gamesWon >= 3) ids.push("polyglot");
  return ids;
}

export async function getUnlockedIds(playerId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ id: userAchievements.achievementId })
    .from(userAchievements)
    .where(eq(userAchievements.playerId, playerId));
  return rows.map((r) => r.id);
}

/** Verilen id'leri aç (zaten açık olanları yok say). Döner: gerçekten yeni açılanlar. */
export async function unlockAchievements(playerId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const db = getDb();
  const inserted = await db
    .insert(userAchievements)
    .values(ids.map((achievementId) => ({ playerId, achievementId })))
    .onConflictDoNothing({
      target: [userAchievements.playerId, userAchievements.achievementId],
    })
    .returning({ id: userAchievements.achievementId });
  return inserted.map((r) => r.id);
}

/** Bir maç sonrası: istatistik → değerlendir → yeni olanları aç. Yeni açılanları döndürür. */
export async function awardAchievements(playerId: string): Promise<string[]> {
  const stats = await achievementStats(playerId);
  const shouldHave = evaluateAchievements(stats);
  return unlockAchievements(playerId, shouldHave);
}

/** Bir oyuncunun (misafir ya da kullanıcı) güncel XP'si ve takma adı. */
export async function getPlayerXp(
  playerId: string,
): Promise<{ nick: string; xp: number; type: "guest" | "user" } | null> {
  const db = getDb();
  const [g] = await db
    .select({ nick: guestSessions.nickname, xp: guestSessions.xp })
    .from(guestSessions)
    .where(eq(guestSessions.guestUuid, playerId));
  if (g) return { nick: g.nick, xp: g.xp, type: "guest" };
  const [u] = await db
    .select({ nick: users.username, xp: users.xp })
    .from(users)
    .where(eq(users.id, playerId));
  if (u) return { nick: u.nick ?? "Oyuncu", xp: u.xp, type: "user" };
  return null;
}

/** Oyuncunun son maçları (geçmiş — profil sayfası için). */
export async function recentMatches(playerId: string, limit = 10) {
  const db = getDb();
  return db
    .select({
      gameId: matches.gameId,
      endedAt: matches.endedAt,
      result: matchPlayers.result,
      score: matchPlayers.score,
      xpEarned: matchPlayers.xpEarned,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(eq(matchPlayers.playerId, playerId))
    .orderBy(desc(matches.endedAt))
    .limit(limit);
}

/** Oyun bazlı leaderboard: bir oyunda en çok galibiyet alan (bot hariç) oyuncular. */
export async function topByGame(gameId: string, limit = 10) {
  const db = getDb();
  return db
    .select({
      nickname: sql<string>`max(${matchPlayers.nickname})`,
      wins: sql<number>`count(*)::int`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(
      and(
        eq(matches.gameId, gameId),
        eq(matchPlayers.result, "win"),
        eq(matchPlayers.isBot, false),
      ),
    )
    .groupBy(matchPlayers.playerId)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);
}
