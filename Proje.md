# YoHU — Multiplayer HTML5 Games Platform

> **Çekirdek tez:** Bu proje "20 oyunlu site" değil, **standartlaştırılmış bir multiplayer oyun altyapısıdır.**
> Oda, davet linki, bot, leaderboard, XP, SEO sayfası ve realtime senkron *bir kez* doğru kurulur;
> sonra her yeni oyun bu çekirdeğe takılan bir modüldür. Başarı metriği "kaç oyun var" değil,
> **"yeni bir oyun eklemek kaç gün sürüyor"** sorusudur. Hedef: çekirdek olgunlaştığında yeni bir
> turn-based oyun 3-5 günde canlıya çıkmalı.

---

## İçindekiler

1. [Vizyon ve Konumlandırma](#1-vizyon-ve-konumlandırma)
2. [Mimari Kararlar](#2-mimari-kararlar)
3. [Repo ve Klasör Yapısı](#3-repo-ve-klasör-yapısı)
4. [Çekirdek Sistem Specs](#4-çekirdek-sistem-specs)
   - 4.1 [Realtime Gateway & Protokol](#41-realtime-gateway--protokol)
   - 4.2 [Room (Oda) Sistemi](#42-room-oda-sistemi)
   - 4.3 [GameModule Soyutlaması](#43-gamemodule-soyutlaması)
   - 4.4 [Guest Session & Auth](#44-guest-session--auth)
   - 4.5 [Bot Framework](#45-bot-framework)
   - 4.6 [Leaderboard](#46-leaderboard)
   - 4.7 [XP / Coin Ekonomisi](#47-xp--coin-ekonomisi)
   - 4.8 [SEO Sayfa Şablonu](#48-seo-sayfa-şablonu)
   - 4.9 [Admin Panel](#49-admin-panel)
5. [Veri Modeli](#5-veri-modeli)
6. [Yol Haritası ve Sprintler](#6-yol-haritası-ve-sprintler)
7. [Oyun Specsleri](#7-oyun-specsleri) (20 oyun)
8. [Test, Metrik, Riskler](#8-test-metrik-riskler)

---

## 1. Vizyon ve Konumlandırma

**Marka vaadi:** "Arkadaşlarınla hemen oyna. İndirme yok. Hesap şart değil. Link gönder, oda aç, başla."

**Ayrışma:** CrazyGames/Poki = binlerce tek-kişilik oyun. PlayingCards.io = kuralsız masa simülasyonu.
YoHU = **multiplayer-first, kuralları otomatik yöneten, bot destekli, ilerlemeli (XP/leaderboard) casual oyunlar.**

**Tasarım ilkesi (her kararı buna göre ver):**
- Hiçbir özellik "oda aç → link → oyna" döngüsünü yavaşlatmamalı.
- İlk oyuna ulaşmak **0 tıklamayla hesap** (guest) ile mümkün olmalı.
- Her oyun mobilde tek elle oynanabilir olmalı; aksi halde o oyun ertelenir.

---

## 2. Mimari Kararlar

### 2.1 İki Ayrı Deployment (en kritik karar)

Web ve realtime **baştan ayrı** servisler. "Sonra ayırırız" deme — geç ayırmak acı verir.

```
┌─────────────────────────┐         ┌──────────────────────────┐
│   WEB (Next.js 15)       │         │   REALTIME (Node + ws)   │
│   SSG/SSR, SEO, blog,    │  HTTP   │   Oda yönetimi, oyun     │
│   oyun detay, lobby UI,  │ ──────▶ │   state, bot, senkron    │
│   profil, admin          │         │   (uzun-yaşamlı süreç)   │
│   → Vercel / CDN         │   WS    │   → VPS / container      │
└─────────────────────────┘ ◀────── └──────────────────────────┘
            │                                    │
            └──────────┬─────────────────────────┘
                       ▼
        ┌──────────────┐   ┌──────────────┐
        │  PostgreSQL  │   │    Redis     │
        │ kalıcı veri  │   │ oda TTL,     │
        │ users,maçlar │   │ reconnect,   │
        │ leaderboard  │   │ pub/sub,     │
        └──────────────┘   │ presence     │
                           └──────────────┘
```

**Neden:** Next.js SSR oyun *sayfaları* için ideal ama WebSocket için yanlış model (serverless = kısa ömür, WS = uzun ömür). Oyun canvas'ı zaten %100 client-side; Next'in SSR'ı oyun runtime'ına hiçbir şey katmaz. Realtime ayrı, uzun-yaşamlı süreç olmalı.

### 2.2 Teknoloji Stack (kesinleşmiş)

| Katman | Seçim | Not |
|---|---|---|
| Web | **Next.js 15 (App Router) + React 19 + TypeScript** | Oyun sayfaları SSG, dinamik kısımlar SSR/ISR |
| Stil | **Tailwind CSS 4** | Design token'lar CSS değişkeni olarak |
| Client state | **Zustand** | Lobby/oda UI state'i (Jotai alternatif, gerek yok) |
| Server cache | **TanStack Query** | Leaderboard, oyun listesi, profil |
| Realtime server | **Node 22 + Fastify + `ws`** | Aşağıda Colyseus değerlendirmesi |
| Realtime framework | **Colyseus** (ciddi aday) | Oda+state+reconnect'i hazır verir; elle yazma maliyetini siler |
| DB | **PostgreSQL 16 + Drizzle ORM** | Drizzle: tip-güvenli, hafif, migration net |
| Cache/Pub-Sub | **Redis 7** | Oda TTL, reconnect state, presence, "şimdi oynayanlar" |
| Auth | **JWT** (guest + kayıtlı) | httpOnly cookie + kısa erişim token'ı |
| Paketleme | **pnpm workspaces (monorepo)** | Web + realtime + ortak paketler |
| Konteyner | **Docker + docker-compose** | Lokal: postgres+redis+realtime; web ayrı |
| CI | GitHub Actions | lint + typecheck + test + build |

### 2.3 Oyunlar Tek Teknolojiye Zorlanmaz

| Oyun türü | Render/Engine | Örnek oyunlar |
|---|---|---|
| Board / kart / kelime (turn-based) | **React + Canvas2D/SVG** | Chess, Checkers, Four Drop, Ludo, Go, Color Cards, Spades, Sudoku, Naval Grid, Yacht Dice, Tic Tac Toe |
| Çizim | **Canvas2D + stroke event'leri** | Draw & Guess, Jigsaw |
| 2D aksiyon / fizik | **Phaser 3** | Brick Race, Dino Bomb Arena |
| Ağır 3D fizik | **WebGL — Three.js/Babylon + WASM physics** | Billiards 8, 9 Ball *(MVP DIŞI)* |

> **Bilardo neden MVP dışı:** Rakip (Foony) 8/9 Ball'da WebAssembly physics + WebGL renderer kullanıyor.
> Determinist fizik + collision doğruluğu + mobil cue kontrolü + multiplayer senkron = en zor kombinasyon.
> Çekirdek olgunlaşmadan dokunma.

### 2.4 Server-Authoritative İlkesi

Kritik her karar server'da: **RNG (zar/kart), legal move doğrulama, skor, matchmaking, süre.**
Client sadece **girdi gönderir** ve **state render eder.** Client'tan gelen hiçbir şeye güvenilmez.
- Zar/kart: server üretir, client sadece animasyonu oynatır.
- Move: client "şu hamleyi yapmak istiyorum" der; server legal mi diye kontrol eder, kabul/red döner.
- Skor: server hesaplar; client'tan gelen skor asla yazılmaz.

---

## 3. Repo ve Klasör Yapısı

pnpm monorepo:

```
yohu/
├─ apps/
│  ├─ web/                      # Next.js 15 — SEO, lobby, profil, admin
│  │  ├─ app/
│  │  │  ├─ (marketing)/        # ana sayfa, kategoriler, blog
│  │  │  ├─ games/[slug]/       # oyun detay sayfası (SSG/ISR)
│  │  │  ├─ play/[roomCode]/    # oyun runtime (client component)
│  │  │  ├─ blog/[slug]/
│  │  │  ├─ profile/
│  │  │  └─ admin/
│  │  └─ ...
│  └─ realtime/                 # Node + ws — oda + oyun state + bot
│     ├─ src/
│     │  ├─ gateway/            # WS bağlantı, auth, mesaj router
│     │  ├─ rooms/              # RoomManager, Room sınıfı
│     │  ├─ games/              # her oyunun GameModule implementasyonu
│     │  ├─ bots/               # bot worker'ları
│     │  └─ persistence/        # maç sonu → Postgres yazımı
│     └─ ...
├─ packages/
│  ├─ protocol/                 # WS mesaj tipleri (client+server paylaşır) — TEK KAYNAK
│  ├─ game-core/                # GameModule interface, turn engine, RNG, timer
│  ├─ games-logic/              # saf oyun kuralları (chess, connect4...) — render'sız, test edilebilir
│  ├─ ui/                       # Tailwind tabanlı ortak component'ler (GameCard, Lobby, ChatBox)
│  ├─ db/                       # Drizzle şema + migration + query'ler
│  └─ config/                   # eslint, tsconfig, tailwind preset
└─ docker-compose.yml
```

**Altın kural:** `games-logic` **saf** olur — DOM yok, WS yok, render yok. Sadece `(state, action) => newState`.
Böylece hem server (authoritative) hem client (optimistic/preview) **aynı kodu** çalıştırır ve birim testi kolaydır.

---

## 4. Çekirdek Sistem Specs

### 4.1 Realtime Gateway & Protokol

**Bağlantı akışı:**
1. Client `wss://rt.yohu.gg?token=<jwt>` ile bağlanır (guest veya kayıtlı JWT).
2. Gateway token'ı doğrular, `connectionId` + `userId/guestId` atar.
3. Client `JOIN_ROOM { roomCode }` gönderir → RoomManager odaya ekler.
4. Server `ROOM_STATE` snapshot'ı yollar; sonra sadece **delta**'lar akar.

**Mesaj zarfı (tek format, `packages/protocol`):**
```ts
type ClientMessage =
  | { t: 'join_room'; roomCode: string; nickname?: string }
  | { t: 'leave_room' }
  | { t: 'game_action'; action: unknown }   // oyun-spesifik, GameModule doğrular
  | { t: 'chat'; text: string }
  | { t: 'ready'; value: boolean }
  | { t: 'rematch' }
  | { t: 'ping'; ts: number };

type ServerMessage =
  | { t: 'room_state'; snapshot: RoomSnapshot }     // tam state (join/reconnect)
  | { t: 'patch'; ops: JsonPatch[] }                // delta (her tick/aksiyon)
  | { t: 'game_event'; event: unknown }             // animasyon tetikleyici (zar attı, taş yakaladı)
  | { t: 'error'; code: string; message: string }
  | { t: 'chat'; from: string; text: string }
  | { t: 'pong'; ts: number };
```

**Senkron stratejisi:** Snapshot (katılım/reconnect'te tam state) + JSON-Patch delta (her değişimde minimal fark). Çizim gibi yüksek-frekanslı oyunlar (Draw&Guess) kendi event tipini `game_event` üzerinden gönderir, patch'e girmez.

**Reconnect:** Kopan client'ın oda state'i Redis'te `room:{code}` altında TTL=2 dk tutulur. Aynı `userId` 2 dk içinde dönerse koltuğuna oturur, `room_state` snapshot'ı alır. 2 dk sonra koltuk botla doldurulur ya da maç forfeit.

**Tick:** Turn-based oyunlar event-driven (tick yok, sadece aksiyon → patch). Realtime oyunlar (Brick/Bomb) 20 Hz server tick.

---

### 4.2 Room (Oda) Sistemi

**Oda kimliği:** 6 karakter, okunabilir alfabe (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789` — karışan 0/O, 1/I/L yok). URL: `yohu.gg/play/CHESS-K7P2QM` ya da kısa `yohu.gg/r/K7P2QM`.

**Oda tipleri:**
| Tip | Açıklama |
|---|---|
| `private` | Sadece link/kod ile girilir. Lobbyde listelenmez. |
| `public` | Lobbyde "aktif odalar" altında görünür, herkes katılır. |
| `matchmaking` | Geçici; eşleşince `private`'a döner. |
| `bot` | Otomatik açılır, boş koltuklar bot. |

**Oda yaşam döngüsü:**
```
created → waiting (oyuncu bekleniyor) → ready (herkes hazır)
   → playing → finished → [rematch → ready] | [empty → disposed]
```

**Host yetkileri:** mod/varyant seçimi, süre, bot ekle/çıkar, oyunu başlat, oyuncu at. Host ayrılırsa yetki sıradaki oyuncuya geçer.

**RoomManager sorumlulukları (realtime server, memory + Redis):**
- Oda oluştur/bul/yok et, koltuk yönetimi
- Oyuncu join/leave/reconnect
- GameModule örneğini oda ile eşleştir
- Maç bitince sonucu `persistence`'a devret (Postgres'e yaz)
- Boş + süresi geçmiş odaları temizle (Redis TTL + periyodik sweep)

**Kapasite:** Bir realtime süreci ~birkaç bin eşzamanlı oda tutabilir (state küçük). Yatay ölçek: oda→sunucu eşlemesi Redis'te; aynı odanın tüm oyuncuları aynı sürece yönlendirilir (sticky by roomCode).

---

### 4.3 GameModule Soyutlaması

**Her oyun bu interface'i implemente eder. Çekirdek bunu bilir, oyunun içini bilmez.**

```ts
interface GameModule<TState, TAction, TConfig> {
  id: string;                       // 'four-drop'
  minPlayers: number;
  maxPlayers: number;
  supportsBots: boolean;
  supportsLocal: boolean;           // aynı cihazda

  // Yeni maç için başlangıç state'i
  init(config: TConfig, players: PlayerSeat[], rng: SeededRng): TState;

  // Aksiyonu doğrula + uygula. SAF fonksiyon. Authoritative.
  reduce(state: TState, action: TAction, by: PlayerId): 
    { ok: true; state: TState; events: GameEvent[] } | { ok: false; reason: string };

  // Maç bitti mi? Kim kazandı?
  outcome(state: TState): null | { winners: PlayerId[]; scores: Record<PlayerId, number> };

  // Belirli oyuncuya gönderilecek görünür state (gizli bilgi maskeleme: el, gemi konumu)
  view(state: TState, forPlayer: PlayerId): unknown;

  // Bot bu durumda ne oynar?
  botMove?(state: TState, seat: PlayerSeat, difficulty: BotLevel): TAction;

  // Süre dolunca otomatik aksiyon (timeout = pas / random / forfeit)
  onTimeout?(state: TState, seat: PlayerSeat): TAction | 'forfeit';
}
```

**`view()` neden kritik:** Kart/gemi/el gibi **gizli bilgi** içeren oyunlarda her oyuncuya farklı görünüm gider. Tam state asla client'a düz gönderilmez (hile önleme). Server her oyuncuya `view(state, player)` yollar.

**Yeni oyun eklemek =** `games-logic` içinde saf kuralları yaz + `GameModule` adapt et + React render component'i yaz + SEO sayfası doldur. Çekirdeğin (oda, WS, lobby, leaderboard, XP) hiçbir satırına dokunmazsın.

---

### 4.4 Guest Session & Auth

**İlke:** İlk oyuna ulaşmak için kayıt ŞART DEĞİL.

- **Guest:** İlk girişte server `guestId` (UUID) + nickname üretir, httpOnly cookie + localStorage'a yazar. JWT içine `{ guestId, type: 'guest' }` gömülür. İlerleme (XP/coin) guestId'ye bağlı tutulur.
- **Kayıt:** Email+şifre veya OAuth (Google/Discord). Kayıt sırasında **guest ilerlemesi taşınır** (`guest_sessions.user_id` doldurulur, maçlar devredilir).
- **Dönüşüm tetikleyici:** Maç sonu ekranında "Kazandığın 120 XP'yi kaydet → Hesap oluştur" CTA'sı. Guest 7 günde silinmez; cookie kaybolursa ilerleme kaybolur (kayıt teşviki).

**Token:** Kısa ömürlü access JWT (15 dk) + refresh cookie (30 gün). Realtime gateway her WS bağlantısında access token doğrular.

---

### 4.5 Bot Framework

**Mimari:** Bot, odadaki bir "sanal oyuncudur". Sırası gelince RoomManager `module.botMove(state, seat, level)` çağırır, dönen aksiyonu normal `game_action` gibi işler. Botun ayrı bağlantısı yoktur; odanın içinde çalışır.

**Zorluk seviyeleri (genel):** `easy | medium | hard | expert`. XP çarpanı: easy ×0.5, medium ×1.0, hard ×1.5, expert ×2.0.

**Düşünme süresi:** Bot insan gibi davranmalı — anında oynamaz. `level`'a göre 400ms–2sn arası rastgele gecikme (UX için, "hile" hissi vermesin).

**Oyun bazlı bot stratejisi (özet — detay her oyun spec'inde):**
| Oyun | Bot yaklaşımı |
|---|---|
| Four Drop | Minimax + alpha-beta, derinlik level'a göre (2/4/6/8) |
| Chess | easy/medium: minimax+heuristik; hard/expert: **Stockfish WASM** (skill level ayarlı) |
| Tic Tac Toe | Minimax (3x3 tam çözülür); büyük board'da heuristik |
| Checkers/Ludo/Go | Minimax/MCTS; Go'da MVP'de çok basit bot veya sadece arkadaşla |
| Kart oyunları | Olasılık + kural tabanlı heuristik |
| **Draw & Guess** | **Bot YOK** — çizim+tahmin insan gerektirir (oyun spec'inde belirtildi) |

> **Önemli beklenti yönetimi:** "Botlarla oyna" her oyunda VAR değildir. Draw&Guess, Type Race (kısmen), Jigsaw co-op gibi oyunlar insan-merkezlidir. Oyun sayfası sadece destekleyen oyunlarda "Botlarla Oyna" butonunu gösterir (`GameModule.supportsBots`).

---

### 4.6 Leaderboard

**PRD 4 ayrı tablo istiyordu (daily/weekly/monthly/all_time). Sadeleştirildi:**
Tek `match_results` tablosu + Redis Sorted Set'ler + periyodik aggregation. 4 ayrı tablo bakımı gereksiz.

- **Yazım:** Maç bitince server her oyuncu için `(gameId, userId, score, result, ts)` yazar.
- **Canlı sıralama:** Redis ZSET — `lb:{gameId}:{period}` (period = daily/weekly/monthly/alltime). Skor güncellenince ZADD.
- **Period reset:** Cron worker gün/hafta/ay başında ilgili ZSET'i snapshot'layıp arşivler, sıfırlar.
- **Anti-abuse:** Bot maçları leaderboard'a sayılmaz (sadece XP verir, sıralamaya girmez). Sadece insan-vs-insan ranked maçlar sayılır.

**Metrik türleri oyuna göre:** Chess/Checkers = ELO benzeri rating; Word Pop/Type Race = en yüksek skor/WPM; Sudoku = en hızlı süre. `GameModule` hangi metriği raporladığını bildirir.

---

### 4.7 XP / Coin Ekonomisi

**XP (seviye):** Her maç XP verir → seviye → profil rozeti. XP harcanmaz, sadece birikir.
```
xp = base(oyun) × sonuç_çarpanı(kazanç=1.0, beraberlik=0.6, kayıp=0.3) × bot_çarpanı × süre_bonusu
seviye eşiği: level n → n²×100 XP
```

**Coin (para birimi):** Maç/günlük görev/başarımdan kazanılır, **kozmetiklere** harcanır. Pay-to-win YOK — coin sadece görsel (avatar, kart skini, masa teması, piyon skini).

**Günlük görevler (Faz 2):** "3 maç oyna", "1 maç kazan", "bir arkadaşı davet et" → coin.

**Başarımlar (Faz 2):** Oyun-spesifik (ilk şah-mat, 4'lük seri, 100 WPM) + platform geneli (10 oyun oyna, 5 arkadaş davet et).

> **Faz uyarısı:** XP/coin/achievement/cosmetic **retention** özellikleridir. Trafik gelmeden yapma — Faz 2. MVP'de sadece XP'nin iskeletini (maç sonu kazanç gösterimi) koy, ekonomiyi sonra aç.

---

### 4.8 SEO Sayfa Şablonu

**En yüksek ROI'li çekirdek sistem.** Her oyun sayfası tek bir Next.js şablonundan üretilir; içerik DB/CMS'ten gelir.

**URL yapısı:**
```
/                              ana sayfa
/games                         tüm oyunlar grid
/games/[slug]                  oyun detay (örn /games/four-drop)
/categories/[slug]             kategori (board-games, card-games...)
/blog/[slug]                   rehber içerikleri
/play/[roomCode]               oyun runtime (noindex)
/[lang]/games/[slug]           dil varyantı (/tr/games/dort-tas)
```

**Her oyun sayfası zorunlu içerik (DB'de saklanır, sayfa SSG/ISR):**
- `H1`: "Play Four Drop Online Free with Friends"
- Meta description (150–160 karakter)
- 800–1500 kelime özgün açıklama
- Bölümler: Nasıl Oynanır · Kurallar · Strateji · FAQ · Benzer Oyunlar
- Oyun aksiyon paneli: Hemen Oyna / Botlarla Oyna / Oda Oluştur / Kodla Katıl / (uygunsa) Aynı Cihazda
- Aktif oda listesi (client-side, CSR — SEO'ya girmez)
- Rating, embed kodu

**Structured data (JSON-LD):** `VideoGame` + `BreadcrumbList` + `FAQPage`. OG image + Twitter card + canonical + `hreflang` TR/EN.

**Performans (Core Web Vitals):** Oyun runtime bundle'ı `/play` rotasında lazy-load; oyun *sayfası* (SEO) hafif kalır, oyun motoru oraya yüklenmez.

**İçerik üretim stratejisi (oyun başına):** Ana sayfa + "nasıl oynanır" + "kurallar" + "strateji" + "arkadaşla nasıl oynanır" + "mobilde nasıl oynanır" + varyant sayfaları. Şablon hazır olunca her oyun için içerik doldurmak operasyonel iştir.

---

### 4.9 Admin Panel

Next.js `/admin` (role-gated). MVP'de minimal, sonra büyür.

**MVP (Faz 1):** Oyun aktif/pasif · SEO başlık-meta-içerik editörü · aktif oda izleme (read-only) · kullanıcı listesi.
**Faz 2:** Blog/FAQ yönetimi · leaderboard moderasyonu · şikayet kuyruğu · chat moderasyonu · ban.
**Faz 3:** Kozmetik/başarım yönetimi · bot ayarları · dil çeviri paneli · reklam slotları · site ayarları.

---

## 5. Veri Modeli

### 5.1 MVP Şeması (7 tablo — sadece bunlarla başla)

PRD'deki 24 tablonun çoğu Faz 2-3 işi. MVP minimal:

```sql
users(id, email, password_hash, username, created_at, ...)
guest_sessions(id, guest_uuid, nickname, user_id?, created_at)   -- user_id: kayıt olunca dolar
games(id, slug, title, category, status, min_players, max_players, supports_bots)
rooms(id, code, game_id, host_id, type, status, config_json, created_at)
room_players(room_id, player_id, seat, is_bot, nickname, joined_at)
matches(id, room_id, game_id, started_at, ended_at, result_json)
match_players(match_id, player_id, seat, result, score, xp_earned, is_bot)
```

### 5.2 Faz 2+ Tabloları (zamanı gelince ekle)

```
currencies / user_inventory / cosmetics / shop_items   (ekonomi)
achievements / user_achievements                        (başarım)
game_ratings                                            (oylama)
blog_posts / seo_pages                                  (içerik — ya CMS)
match_results (+ Redis ZSET)                            (leaderboard, 4 tablo DEĞİL)
reports / chat_moderation                               (moderasyon)
embeds / workshop_items                                 (genişleme)
```

**Karar:** `leaderboards_daily/weekly/monthly/all_time` ayrı tabloları YAPMA. Tek `match_results` + Redis ZSET + aggregation yeterli ve bakımı kolay.

---

## 6. Yol Haritası ve Sprintler

> İlke: **Önce dikey dilim.** Bir oyunu uçtan uca canlıya al, sonra çoğalt. Paralel 3 oyun = kaos.

### Sprint 0 — Çekirdek İskelet (1-2 hafta)
- Monorepo + Docker compose (postgres+redis+realtime)
- `packages/protocol`, `game-core`, `db` iskeletleri
- WS gateway: bağlan, auth (guest JWT), JOIN_ROOM, ping/pong
- RoomManager: oda oluştur/katıl/ayrıl, koltuk, basit yaşam döngüsü
- Next.js: ana sayfa + oyun grid + tek oyun detay şablonu (boş içerikli)
- **Çıktı:** Boş bir odaya 2 sekme bağlanıp birbirini görebiliyor.

### Sprint 1 — İlk Oyun: YoHU Four Drop (1-2 hafta)
- `games-logic/connect4` (saf kurallar + win detection) + birim testleri
- `GameModule` adaptasyonu (init/reduce/outcome/view/botMove/onTimeout)
- React render (7×6 board, gravity drop, win-line animasyon)
- Lobby: oda kur → kod/link → arkadaş katıl → host başlat
- Minimax bot (4 seviye)
- Turn timer, rematch, emoji reactions
- Maç sonu → Postgres + XP gösterimi
- Four Drop SEO sayfası (gerçek içerik)
- **Çıktı:** Multiplayer altyapı KANITLANDI. "Oda aç → link → oyna" döngüsü canlı.

### Sprint 2 — YoHU Chess (2-3 hafta)
- `chess.js` entegrasyonu (legal move, check/mate, draw)
- Turn-based engine'i Four Drop'tan miras alır
- Stockfish WASM bot (skill seviyeli) + basit minimax (düşük seviye)
- Move history, PGN export, oyun saati (blitz/rapid), resign/rematch
- ELO benzeri rating + leaderboard
- Chess SEO sayfaları (yüksek keyword potansiyeli)

### Sprint 3 — YoHU Draw & Guess (2-3 hafta)
- Canvas çizim + stroke event'leri (pixel DEĞİL, path) — `game_event` kanalı
- Round robin, kelime paketleri (TR/EN), tahmin chat'i, otomatik doğru-cevap
- Skor, süre, küfür filtresi, custom kelime listesi
- **Bot yok** — viral/paylaşım odaklı
- **Çıktı:** Realtime çizim senkronu + viral döngü test edildi.

### Faz 2 — Retention (Sprint 4-6)
XP/coin tam ekonomi · achievements · cosmetics · daily challenges · profil · rating · blog · admin v2.

### Faz 3 — İçerik Genişleme
Tic Tac Toe → Word Pop → Ludo → Checkers → Type Race → Jigsaw (her biri çekirdeğe modül, hızlı).

### Faz 4 — Zor Oyunlar
Brick Race · Dino Bomb Arena (Phaser) · Sudoku · Mahjong · sonra Billiards 8 → 9 Ball (WebGL+WASM).

### Faz 5 — Ölçekleme
Redis pub/sub ayrımı · game worker ayrımı · gateway ayrımı · CDN · çoklu bölge · turnuva · embed partner.

---

## 7. Oyun Specsleri

Her oyun için: **Faz · Engine · State · Aksiyonlar · Kazanma · Bot · Gizli bilgi · Mobil · SEO.**
Detay seviyesi faza orantılı — MVP oyunları (1-3) tam, ileri oyunlar çerçeve.

---

### 7.1 YoHU Four Drop  `MVP — Sprint 1`

- **Tür/Engine:** Connect-4 türevi · React + Canvas2D · turn-based.
- **Amaç:** En küçük state. Multiplayer altyapının ilk kanıtı.
- **Modlar:** 1v1 arkadaş · Bot · Public room · Aynı cihazda · (Faz sonrası) turnuva.
- **State:**
  ```ts
  { board: Cell[7][6]            // 0=boş,1=oyuncu1,2=oyuncu2
    turn: PlayerId
    moves: number
    winner: PlayerId | 'draw' | null
    winLine: [r,c][] | null }
  ```
- **Aksiyonlar:** `{ type:'drop', column:0..6 }`. Server: sütun dolu mu / sıra onda mı → uygula, gravity, win-check.
- **Kazanma:** Yatay/dikey/çapraz 4 ardışık. Tüm board dolu → beraberlik.
- **Bot:** Minimax + alpha-beta. Derinlik: easy=2, medium=4, hard=6, expert=8. Heuristik: merkez kontrol + 2'li/3'lü tehdit ağırlıkları.
- **Gizli bilgi:** Yok (board tam görünür).
- **Mobil:** Sütuna dokun → bırak. Tek el.
- **Özellikler:** Win-line animasyon · turn timer · rematch · emoji reactions · undo YOK.
- **SEO:** `four in a row online`, `connect four style game`, `4 in a row with friends`, `dört taş oyunu`.

---

### 7.2 YoHU Chess  `MVP — Sprint 2`

- **Tür/Engine:** Satranç · React + Canvas/SVG · turn-based · `chess.js` (kural motoru).
- **Modlar:** 1v1 arkadaş · Bot · Aynı cihazda · Public matchmaking · Özel oda · Blitz/Rapid/Casual.
- **State:** FEN + move history (SAN). chess.js legal move/check/checkmate/draw'u verir.
- **Aksiyonlar:** `{ type:'move', from, to, promotion? }`. Server chess.js ile legal doğrular.
- **Kazanma:** Şah-mat · resign · süre bitimi. Beraberlik: pat, 50-hamle, üçlü tekrar, yetersiz materyal.
- **Bot:** easy/medium = minimax + materyal/pozisyon heuristik; hard/expert = **Stockfish WASM** (skill level + movetime ayarlı). Worker thread'de.
- **Gizli bilgi:** Yok.
- **Mobil:** Taşa dokun → legal kareler highlight → hedefe dokun. Sürükle alternatif.
- **Özellikler:** Legal/capture highlight · check/mate algılama · draw detection · resign · rematch · move history · PGN export · oyun saati · dokunmatik.
- **Rating/LB:** ELO benzeri (sadece insan-vs-insan ranked).
- **SEO:** `play chess online`, `online chess with friends`, `free chess game`, `browser chess`, `satranç oyna`, `online satranç`. Blog: openings, rules for beginners, how to play with friends.

---

### 7.3 YoHU Draw & Guess  `MVP — Sprint 3`

- **Tür/Engine:** Pictionary türevi · Canvas2D + stroke event'leri · realtime.
- **Modlar:** Private/Public room · Host draw · Round robin · Custom word list · TR/EN paketleri.
- **State:**
  ```ts
  { round, drawerId, word(gizli), scores, guessedPlayers[], timeLeft, strokes[] }
  ```
- **Aksiyonlar (çizen):** `{stroke_start}`, `{stroke_point}` (throttle), `{stroke_end}`, `{clear}`, `{undo}`.
  **(tahmin eden):** `{guess, text}`.
- **Senkron:** **Pixel gönderme — stroke PATH gönder.** `game_event` kanalı, patch'e girmez. Çizim event'leri ~30-60ms throttle.
- **Tahmin:** Server kelimeyle karşılaştırır (normalize: küçük harf, TR karakter, boşluk). Yaklaşık eşleşme "çok yakın!" ipucu.
- **Skor:** Doğru tahmin = kalan süreye bağlı puan; çizen = tahmin eden sayısına bağlı puan.
- **Bot:** **YOK.** İnsan-merkezli, viral oyun. `supportsBots = false`.
- **Gizli bilgi:** Kelime sadece çizene görünür (`view()` maskeler).
- **Mobil:** Parmakla çiz; fırça boyutu/renk/silgi/geri-al toolbar.
- **Özellikler:** Fırça boyutu · renk · silgi · geri al · chat tahmin · oto doğru-cevap · süre · küfür filtresi · custom kelime.
- **SEO:** `draw and guess online`, `pictionary style game`, `çiz tahmin et oyunu`, `arkadaşlarla çizim oyunu`.

---

### 7.4 YoHU Tic Tac Toe  `Faz 3`

- **Engine:** React + Canvas/SVG · turn-based. Yeni geliştirici onboarding oyunu.
- **Modlar:** Classic 3×3 · 5×5 · 7×7 · Ultimate · Bot · Arkadaş · Aynı cihazda.
- **State:** `{ board, turn, winner, winLine }` (boyut config'ten).
- **Bot:** 3×3 minimax (tam çözüm, yenilmez expert); büyük board'da k-in-a-row heuristik. Ultimate: meta-board minimax.
- **Özellikler:** Move preview · win animasyon · draw detection · rematch · share room.
- **SEO:** `tic tac toe online`, `xox oyunu`, `ultimate tic tac toe`.

---

### 7.5 YoHU Word Pop  `Faz 3`

- **Engine:** React + DOM · 90 sn race · server-seeded harf havuzu.
- **Modlar:** 90 sn race · Solo practice · Multiplayer room · Günlük challenge · TR/EN paket.
- **State:** `{ letters[], foundWords{playerId:[]}, scores, timeLeft }`.
- **Aksiyon:** `{submit, word}` → server **sözlükte mi + harflerden üretilebilir mi** doğrular.
- **Kritik:** Kaliteli sözlük verisi (TR: TDK uyumlu ama oyunlaştırılmış) + anti-cheat (typing speed/insan-dışı pattern).
- **Bot:** Olası — sözlükten zorluğa göre kelime seçer (sınırlı).
- **Skor:** Kelime uzunluğu² + bonus word. Live scoreboard + word feed.
- **SEO:** `word scramble online`, `anagram game`, `kelime bulma oyunu`, `harflerden kelime üretme`.

---

### 7.6 YoHU Type Race  `Faz 3`

- **Engine:** React + DOM · realtime caret tracking.
- **Modlar:** Arkadaşla · Botlarla · Classroom · Code typing · Number · Survival.
- **State:** `{ promptText(server-seeded), progress{playerId:charIndex}, wpm, accuracy }`.
- **Kritik:** **Metin server-seeded.** Sonuç client'a bırakılmaz — server WPM/accuracy doğrular (anti-cheat).
- **Bot:** WPM tier'lı sahte oyuncu (sabit hızda ilerler).
- **Özellikler:** WPM/accuracy hesabı · live caret · prompt kategorileri · leaderboard · mobil klavye opt.
- **SEO:** `typing race`, `typing test multiplayer`, `wpm race`, `klavye hız testi`, `yazma yarışı`.

---

### 7.7 YoHU Ludo  `Faz 3`

- **Engine:** React + Canvas2D · turn-based · 2-4 oyuncu.
- **Modlar:** 2/3/4 oyuncu · Bot · Arkadaş · Aynı cihazda.
- **State:** `{ pawns{player:[pos×4]}, turn, lastRoll, phase }`.
- **Aksiyonlar:** `{roll}` (server RNG), `{move_pawn, pawnIndex}`.
- **Kritik:** **Zar server'da üretilir** (`SeededRng`). Client sadece animasyon. Roll-6-to-start, safe squares, yakalama kuralları.
- **Bot:** Heuristik (yakala > güvenli > ilerle > çıkış) + minimax.
- **Mobil:** Zar tap → oynanabilir piyon highlight → tap.
- **SEO:** `ludo online`, `play ludo with friends`, `kızma birader online`.

---

### 7.8 YoHU Checkers  `Faz 3`

- **Engine:** React + Canvas2D · turn-based. **Varyantlar tek engine içinde rule-set olarak.**
- **Modlar/Varyant:** American · International Draughts · Russian · Brazilian · Bot · Friend room.
- **State:** `{ board, turn, mustCapture?, kings }`.
- **Kritik:** Forced capture, king promotion, multi-jump. Varyantlar `ruleset` config'i ile ayrışır (board boyutu, uçan dama, zorunlu yeme).
- **Bot:** Minimax + alpha-beta, capture-zorunlu dalları derinleştirir.
- **Özellikler:** Legal move hints · rematch · timer · board temaları.
- **SEO:** `checkers online`, `draughts online`, `dama oyna`, `online dama`.

---

### 7.9 YoHU Color Cards  `Faz 3-4`  ⚖️

- **Engine:** React + Canvas/DOM · turn-based · **ortak card-game-engine paketi**.
- **⚖️ Hukuki:** UNO ismi/kart görünümü/marka dili KULLANILMAZ. Mekanik "color/number matching shedding game" olarak özgünleştirilir, görsel dil tamamen özgün.
- **Modlar:** 2-8 oyuncu · Botlar · Private · Custom rules · Fast · Chaos.
- **State:** `{ hands(gizli), discardTop, drawPile count, turn, direction, currentColor }`.
- **Gizli bilgi:** El sadece sahibine görünür (`view()`).
- **Özellikler:** Renk/sayı eşleştirme · skip · reverse · draw · özgün wild · custom deck · kart skinleri.
- **Bot:** Kural+olasılık heuristik (renk dengesi, el azaltma).
- **SEO:** `color card game online`, `uno style game online`, `renk kart oyunu`.

---

### 7.10 YoHU Spades  `Faz 4`

- **Engine:** React + card-engine · turn-based · **trick-taking engine (Hearts/Euchre'ye temel)**.
- **Modlar:** 2v2 partnership · Cutthroat · 2-6 player · Bot fill · Private.
- **State:** `{ hands(gizli), bids, currentTrick, tricksWon, scores, spadesBroken }`.
- **Özellikler:** Bidding · nil bid · bag penalty · trick resolution · score target · bot partner · el sıralama.
- **Bot:** Trick-taking heuristik (bid tahmini, kart sayımı).
- **SEO:** `spades online`, `play spades with friends`, `free spades card game`.

---

### 7.11 YoHU Go  `Faz 4`

- **Engine:** React + Canvas2D · turn-based · 9/13/19.
- **Modlar:** 9×9 hızlı · 13×13 · 19×19 · Bot · Arkadaş.
- **State:** `{ board, turn, captures, koPoint, history }`.
- **Kritik:** Liberty hesabı, capture, **ko kuralı**, pass, scoring (territory + komi).
- **Bot:** **MVP'de çok basit veya YOK** — Go botu zor. Önce sadece arkadaşla mod; MCTS sonra.
- **SEO:** `play go online`, `baduk online`, `weiqi online`.

---

### 7.12 YoHU Sudoku Live  `Faz 4`

- **Engine:** React + DOM · solo/co-op/race.
- **Modlar:** Solo · Co-op · Race · Tournament · Daily puzzle.
- **State:** `{ puzzle, solution, playerGrids, cursors, mistakes }`.
- **Kritik:** **Generator tek-çözümlü puzzle üretmeli.** Zorluk seviyeleri ipucu sayısıyla.
- **Co-op:** Paylaşılan board + live cursors (presence). Race: aynı puzzle, ayrı grid, ilk biten kazanır.
- **Özellikler:** Notes mode · mistake limit · timer · live cursors.
- **SEO:** `sudoku online`, `multiplayer sudoku`, `online sudoku oyna`.

---

### 7.13 YoHU Mahjong Match  `Faz 4`

- **Engine:** React + Canvas2D · solo/co-op.
- **Modlar:** Solo · Co-op · Daily board · Timed · Connect mode.
- **Kritik:** **Board generation "reverse solved path"** ile — her dağılım çözülebilir olmalı.
- **Özellikler:** Tile matching · shuffle · hint · undo · layout'lar · tile skinleri.
- **SEO:** `mahjong solitaire online`, `mahjong connect`, `tile matching game`.

---

### 7.14 YoHU Jigsaw Live  `Faz 4`

- **Engine:** React + Canvas2D · solo/co-op.
- **Modlar:** Solo · Co-op · Private · Custom image upload · 25/75/150/500/1000 parça.
- **Kritik:** **Drag sırasında throttle, BIRAKINCA final position event.** Sürekli pozisyon gönderme yok.
- **Özellikler:** Live cursors · piece snapping · grouped pieces · zoom/pan · custom foto · progress save.
- **SEO:** `jigsaw puzzle online`, `multiplayer jigsaw`, `online puzzle with friends`.

---

### 7.15 YoHU Brick Race  `Faz 4`  ⚡

- **Engine:** **Phaser 3** · realtime (20 Hz tick).
- **Modlar:** Solo endless · Friend race · Bot race · 100-player chaos · Daily challenge.
- **Kritik:** **Determinist fizik VEYA server skor doğrulaması.** Level seed sync. Yarışta herkes aynı seed.
- **Özellikler:** Paddle · ball physics · brick types · powerups · live mini boards · combo · score race.
- **SEO:** `breakout online`, `brick breaker multiplayer`, `arkanoid style game`.

---

### 7.16 YoHU Naval Grid  `Faz 4`  ⚖️

- **Engine:** React + Canvas2D · turn-based · 10×10. **Düşük bant — multiplayer için ideal.**
- **⚖️ Hukuki:** Battleship marka/görsel/ad kullanılmaz. "Naval grid strategy game" olarak özgün.
- **Modlar:** 1v1 · Bot · Tournament bracket · Private.
- **State:** `{ grids(gizli yerleşim), shots, ships, turn }`.
- **Gizli bilgi:** Rakip gemi konumu gizli (`view()` maskeler — kendi grid'in + rakibe attığın isabetler).
- **Özellikler:** Ship placement · turn-based shots · hit/miss · sunk detection · timer · bracket.
- **Bot:** Hunt/target algoritması (isabet sonrası komşu tarama) + olasılık haritası.
- **SEO:** `naval battle game online`, `battleship style game`, `sea battle online`.

---

### 7.17 YoHU Yacht Dice  `Faz 4`

- **Engine:** React + Canvas/3D dice · turn-based · 2-8 oyuncu.
- **Modlar:** Solo · Bot · 2-8 player · Async high-player · Daily score challenge.
- **State:** `{ dice[5], rollsLeft, scoreCards{player}, turn }`.
- **Kritik:** **Zar server'da üretilir.** 3D zar görseli client animasyonu, gerçek sonuç server'dan.
- **Özellikler:** 5 zar · 3 atış · hold · 13 skor satırı · score preview · 3D animasyon · bot tier · LB.
- **SEO:** `yahtzee online`, `yacht dice game`, `dice game online`, `zar oyunu`.

---

### 7.18 YoHU Billiards 8  `Faz 4 SONU — MVP DIŞI`  🔴

- **Engine:** **WebGL (Three.js/Babylon) + WASM physics.**
- **🔴 Neden ertelendi:** Determinist fizik + collision doğruluğu + mobil cue kontrolü + multiplayer senkron = en zor kombinasyon. **Çekirdek tamamen olgunlaşmadan dokunma.**
- **Modlar:** 1v1 friend · Bot · Practice · Local pass-and-play · Tournament queue.
- **Kritik:** Fizik determinizmi VEYA server-side fizik simülasyonu (otorite). Cue aiming/power/spin client input, sonuç server-doğrulamalı.
- **Özellikler:** 3D masa · cue aiming · power bar · spin · foul detection · solids/stripes · ball-in-hand · cosmetic cue/masa.
- **SEO:** `8 ball pool online`, `online billiards`, `bilardo oyna`.

---

### 7.19 YoHU 9 Ball  `Faz 4 SONU — MVP DIŞI`  🔴

- **Engine:** **8-Ball motorunu yeniden kullanır.** Aynı physics/render, farklı ruleset.
- **🔴 8-Ball motoru bitmeden YAPILMAZ.**
- **Kural farkı:** Lowest-ball-first, 9-ball anında kazanç, foul detection.
- **Kozmetik:** Cue'lar Billiards ile paylaşılır.
- **SEO:** `9 ball pool online`, `nine ball billiards`.

---

### 7.20 YoHU Dino Bomb Arena  `Faz 4`  ⚖️⚡

- **Engine:** **Phaser 3** · realtime · server-authoritative hareket + bomba zamanı.
- **⚖️ Hukuki:** Bomberman adı/karakter/görsel/ses/harita stili kopyalanmaz. "Bomb arena" özgün tema (dino).
- **Modlar:** Free-for-all · Bot match · Private · Custom map · Sudden death · Party.
- **State:** `{ tiles, players{pos,bombs,powerups}, bombs[{pos,timer}], hazards }`.
- **Kritik:** Server-authoritative hareket + patlama zamanlaması. Client prediction + server reconciliation.
- **Özellikler:** Tile map · bomb placement · blast radius · destructible blocks · powerups (speed/extra bomb/shield) · sudden death · skinler · map workshop.
- **Bot:** Pathfinding (A*) + tehlike kaçınma + powerup hedefleme.
- **SEO:** `bomb arena online`, `bomber style game`, `multiplayer bomb game`.

---

## 8. Test, Metrik, Riskler

### 8.1 Test Stratejisi
- **`games-logic` = %100 birim test.** Saf fonksiyonlar; her kural, kazanma, edge-case test edilir. (Bu en değerli test katmanı — oyun mantığı buradan kanıtlanır.)
- **Realtime entegrasyon:** Sahte WS client'larla oda akışı (join/leave/reconnect/forfeit).
- **E2E (Playwright):** "Oda aç → ikinci sekme katıl → oyna → bitir" kritik döngüsü, her MVP oyunu için.
- **Mobil:** Her oyun gerçek cihazda ayrı test (PRD 14.5 — masaüstünde çalışan mobilde çalışmayabilir).

### 8.2 Metrikler
- **Ürün:** DAU · oyun başlatma oranı · oda oluşturma oranı · davet linki paylaşımı · guest→hesap dönüşümü · ort. maç süresi · maç tamamlama · geri dönüş.
- **SEO:** indexlenen sayfa · organik trafik · ort. pozisyon · CTR · CWV · dwell time · FAQ rich result.
- **Teknik:** eşzamanlı WS · ort. latency · reconnect oranı · crash oranı · FPS · mobil load · bundle size · **server cost / active user.**

### 8.3 Kritik Riskler ve Önlemler
| Risk | Önlem |
|---|---|
| **Çok fazla oyuna aynı anda başlamak** (en büyük) | Sprint disiplini — 1 oyun uçtan uca, sonra çoğalt. Çekirdek = tek yatırım. |
| **Kopya algısı** | İsim/metin/ikon/UI/görsel özgün. UNO/Battleship/Bomberman türevleri hukuki notlu özgünleştirme. |
| **Multiplayer karmaşıklığı / hile** | Server-authoritative. `view()` ile gizli bilgi maskeleme. Client'a asla güvenme. |
| **SEO'suz SPA hatası** | Oyun *sayfaları* SSG/ISR (Next.js); oyun *runtime'ı* ayrı `/play` rotası, lazy. |
| **Mobil kontrol** | Her oyun mobil-first tasarlanır + gerçek cihaz testi. Geçemezse o oyun ertelenir. |
| **Sabit sunucu maliyeti** | Realtime tek VPS'te başlar; oda state'i küçük. Ölçek gelince yatay böl (Faz 5). |

### 8.4 Net Karar
İlk hedef 20 oyun değil: **çalışan platform çekirdeği + Four Drop.** Sonra Chess, sonra Draw & Guess.
Bu üçü başarılıysa — oda, bot, turn-based, realtime çizim, SEO, viral döngü kanıtlanmış demektir —
gerisi aynı mimariyle seri eklenir. **"Yeni oyun kaç günde ekleniyor" metriği düşerse proje kazanır.**

---

*Doküman canlıdır. Her sprint sonunda ilgili bölüm güncellenir.*
