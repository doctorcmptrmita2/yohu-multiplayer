/**
 * Oyun kataloğu + SEO içeriği.
 *
 * Faz 1: statik TS verisi (SSG için yeterli). Faz 2: admin panel / DB'den beslenecek.
 * Her oyun sayfası bu veriden üretilir; şablon tek, içerik buradan gelir.
 */

export type GameCategory =
  | "board"
  | "card"
  | "word"
  | "puzzle"
  | "party"
  | "skill"
  | "classic";

export interface FaqItem {
  q: string;
  a: string;
}

export interface GameContent {
  slug: string;
  gameId: string; // realtime GameModule id
  title: string;
  tagline: string;
  category: GameCategory;
  /** "playing now" benzeri sahte canlılık (Faz 2: gerçek presence). */
  emoji: string;
  status: "live" | "soon";
  players: string; // "2" | "2-4"
  supportsBots: boolean;
  supportsLocal: boolean;

  // SEO
  h1: string;
  metaDescription: string; // 150-160 karakter
  keywords: string[];
  intro: string[]; // paragraflar (800-1500 kelimeye doğru büyür)
  howToPlay: string[];
  rules: string[];
  strategy: string[];
  faq: FaqItem[];
}

export const CATEGORY_LABEL: Record<GameCategory, string> = {
  board: "Board Games",
  card: "Card Games",
  word: "Word Games",
  puzzle: "Puzzle Games",
  party: "Party Games",
  skill: "Skill Games",
  classic: "Classic Games",
};

