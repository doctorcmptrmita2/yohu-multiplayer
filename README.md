# YoHU — Multiplayer HTML5 Games Platform

Standartlaştırılmış multiplayer oyun altyapısı. Bir çekirdek (oda · davet linki · bot · realtime
senkron · SEO), üzerine takılan oyun modülleri. Tam plan: [Proje.md](Proje.md).

**Durum:** Dört oyun canlı — Sprint 0 (çekirdek) → **Four Drop** → **Chess** →
**Draw & Guess** → **Tic Tac Toe**. Web (Next.js) ana sayfa + SEO oyun sayfaları +
oynanabilir runtime hazır. Her oyun arkadaş linkiyle oynanıyor (Draw & Guess hariç hepsi
bota karşı da). Dört oyun da çekirdeğe **dokunmadan**, birer `GameModule` + board component'i
eklenerek geldi ve persistence/leaderboard/profil/XP/CTA'yı otomatik miras aldı —
"çekirdeği standartlaştır, oyunu çoğalt" iddiası dört kez kanıtlandı.

Draw & Guess için çekirdeğe iki **genel** yetenek eklendi (her oyuna açık): zamanlayıcı
mekanizması (`nextDeadline`/`onDeadline` — satranç saati de kullanacak) ve yüksek-frekanslı
olaylar için `silent` broadcast (çizim stroke'ları her noktada full state yaymaz).

**Kalıcılık + misafir kimliği:** Postgres bağlandı. Realtime `/guest` endpoint'i imzalı bir
JWT misafir token'ı üretir; web bunu localStorage'da saklar (kimlik reload'lar arası **sabit**).
Maç bitince sonuç `matches`/`match_players` tablolarına yazılır ve kalıcı oyuncunun XP'si artar
(birikir). DB yoksa oyun yine çalışır (token'sız geçici misafir, kalıcılık atlanır).

**Liderlik tablosu:** Realtime `/leaderboard` endpoint'i global XP sıralaması + oyun bazlı
galibiyet sıralaması verir. Web'de `/leaderboard` sayfası ve her oyun sayfasında "En Çok
Kazananlar" bölümü bu veriyi canlı çeker.

**Hesap (guest → user):** Realtime `/register` + `/login` (e-posta + şifre, scrypt hash).
Kayıt olunca misafir XP'si hesaba **taşınır** (guest_sessions → users), misafir oturumu
hesaba bağlanır ve XP çift sayılmaz. Web `/account` sayfası + header kimlik göstergesi;
kimlik (misafir ya da kullanıcı) `localStorage`'da `yohu_identity` olarak tutulur.

**Profil + seviye:** Realtime `GET /me?token=` (kimlik doğrulanmış) XP + maç geçmişi +
açık başarımları döner. Web `/profile` sayfası seviye rozeti (XP eşiği = `(L-1)²×100`),
XP ilerleme çubuğu, başarım ızgarası ve maç geçmişini gösterir. Maç-sonu ekranında misafire
"Hesap oluştur, XP'ni kaydet" CTA'sı çıkar — retention döngüsü kapanır.

**Başarımlar:** Maç bitince server `awardAchievements` ile kilometre taşlarını değerlendirir
(`user_achievements` tablosu, idempotent). Yeni açılanlar oyuncuya `unlocked` WS mesajıyla
**anında** gönderilir (maç-sonu toast) ve profilde kalıcı görünür. Katalog `@yohu/protocol`'da
(hem web hem realtime paylaşır): İlk Adım, İlk Zafer, Gazi (10G), Şampiyon (50G), Kaşif
(4 farklı oyun), Çok Yönlü (3 oyunda galibiyet).

**Ekonomi (coin + kozmetik):** Maç coin kazandırır (galibiyet +25, beraberlik +15, mağlubiyet
+8). `/shop` sayfasından avatar alınır (`/shop/buy`) ve kuşanılır (`/shop/equip`); kuşanılan
avatar **oyun koltuklarında, profilde ve dükkânda** görünür. `user_inventory` tablosu + `coins`
/`avatar` kolonları. Kozmetik katalog `@yohu/protocol`'da (`SHOP_ITEMS`). Hesaba dönüşümde
XP, coin, envanter ve başarımların **hepsi** taşınır (re-key) — hiçbiri kaybolmaz.

## Gereksinimler

- Node ≥ 22, pnpm ≥ 10
- (Opsiyonel, ileri faz) Docker — Postgres + Redis için

## Kurulum

```bash
pnpm install

# Kalıcılık için (opsiyonel ama önerilen): Postgres'i başlat + şemayı kur
pnpm infra:up        # docker compose — postgres + redis
pnpm db:migrate      # tabloları oluştur (idempotent)
```

> Ağınız npm registry'sine TLS araya girmesi yapıyorsa (kurumsal/proxy):
> `pnpm config set strict-ssl false` (yalnızca geliştirme).
> Realtime, `apps/realtime/.env` içindeki `DATABASE_URL`/`JWT_SECRET`'i okur (Node 22 `loadEnvFile`).

## Çalıştırma

İki servisi **ayrı terminallerde** çalıştır (mimari gereği web ve realtime ayrıdır):

```bash
# 1) realtime server (WS gateway + oda + oyun döngüsü)
pnpm dev:realtime
#  ▸ ws://localhost:8787/ws     → WebSocket endpoint
#  ▸ http://localhost:8787/health
#  ▸ http://localhost:8787/     → ham test client (web olmadan da denenir)

# 2) web (Next.js: ana sayfa, SEO oyun sayfaları, oyun runtime)
pnpm dev:web
#  ▸ http://localhost:3000
```

Tarayıcıda `http://localhost:3000` aç:
1. Ana sayfada **Four Drop** kartına gir → SEO oyun sayfası (`/games/four-drop`).
2. **Oda Oluştur** → `/play/...` açılır, davet linki üretilir. Linki kopyalayıp ikinci sekmede aç.
3. İkisi **Hazırım** → host **Başlat**. Oynayın. (Tek başına: **Botlarla Oyna**.)

> `NEXT_PUBLIC_RT_URL` ile realtime adresi ayarlanır (varsayılan `ws://localhost:8787/ws`).

## Test & doğrulama

```bash
pnpm -r typecheck                 # tüm paketler
pnpm --filter @yohu/games-logic test   # Four Drop birim testleri (saf kurallar)

# uçtan uca (server ayrı çalışırken):
pnpm --filter @yohu/realtime e2e        # Four Drop: iki oyuncu, oda→kod→oyna→kazan
pnpm --filter @yohu/realtime e2e:bot    # Four Drop: insan + bot
pnpm --filter @yohu/realtime e2e:chess  # Chess: Fool's mate, mat algılama
pnpm --filter @yohu/realtime e2e:draw   # Draw & Guess: gizli kelime, stroke relay, skor
pnpm --filter @yohu/realtime e2e:ttt    # Tic Tac Toe: X kazanır, winLine
pnpm --filter @yohu/realtime e2e:achievements  # başarım: toast + kalıcılık
pnpm --filter @yohu/realtime e2e:shop          # ekonomi: kazan→al→kuşan→koltukta görün

# kalıcılık (Postgres + realtime çalışırken):
pnpm --filter @yohu/realtime e2e:persist     # /guest token → maç → matches/match_players + XP
pnpm --filter @yohu/realtime e2e:accumulate  # aynı kimlik 2 maç → XP birikir (100→200)
```

## İnfra (ileri faz)

```bash
pnpm infra:up     # postgres + redis (docker-compose)
pnpm infra:down
```

## Yapı

```
apps/
  web/             Next.js 15 — ana sayfa, SEO oyun sayfaları (SSG), oyun runtime
  realtime/        WS gateway + RoomManager + oyun döngüsü + ham test client
packages/
  protocol/        Client↔Server WS mesaj sözleşmesi (tek kaynak)
  auth/            Misafir/kullanıcı JWT (jose) — imzala + doğrula
  db/              Drizzle şema + sorgular + idempotent migrate (Postgres)
  game-core/       GameModule arayüzü + SeededRng + kayıt defteri
  games-logic/     Saf oyun kuralları + botlar (render'sız, test edilebilir)
                     ├ connect4     (YoHU Four Drop)
                     ├ chess        (YoHU Chess — chess.js + minimax bot)
                     ├ draw-guess   (YoHU Draw & Guess — turlar, gizli kelime, çizim)
                     └ tic-tac-toe  (YoHU Tic Tac Toe — 3x3, yenilmez minimax bot)
```

Web tarafında ortak `useRoom` hook'u + `RoomChrome` (lobby/koltuk/davet/maç-sonu) tüm
oyunlarca paylaşılır; her oyun yalnızca kendi tahtasını (`FourDropClient`, `ChessClient`) verir.

### Yeni oyun nasıl eklenir?

1. `packages/games-logic/src/<oyun>/` altında **saf kuralları** yaz (+ birim testleri).
2. Bir `GameModule` adaptörü yaz (`init/reduce/outcome/view/botMove/onTimeout`).
3. `apps/realtime/src/games.ts` içinde `registerGame(...)` ile kaydet.
4. (Web fazında) React render component'i + SEO sayfası.

Çekirdeğe (oda/WS/lobby) **dokunmazsın**. Hedef: yeni turn-based oyun 3-5 günde.
