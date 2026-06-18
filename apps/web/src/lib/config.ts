/**
 * Dağıtım yapılandırması. Alt yol (basePath) ile servis edilir: <domain>/multiplayer
 *
 * ÖNEMLİ: BASE_PATH değeri next.config.mjs içindeki `basePath` ile AYNI olmalı.
 * SITE_URL = tam genel adres (canonical/sitemap/OG için). Production'da .env ile ayarla.
 */
export const BASE_PATH = "/multiplayer";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://app.yohu.io/multiplayer";
