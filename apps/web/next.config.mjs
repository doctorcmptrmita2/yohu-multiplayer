/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hostinger shared hosting: tamamen statik dosya çıktısı (out/), sunucu yok.
  output: "export",
  // Alt klasörden servis: public_html/multiplayer → <domain>/multiplayer
  // (DEĞİŞTİRİRSEN src/lib/config.ts içindeki BASE_PATH'i de güncelle.)
  basePath: "/multiplayer",
  // Apache: /games/chess/ → games/chess/index.html olarak servis edilsin.
  trailingSlash: true,
  images: {
    // Statik host'ta on-demand optimizer yok; görseller olduğu gibi servis edilir
    // (bu yüzden kapaklar önceden sıkıştırılır — scripts/optimize-covers.mjs).
    unoptimized: true,
  },
  // Monorepo: workspace paketlerini transpile et.
  transpilePackages: ["@yohu/protocol"],
};

export default nextConfig;
