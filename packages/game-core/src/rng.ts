/**
 * Deterministik, seed'lenebilir RNG (mulberry32).
 *
 * Server-authoritative ilkesi: zar/kart/dağıtım gibi rastgelelik DAİMA server'da
 * bu sınıfla üretilir. Aynı seed → aynı dizi (testlerde tekrarlanabilir, maç
 * tekrar oynatılabilir/denetlenebilir).
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    // 32-bit'e sıkıştır
    this.state = seed >>> 0;
  }

  /** [0, 1) */
  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** [min, max] aralığında tamsayı (zar için: int(1, 6)). */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Diziyi yerinde Fisher-Yates ile karıştırır (kart destesi). */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
    return arr;
  }
}

/** Maç başında bir kez üretilecek seed (server tarafında). */
export function makeSeed(): number {
  // Not: Workflow ortamında Math.random kısıtlı olabilir; server'da serbest.
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
