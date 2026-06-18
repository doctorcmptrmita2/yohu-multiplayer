# YoHU Multiplayer — Deploy

## Mimari (karar verildi)

Tek portal, **3 parça** (her biri farklı yerde):

| Parça | Nerede | Adres |
|---|---|---|
| **Web** (Next.js statik export) | Hostinger **shared** | `<domain>/multiplayer` → `public_html/multiplayer/` |
| **Realtime** (Node + ws) | Railway / Render (ücretsiz başlar) | `rt.yohu.io` |
| **Postgres** | Neon / Supabase (ücretsiz) | (DATABASE_URL) |

> Web tamamen **statik dosya** (HTML/CSS/JS) → shared hosting'de çalışır.
> Realtime kalıcı WebSocket süreci + Postgres istediği için **dışarıda** olmak zorunda
> (shared hosting bunları çalıştıramaz). Redis şimdilik gerekmez (reconnect bellekte).

```
Tarayıcı ──https──> <domain>/multiplayer   (Hostinger shared, statik)
   └────────wss────> rt.yohu.io             (Railway) ──> Neon Postgres
```

---

## 1) Postgres (Neon — ücretsiz)

1. https://neon.tech → yeni proje → connection string'i kopyala
   (`postgres://user:pass@host/db?sslmode=require`).
2. Şemayı kur (lokalden, bir kez):
   ```bash
   DATABASE_URL="<neon_connection_string>" pnpm db:migrate
   ```

## 2) Realtime (Railway — ücretsiz başlar) → rt.yohu.io

1. https://railway.app → New Project → Deploy from GitHub repo.
2. **Root / start**: realtime'ı başlat:
   - Start command: `node --import tsx apps/realtime/src/index.ts`
   - (Railway `PORT` verir; sunucu artık `PORT`'u otomatik okur.)
3. **Environment variables**:
   ```
   DATABASE_URL = <neon_connection_string>
   JWT_SECRET   = <openssl rand -hex 32 ile üretilmiş GÜÇLÜ değer>
   WEB_ORIGIN   = https://app.yohu.io      # CORS'u web origin'ine kısıtlar
   ```
   > `WEB_ORIGIN` = web'in **origin'i** (alt yol DEĞİL, sadece scheme+host):
   > `https://app.yohu.io`. (Subdomain `app` için DNS: `A app <Hostinger IP>`.)
4. **Custom domain**: Railway → Settings → Domains → `rt.yohu.io` ekle →
   verdiği CNAME hedefini Hostinger DNS'e gir:
   ```
   CNAME   rt   <railway-domain>.up.railway.app
   ```
   Railway TLS'i (wss://) otomatik sağlar.

## 3) Web (Hostinger shared) → <domain>/multiplayer

1. **Build'den önce** `apps/web/.env.production` doğru olsun:
   ```
   NEXT_PUBLIC_SITE_URL = https://yohu.io/multiplayer   # gerçek genel adres
   NEXT_PUBLIC_RT_URL   = wss://rt.yohu.io/ws
   ```
   > Domain `app.yohu.io` olacaksa onu yaz. `NEXT_PUBLIC_*` derleme anında gömülür.
2. Kapakları üret + sıkıştır (bir kez; değişmedikçe gerek yok):
   ```bash
   node apps/web/scripts/generate-covers.mjs   # Dezgo (.env: Dezgo_api_key)
   node apps/web/scripts/optimize-covers.mjs   # 2MB → ~90KB jpg
   ```
3. Statik export:
   ```bash
   pnpm --filter @yohu/web build      # → apps/web/out/
   ```
4. **Yükle**: `apps/web/out/` içeriğinin **tamamını** Hostinger hPanel
   **File Manager** (veya FTP) ile `public_html/multiplayer/` klasörüne kopyala.
   - Sonuç: `https://<domain>/multiplayer/` açılır.
   - `.png` yok, sadece `.jpg` kapaklar (~90KB) → hafif yükleme (~1.8 MB).

> **basePath:** Site `/multiplayer` alt yolundan servis edilir
> (`next.config.mjs` → `basePath: "/multiplayer"`, `src/lib/config.ts` → `BASE_PATH`).
> Başka bir alt klasör istersen **ikisini birden** güncelle ve yeniden build et.

---

## 4) DNS özeti (Hostinger hhPanel → DNS)

Mevcut `yohu.io` / `8top` kayıtlarına **dokunma**. Sadece realtime için:

```
CNAME   rt   <railway-domain>.up.railway.app
```

(Web ayrı subdomain DEĞİL, mevcut sitenin altında `/multiplayer` yolu → yeni DNS gerekmez.
Eğer `app.yohu.io` istersen: `A app <hosting_ip>` ya da hosting'in talimatı.)

---

## 5) Test (deploy sonrası)

1. `https://<domain>/multiplayer/` aç → modern arayüz, kapaklar yüklensin.
2. Bir oyunu **Botlarla Oyna** → tarayıcı konsolunda `wss://rt.yohu.io/ws` bağlanmalı.
3. Maç bitir → `+XP` gelsin, **Liderlik** dolsun, **Profil**'de maç geçmişi/başarım görünsün
   (bunlar Neon Postgres'e yazılır → realtime + DB çalışıyor demektir).

## 6) Sertleştirme checklist

- [ ] `JWT_SECRET` güçlü (Railway env). Dev varsayılanı KALMASIN.
- [ ] `WEB_ORIGIN` web origin'ine kısıtlı (CORS). `*` bırakma.
- [ ] Neon connection string `sslmode=require` ile.
- [ ] `NEXT_PUBLIC_SITE_URL` gerçek genel adres (canonical/sitemap/OG doğru olsun).
- [ ] Kapaklar `.jpg` (optimize) yüklendi; `.png` kaynakları yüklenmedi.

---

## Özet komutlar

```bash
# 1. DB şeması (bir kez)
DATABASE_URL="<neon>" pnpm db:migrate

# 2. Web build (her güncellemede)
#    apps/web/.env.production ayarlı olsun
pnpm --filter @yohu/web build
#    → apps/web/out/  → public_html/multiplayer/ 'e yükle

# 3. Realtime → Railway (otomatik deploy / git push)
```