export const GAMES: GameContent[] = [
  {
    slug: "four-drop",
    gameId: "four-drop",
    title: "YoHU Four Drop",
    tagline: "Dört taşı sırala, arkadaşını yen. Hızlı 1v1 strateji.",
    category: "board",
    emoji: "🔴",
    status: "live",
    players: "2",
    supportsBots: true,
    supportsLocal: true,
    h1: "Four Drop Oyna — Arkadaşlarınla Ücretsiz Online Dört Taş",
    metaDescription:
      "Four Drop'u tarayıcıda ücretsiz oyna. Oda kur, linki arkadaşına gönder, saniyeler içinde 1v1 dört taş başlat. Botlara karşı da oyna. İndirme yok, hesap yok.",
    keywords: [
      "four in a row online",
      "connect four style game",
      "4 in a row with friends",
      "dört taş oyunu",
      "online dört taş",
    ],
    intro: [
      "YoHU Four Drop, klasik 'dörtlü sırala' mantığını hızlı, modern ve tamamen tarayıcı tabanlı bir 1v1 deneyime taşır. İndirme yok, kurulum yok, hesap zorunluluğu yok: oda kur, çıkan linki arkadaşına gönder, birkaç saniye içinde birlikte oynamaya başla.",
      "Oyun basit görünür ama derinliği yüksektir: 7 sütun ve 6 satırlık tahtada, taşların yer çekimiyle aşağı düştüğü bir alanda, yatay, dikey veya çapraz dört taşı ilk sıralayan kazanır. Her hamle bir tehdit kurar veya rakibin tehdidini kırar.",
      "Arkadaşın yoksa sorun değil — dört zorluk seviyesinde bota karşı oynayabilirsin. Bot, minimax algoritmasıyla birkaç hamle ileriyi hesaplar; 'expert' seviyesi ciddi rakiptir. Aynı cihazda iki kişilik mod ile yan yana da oynanabilir.",
    ],
    howToPlay: [
      "Oyun sayfasında 'Oda Oluştur'a tıkla; sana özel bir oda kodu ve link üretilir.",
      "Linki arkadaşına gönder (WhatsApp, Discord, Telegram fark etmez). O linke tıklayınca aynı odaya düşer.",
      "İki oyuncu da 'Hazırım' deyince host 'Başlat'a basar.",
      "Sıra sendeyken bir sütuna tıkla; taşın o sütunun en altındaki boş göze düşer.",
      "Yatay, dikey ya da çapraz dört taşını ilk dizen kazanır.",
    ],
    rules: [
      "Tahta 7 sütun × 6 satırdır; toplam 42 göz.",
      "Taşlar yer çekimiyle düşer: bir sütuna bırakılan taş en alttaki boş göze oturur.",
      "Oyuncular sırayla birer taş bırakır; pas geçilemez, geri alma yoktur.",
      "Dört taşı yatay, dikey veya çapraz sıralayan oyuncu anında kazanır.",
      "Tüm tahta dolar ve kimse dört yapamazsa oyun berabere biter.",
    ],
    strategy: [
      "Merkez sütunları (özellikle ortadaki) erken kontrol et: en çok dörtlü kombinasyon merkezden geçer.",
      "Aynı anda iki ayrı dörtlü tehdidi kuran 'çatal' pozisyonları hedefle; rakip ikisini birden kapatamaz.",
      "Her hamleden önce rakibin bir sonraki hamlede dört yapıp yapamayacağını kontrol et ve önce onu engelle.",
      "Alttaki sıralara dikkat: yanlış bir taş, rakibin üstüne kazanan taşı koymasına zemin hazırlayabilir.",
    ],
    faq: [
      {
        q: "Four Drop ücretsiz mi?",
        a: "Evet, tamamen ücretsiz ve tarayıcıda çalışır. İndirme veya ödeme gerekmez.",
      },
      {
        q: "Arkadaşımla nasıl oynarım?",
        a: "'Oda Oluştur'a tıkla, çıkan linki arkadaşına gönder. Linke tıklayınca aynı odaya katılır ve oyuna başlarsınız.",
      },
      {
        q: "Hesap açmam gerekiyor mu?",
        a: "Hayır. Misafir olarak hemen oynayabilirsin. İlerlemeni kaydetmek istersen sonradan hesap açabilirsin.",
      },
      {
        q: "Bota karşı oynayabilir miyim?",
        a: "Evet, dört zorluk seviyesinde (kolay, orta, zor, uzman) bota karşı oynayabilirsin.",
      },
      {
        q: "Mobilde çalışır mı?",
        a: "Evet, dokunmatik ekran için tasarlandı; telefon ve tablette tek elle oynanır.",
      },
    ],
  },
  {
    slug: "tic-tac-toe",
    gameId: "tic-tac-toe",
    title: "YoHU Tic Tac Toe",
    tagline: "XOX — en hızlı açılan 2 kişilik klasik. Arkadaşla ya da bota karşı.",
    category: "classic",
    emoji: "⭕",
    status: "live",
    players: "2",
    supportsBots: true,
    supportsLocal: true,
    h1: "Tic Tac Toe Oyna — Online XOX, Arkadaşlarınla Ücretsiz",
    metaDescription:
      "Tarayıcıda ücretsiz online XOX (tic tac toe). Oda kur, linki gönder, arkadaşınla 1v1 oyna ya da yenilmez bota karşı dene. İndirme yok, hesap şart değil.",
    keywords: [
      "tic tac toe online",
      "xox oyunu",
      "online xox",
      "play tic tac toe with friends",
      "tic tac toe 2 player",
    ],
    intro: [
      "YoHU Tic Tac Toe (XOX), herkesin bildiği 3x3 klasiği tarayıcıya getirir: saniyeler içinde aç, arkadaş linkiyle 1v1 oyna ya da bota karşı dene. İndirme veya hesap gerekmez.",
      "Basit görünür ama 'expert' bot kusursuz oynar — onu yenemezsin, en iyi ihtimalle berabere kalırsın. Pratik yapmak, hızlı bir mola vermek ya da çekirdek multiplayer akışını denemek için ideal.",
      "Sıra sende olduğunda boş bir kareye dokun; yatay, dikey veya çapraz üç işareti ilk dizen kazanır. Tüm kareler dolar ve kimse dizemezse berabere biter.",
    ],
    howToPlay: [
      "'Oda Oluştur'a tıkla, davet linkini arkadaşına gönder.",
      "İki oyuncu da 'Hazırım' deyince host oyunu başlatır.",
      "Sıra sendeyken boş bir kareye dokunarak işaretini (X ya da O) koy.",
      "Üç işaretini bir sıraya dizen kazanır.",
      "Tek başına için 'Botlarla Oyna' — kolaydan uzmana dört seviye.",
    ],
    rules: [
      "Tahta 3x3'tür; X başlar, oyuncular sırayla birer kare işaretler.",
      "Bir kare bir kez işaretlenir; pas geçilemez.",
      "Yatay, dikey veya çapraz üç aynı işaret kazandırır.",
      "Dokuz kare dolar ve kimse dizemezse oyun berabere biter.",
    ],
    strategy: [
      "Mümkünse merkezi (orta kare) ilk al; en çok kazanan çizgi oradan geçer.",
      "Rakibinin iki işaretini gördüğün an üçüncü kareyi kapat (engelle).",
      "Aynı anda iki tehdit kuran 'çatal' pozisyonları hedefle; rakip ikisini birden kapatamaz.",
      "Köşeler kenarlardan değerlidir; açılışta köşe oyna.",
    ],
    faq: [
      { q: "XOX ücretsiz mi?", a: "Evet, tamamen ücretsiz ve tarayıcıda çalışır." },
      {
        q: "Arkadaşımla nasıl oynarım?",
        a: "'Oda Oluştur'a tıkla, çıkan linki gönder. Arkadaşın katılınca başlarsınız.",
      },
      { q: "Botu yenebilir miyim?", a: "Uzman bot kusursuz oynar — onu yenemezsin, en fazla berabere." },
      { q: "Hesap gerekiyor mu?", a: "Hayır, misafir olarak hemen oynayabilirsin." },
    ],
  },
  {
    slug: "chess",
    gameId: "chess",
    title: "YoHU Chess",
    tagline: "Online satranç — arkadaşla, bota karşı, hemen.",
    category: "board",
    emoji: "♟️",
    status: "live",
    players: "2",
    supportsBots: true,
    supportsLocal: true,
    h1: "Satranç Oyna — Arkadaşlarınla Ücretsiz Online Chess",
    metaDescription:
      "Tarayıcıda ücretsiz online satranç. Oda kur, linki gönder, arkadaşınla 1v1 oyna ya da dört zorlukta bota karşı dene. İndirme yok, hesap şart değil.",
    keywords: [
      "play chess online",
      "online chess with friends",
      "free chess game",
      "browser chess",
      "satranç oyna",
      "online satranç",
    ],
    intro: [
      "YoHU Chess, tam kurallı online satrancı tarayıcıya getirir: arkadaş linkiyle 1v1, bota karşı pratik ya da aynı cihazda iki kişilik. İndirme veya hesap gerekmez — oda kur, linki gönder, oyna.",
      "Tüm legal hamleler, şah, mat, pat ve beraberlik durumları otomatik yönetilir; kuralları sen takip etmek zorunda kalmazsın. Geçersiz hamleler kabul edilmez, sıra ve şah kontrolü sunucu tarafında doğrulanır — yani hile yüzeyi kapalıdır.",
      "Arkadaşın yoksa dört zorluk seviyesinde bota karşı oynayabilirsin. Bot, alpha-beta budamalı bir arama ile materyal ve pozisyonu değerlendirir; üst seviyeler ciddi rakiptir.",
    ],
    howToPlay: [
      "Oyun sayfasında 'Oda Oluştur'a tıkla; oda kodu ve davet linki üretilir.",
      "Linki arkadaşına gönder; tıklayınca aynı odaya beyaz/siyah olarak oturur.",
      "Bir taşına dokun — gidebileceği kareler işaretlenir; hedefe dokunarak hamleyi yap.",
      "Rakibin şahını mat ederek kazan; pat ve yetersiz materyal beraberliktir.",
      "Tek başına denemek için 'Botlarla Oyna'yı seç.",
    ],
    rules: [
      "Standart FIDE satranç kuralları geçerlidir.",
      "Beyaz başlar; oyuncular sırayla birer hamle yapar.",
      "Şah tehdit altındayken (şah çekildiğinde) tehdidi kaldırmak zorunludur.",
      "Şahı kurtaracak hamle yoksa şah-mat olur ve oyun biter.",
      "Pat (hamlesi olmayan ama şahta olmayan taraf), yetersiz materyal ve üçlü tekrar beraberliktir.",
    ],
    strategy: [
      "Açılışta merkezi (d ve e dosyaları) kontrol et; piyonlarını ve hafif taşlarını hızla geliştir.",
      "Şahını erken rok ile güvene al; geliştirilmemiş taşlarla erken vezir akınından kaçın.",
      "Her hamleden önce rakibin tehdidini kontrol et: bedava taş ve çatal/şiş taktiklerini gözle.",
      "Oyun sonunda şahını aktif kullan ve geçer piyon yaratmaya çalış.",
    ],
    faq: [
      { q: "Satranç ücretsiz mi?", a: "Evet, tamamen ücretsiz ve tarayıcıda çalışır." },
      {
        q: "Arkadaşımla nasıl oynarım?",
        a: "'Oda Oluştur'a tıkla, davet linkini gönder. Arkadaşın linke tıklayınca oyuna başlarsınız.",
      },
      {
        q: "Bota karşı oynayabilir miyim?",
        a: "Evet, dört zorluk seviyesinde bota karşı oynayabilirsin.",
      },
      { q: "Hesap gerekiyor mu?", a: "Hayır, misafir olarak hemen oynayabilirsin." },
    ],
  },
  {
    slug: "draw-and-guess",
    gameId: "draw-and-guess",
    title: "YoHU Draw & Guess",
    tagline: "Çiz, tahmin et, gül. Arkadaş grupları ve Discord için.",
    category: "party",
    emoji: "🎨",
    status: "live",
    players: "2-8",
    supportsBots: false,
    supportsLocal: false,
    h1: "Çiz Tahmin Et Oyna — Arkadaşlarınla Online Çizim Oyunu",
    metaDescription:
      "Arkadaşlarınla online çiz-tahmin et oyunu. Oda kur, linki paylaş, sırayla çiz, tahmin et, puan topla. TR/EN kelime paketleri. İndirme yok, hesap şart değil.",
    keywords: [
      "draw and guess online",
      "pictionary style game",
      "çiz tahmin et oyunu",
      "arkadaşlarla çizim oyunu",
    ],
    intro: [
      "YoHU Draw & Guess, arkadaş grupları, Discord toplulukları ve sınıflar için yapılmış sırayla çiz-tahmin et oyunudur. Oda kur, linki paylaş, herkes katılsın — sırayla biri çizer, diğerleri tahmin eder.",
      "Çizen oyuncuya gizli bir kelime verilir; tahmin edenler sadece kelimenin kaç harfli olduğunu görür. Doğru tahmin eden ne kadar erken bilirse o kadar çok puan kazanır; çizen de her doğru tahminden pay alır. Kelimenin kendisi sohbette asla görünmez — doğru bilen 'bildi' olarak işaretlenir.",
      "İki ile sekiz oyuncu arası oynanır. Bota karşı modu yoktur; bu oyun tamamen arkadaşlarla paylaşım ve eğlence içindir. TR ve EN kelime paketleri mevcuttur.",
    ],
    howToPlay: [
      "'Oda Oluştur'a tıkla, davet linkini arkadaş grubuna gönder.",
      "Herkes katılıp hazır olunca host oyunu başlatır.",
      "Sıra sendeyse sana gizli bir kelime verilir; tuvale çizerek anlatmaya çalış.",
      "Çizmiyorsan, ne çizildiğini tahmin kutusuna yaz; doğru bilirsen puan kazanırsın.",
      "Tüm turlar bitince en çok puanı toplayan kazanır.",
    ],
    rules: [
      "Oyuncular sırayla çizer (round-robin); her tur bir çizen, gerisi tahminci.",
      "Çizen kelimeyi yazıyla veya harfle açık edemez; sadece çizebilir.",
      "Doğru tahmin, kalan süreye ve sıraya göre puan verir; ilk bilen en çok puanı alır.",
      "Çizen, kendisini bilen her oyuncu için puan kazanır.",
      "Süre dolunca ya da herkes bilince tur biter; kelime açıklanır ve sıra ilerler.",
    ],
    strategy: [
      "Önce nesnenin genel hatlarını çiz; ayrıntıyı sona bırak ki tahminciler erken yön bulsun.",
      "Tanınır semboller kullan (ev için üçgen çatı, güneş için ışınlar).",
      "Tahminci olarak kısmi tahminleri hızlı yaz; her deneme bir sonrakine ipucu verir.",
      "Kelime uzunluğunu (harf sayısı) ipucu olarak kullan.",
    ],
    faq: [
      { q: "Kaç kişi oynanır?", a: "2 ile 8 oyuncu arasında oynanır." },
      {
        q: "Arkadaşlarımı nasıl davet ederim?",
        a: "'Oda Oluştur'a tıkla, çıkan linki gruba gönder. Herkes linke tıklayıp katılır.",
      },
      { q: "Bota karşı oynanır mı?", a: "Hayır, bu oyun arkadaşlarla oynamak için tasarlandı." },
      { q: "Türkçe kelimeler var mı?", a: "Evet, TR ve EN kelime paketleri mevcuttur." },
    ],
  },
];

export function getGame(slug: string): GameContent | undefined {
  return GAMES.find((g) => g.slug === slug);
}

export function liveGames(): GameContent[] {
  return GAMES.filter((g) => g.status === "live");
}
