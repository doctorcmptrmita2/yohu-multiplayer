/**
 * Seviye sistemi (saf). PRD: "seviye eşiği: level n → n²×100 XP".
 * Yorum: L. seviyeye ulaşmak için (L-1)²×100 XP gerekir → level 1=0, 2=100, 3=400, 4=900…
 */
export interface LevelInfo {
  level: number;
  xp: number;
  /** Bu seviyenin başlangıç XP eşiği. */
  floor: number;
  /** Sonraki seviyenin XP eşiği. */
  next: number;
  /** Bu seviye içindeki ilerleme yüzdesi (0..1). */
  progress: number;
  /** Sonraki seviyeye kalan XP. */
  toNext: number;
}

export function xpForLevel(level: number): number {
  const l = Math.max(1, level);
  return (l - 1) * (l - 1) * 100;
}

export function levelInfo(xp: number): LevelInfo {
  const safe = Math.max(0, xp);
  const level = Math.floor(Math.sqrt(safe / 100)) + 1;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const span = next - floor;
  return {
    level,
    xp: safe,
    floor,
    next,
    progress: span > 0 ? (safe - floor) / span : 0,
    toNext: Math.max(0, next - safe),
  };
}
