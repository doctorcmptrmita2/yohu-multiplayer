/**
 * Drizzle şeması — MVP tabloları.
 *
 * PRD'deki 24 tablonun çoğu Faz 2-3 işi; burada sadece MVP'nin ihtiyacı:
 * kimlik (users, guest_sessions) + maç kalıcılığı (matches, match_players).
 * XP, kalıcı oyuncunun (guest/user) satırında tutulur.
 */
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").unique(),
  username: text("username"),
  passwordHash: text("password_hash"),
  xp: integer("xp").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  avatar: text("avatar"), // kuşanılan avatar item id (null = varsayılan)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const guestSessions = pgTable("guest_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  guestUuid: text("guest_uuid").notNull().unique(),
  nickname: text("nickname").notNull(),
  /** Misafir hesaba dönüşürse burada users.id'ye bağlanır. */
  userId: uuid("user_id").references(() => users.id),
  xp: integer("xp").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  avatar: text("avatar"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userInventory = pgTable(
  "user_inventory",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    playerId: text("player_id").notNull(),
    itemId: text("item_id").notNull(),
    acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("user_inventory_player_idx").on(t.playerId),
    uniqueIndex("user_inventory_unique").on(t.playerId, t.itemId),
  ],
);

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  gameId: text("game_id").notNull(),
  roomCode: text("room_code").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }).notNull().defaultNow(),
  winners: jsonb("winners").notNull(), // PlayerId[]
  scores: jsonb("scores").notNull(), // Record<PlayerId, number>
});

export const userAchievements = pgTable(
  "user_achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Polimorfik oyuncu kimliği (guest_uuid ya da user id). */
    playerId: text("player_id").notNull(),
    achievementId: text("achievement_id").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("user_achievements_player_idx").on(t.playerId),
    uniqueIndex("user_achievements_unique").on(t.playerId, t.achievementId),
  ],
);

export const matchPlayers = pgTable(
  "match_players",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    /** Polimorfik: guest_uuid ya da user id (FK yok — tek kolonda iki tür). */
    playerId: text("player_id").notNull(),
    nickname: text("nickname").notNull(),
    seat: integer("seat").notNull(),
    result: text("result").notNull(), // 'win' | 'loss' | 'draw'
    score: integer("score").notNull().default(0),
    xpEarned: integer("xp_earned").notNull().default(0),
    isBot: boolean("is_bot").notNull().default(false),
  },
  (t) => [index("match_players_player_idx").on(t.playerId)],
);
