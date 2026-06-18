/**
 * Idempotent şema kurulumu. drizzle-kit yerine düz SQL (etkileşimsiz, deterministik).
 * Çalıştırma: pnpm --filter @yohu/db migrate
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getPool, closeDb } from "./client.js";

// Repo kökündeki .env'i yükle (DATABASE_URL).
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".env");
if (existsSync(root)) {
  try {
    process.loadEnvFile(root);
  } catch {
    /* ignore */
  }
}

const SQL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text UNIQUE,
  username      text,
  password_hash text,
  xp            integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guest_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_uuid  text NOT NULL UNIQUE,
  nickname    text NOT NULL,
  user_id     uuid REFERENCES users(id),
  xp          integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id     text NOT NULL,
  room_code   text NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  ended_at    timestamptz NOT NULL DEFAULT now(),
  winners     jsonb NOT NULL,
  scores      jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS match_players (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id   uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id  text NOT NULL,
  nickname   text NOT NULL,
  seat       integer NOT NULL,
  result     text NOT NULL,
  score      integer NOT NULL DEFAULT 0,
  xp_earned  integer NOT NULL DEFAULT 0,
  is_bot     boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS match_players_player_idx ON match_players(player_id);

CREATE TABLE IF NOT EXISTS user_achievements (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id      text NOT NULL,
  achievement_id text NOT NULL,
  unlocked_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_achievements_player_idx ON user_achievements(player_id);
CREATE UNIQUE INDEX IF NOT EXISTS user_achievements_unique ON user_achievements(player_id, achievement_id);

-- ekonomi: coin + kuşanılan avatar (var olan tablolara eklenir)
ALTER TABLE users          ADD COLUMN IF NOT EXISTS coins  integer NOT NULL DEFAULT 0;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS avatar text;
ALTER TABLE guest_sessions ADD COLUMN IF NOT EXISTS coins  integer NOT NULL DEFAULT 0;
ALTER TABLE guest_sessions ADD COLUMN IF NOT EXISTS avatar text;

CREATE TABLE IF NOT EXISTS user_inventory (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id   text NOT NULL,
  item_id     text NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_inventory_player_idx ON user_inventory(player_id);
CREATE UNIQUE INDEX IF NOT EXISTS user_inventory_unique ON user_inventory(player_id, item_id);
`;

async function main() {
  const pool = getPool();
  await pool.query(SQL);
  console.log("✓ migrate tamam — tablolar hazır.");
  await closeDb();
}

main().catch((err) => {
  console.error("✗ migrate hatası:", err);
  process.exit(1);
});
