// Kapak PNG'lerini web için sıkıştırır: 640px, kaliteli JPEG (<slug>.jpg).
// Statik host'ta on-demand optimizer olmadığından kaynaklar önceden küçültülür.
// Çalıştırma: node apps/web/scripts/optimize-covers.mjs
import Jimp from "jimp";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIR = join(__dirname, "..", "public", "games");
const MANIFEST = join(__dirname, "..", "src", "lib", "covers.json");

const WIDTH = 640;
const QUALITY = 78;

const slugs = JSON.parse(readFileSync(MANIFEST, "utf8"));

(async () => {
  for (const slug of slugs) {
    const inPath = join(DIR, `${slug}.png`);
    const outPath = join(DIR, `${slug}.jpg`);
    const img = await Jimp.read(inPath);
    img.resize(WIDTH, Jimp.AUTO).quality(QUALITY);
    await img.writeAsync(outPath);
    const before = readFileSync(inPath).length;
    const after = readFileSync(outPath).length;
    console.log(
      `  ${slug}: ${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB jpg`,
    );
  }
  console.log(`\n✓ ${slugs.length} kapak sıkıştırıldı (.jpg)`);
})();
