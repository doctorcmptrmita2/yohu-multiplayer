// Dezgo AI ile oyun kapak görselleri üretir.
// Çalıştırma: node apps/web/scripts/generate-covers.mjs
// Anahtar: kök .env içindeki Dezgo_api_key (veya DEZGO_API_KEY).
import { writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..", ".."); // repo kökü
const OUT_DIR = join(__dirname, "..", "public", "games");
const MANIFEST = join(__dirname, "..", "src", "lib", "covers.json");

// kök .env'i yükle
for (const p of [join(ROOT, ".env")]) {
  if (existsSync(p)) {
    try {
      process.loadEnvFile(p);
    } catch {
      /* ignore */
    }
  }
}
const KEY = process.env.Dezgo_api_key ?? process.env.DEZGO_API_KEY;
if (!KEY) {
  console.error("✗ Dezgo anahtarı yok (.env: Dezgo_api_key).");
  process.exit(1);
}

// Endpoint + model (gerekirse env ile override edilebilir).
const ENDPOINT = process.env.DEZGO_ENDPOINT ?? "https://api.dezgo.com/text2image_sdxl";
const MODEL = process.env.DEZGO_MODEL ?? "dreamshaperxl_1024px"; // canlı, stilize SDXL

const STYLE =
  "professional mobile game cover art, vibrant colors, glossy 3d render, " +
  "studio lighting, highly detailed, centered composition, clean gradient background";
const NEGATIVE =
  "text, words, letters, numbers, watermark, logo, signature, ui, frame, border, " +
  "ugly, deformed, blurry, low quality, jpeg artifacts, extra limbs";

// Özgün, telifsiz, metinsiz prompt'lar (oyun mekaniğini anlatır).
const GAMES = [
  {
    slug: "four-drop",
    prompt:
      "a connect-four style strategy board game, glossy red and blue round game discs " +
      "dropping into a vertical grid of slots, dynamic falling motion, playful and energetic",
  },
  {
    slug: "tic-tac-toe",
    prompt:
      "a modern tic-tac-toe game, glowing neon X and O symbols floating over a sleek 3x3 grid, " +
      "blue and orange energy, minimalist and crisp",
  },
  {
    slug: "chess",
    prompt:
      "a dramatic chess scene, polished glossy chess pieces a king queen and knight, " +
      "deep blue and gold tones, cinematic dramatic lighting, premium and elegant",
  },
  {
    slug: "draw-and-guess",
    prompt:
      "a fun party drawing and guessing game, a colorful paintbrush painting playful doodles " +
      "on a white canvas, cheerful cartoon style, bright and joyful",
  },
];

const WIDTH = 1024;
const HEIGHT = 1024;

async function generate(g) {
  const body = new URLSearchParams({
    prompt: `${g.prompt}, ${STYLE}`,
    negative_prompt: NEGATIVE,
    model: MODEL,
    width: String(WIDTH),
    height: String(HEIGHT),
    steps: "30",
    guidance: "8",
    format: "png",
  });

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "X-Dezgo-Key": KEY, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${res.statusText} — ${txt.slice(0, 300)}`);
  }
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.startsWith("image/")) {
    const txt = await res.text().catch(() => "");
    throw new Error(`beklenen görsel değil (${ct}) — ${txt.slice(0, 300)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const file = join(OUT_DIR, `${g.slug}.png`);
  writeFileSync(file, buf);
  return { slug: g.slug, bytes: buf.length };
}

(async () => {
  console.log(`Dezgo → ${ENDPOINT} (model=${MODEL}, ${WIDTH}x${HEIGHT})`);
  const done = [];
  for (const g of GAMES) {
    process.stdout.write(`  ${g.slug} … `);
    try {
      const r = await generate(g);
      console.log(`✓ ${(r.bytes / 1024).toFixed(0)} KB`);
      done.push(g.slug);
    } catch (e) {
      console.log(`✗ ${e.message}`);
    }
  }
  writeFileSync(MANIFEST, JSON.stringify(done, null, 2) + "\n");
  console.log(`\nmanifest güncellendi: ${done.length}/${GAMES.length} kapak → covers.json`);
  process.exit(done.length === 0 ? 1 : 0);
})();
