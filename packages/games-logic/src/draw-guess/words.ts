/** Draw & Guess kelime paketleri. MVP için küçük, oyunlaştırılmış listeler. */

export const WORDS_TR = [
  "elma", "araba", "güneş", "kedi", "köpek", "ağaç", "ev", "balık", "çiçek", "kitap",
  "gözlük", "şapka", "uçak", "gemi", "köprü", "yıldız", "ay", "bulut", "dağ", "deniz",
  "kalem", "saat", "anahtar", "telefon", "bisiklet", "top", "kale", "robot", "ejderha", "kelebek",
  "şemsiye", "havuç", "muz", "pizza", "dondurma", "fil", "aslan", "penguen", "ahtapot", "roket",
];

export const WORDS_EN = [
  "apple", "car", "sun", "cat", "dog", "tree", "house", "fish", "flower", "book",
  "glasses", "hat", "plane", "ship", "bridge", "star", "moon", "cloud", "mountain", "sea",
  "pencil", "clock", "key", "phone", "bicycle", "ball", "castle", "robot", "dragon", "butterfly",
  "umbrella", "carrot", "banana", "pizza", "icecream", "elephant", "lion", "penguin", "octopus", "rocket",
];

export function wordPool(lang: "tr" | "en"): string[] {
  return lang === "en" ? WORDS_EN : WORDS_TR;
}

/**
 * Tahmin normalizasyonu: küçük harf, boşluk/işaret temizliği, Türkçe harf sadeleştirme.
 * "Köpek!" ve "kopek" ikisi de "köpek" ile eşleşsin.
 */
export function normalizeGuess(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .trim()
    .replace(/[ıİ]/g, "i")
    .replace(/[şŞ]/g, "s")
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

export function isCorrectGuess(guess: string, word: string): boolean {
  return normalizeGuess(guess) === normalizeGuess(word);
}
