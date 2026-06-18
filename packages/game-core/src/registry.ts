/** Oyun kayıt defteri — gameId → GameModule eşlemesi. */
import type { AnyGameModule } from "./game-module.js";

const registry = new Map<string, AnyGameModule>();

export function registerGame(mod: AnyGameModule): void {
  if (registry.has(mod.id)) {
    throw new Error(`Game already registered: ${mod.id}`);
  }
  registry.set(mod.id, mod);
}

export function getGame(id: string): AnyGameModule | undefined {
  return registry.get(id);
}

export function listGames(): AnyGameModule[] {
  return [...registry.values()];
}
