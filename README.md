# ARDES Destek Bulucu

**Geliştiren: Alptuğrul Eriş** (SATT)

Neler yapıldı, neler eklendi: [`DEGISIKLIKLER.md`](DEGISIKLIKLER.md)

İnternete açma: [`YAYINLAMA.md`](YAYINLAMA.md)

Türkiye'deki devlet desteklerini, hibeleri ve yatırım teşviklerini (KOSGEB, TÜBİTAK, Ticaret Bakanlığı, Yatırım Teşvik Belgesi, kalkınma ajansları) şirket profiline göre eşleştiren B2B web uygulaması.

Kullanıcı firma profilini girer, kural motoru her programın şartlarını kontrol eder. Sonuçta her program **Uygun / Kısmen uygun / Uygun değil** olarak sınıflanır; eksik şartlar, belge kontrol listesi ve tahmini destek aralığı da listelenir.

**Hiçbir destek şartı kodda yazılı değildir.** Tüm şartlar `prisma/data/programs/*.json` dosyalarında tutulur, içe aktarılırken veritabanına versiyonlu olarak yazılır. Mevzuat değiştiğinde JSON'u düzenleyip `npm run programs:import` çalıştırmanız yeterlidir. Yazım kılavuzu: [`prisma/data/README.md`](prisma/data/README.md).

Hazır gelen **192 program** Aralık 2026 itibarıyla derlenmiştir. Kaynaklar her JSON'un `sources` alanında ve sitede ilgili desteğin sayfasında listelenir.

> ⚠️ Programlar uzman tarafından teyit edilene kadar "Doğrulanmadı" rozetiyle görünür (`verifiedAt` alanı).

---

## Kurulum

Gerekenler: Node.js 22+, PostgreSQL 15+ (yerel, Docker ya da Supabase)

```bash
npm install                 # prisma generate otomatik çalışır
cp .env.example .env        # DATABASE_URL ve ADMIN_SECRET'i düzenleyin
npm run db:deploy           # migration'ları uygular (6 adet)
npm run db:seed             # il, bölge, NACE, KOBİ eşikleri, alan sözlüğü, 192 program, demo firma
npm run dev                 # http://localhost:3000
```

Docker ile hızlı Postgres:
```bash
docker run -d --name destek-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=destek -p 5432:5432 postgres:16
```

**Supabase kullanıyorsanız:** `DATABASE_URL` olarak pooler (Supavisor) bağlantısını verin. Migration komutlarını çalıştırırken doğrudan bağlantı URL'sini kullanın.

### Komutlar
| Komut | Açıklama |
|---|---|
| `npm run site` | Sunucusuz siteyi `docs/` klasörüne üretir (destek verisi değişince yeniden çalıştırın) |
| `npm test` | Kural motoru, mevzuat, API, oturum ve içe aktarıcı birim testleri (Vitest, 524 test) |
| `npm run test:api` | API entegrasyon testi (çalışan sunucu gerekir) |
| `npm run test:e2e` | Tarayıcı testi: firma formu, eşleştirme, belgeler (33 kontrol, `ADMIN_SECRET` gerekir) |
| `npm run test:admin` | Tarayıcı testi: yönetim paneli ve erişim koruması (40 kontrol, `ADMIN_SECRET` gerekir) |
| `npm run test:wizard` | Tarayıcı testi: sihirbaz + sonuç paneli, masaüstü ve mobil (98 kontrol) |
| `npm run programs:validate` | Program JSON'larını doğrular (yazmaz) |
| `npm run programs:import` | Değişen programlar için yeni kural seti versiyonu yayınlar |
| `npm run programs:schema` | Editör otomatik tamamlaması için JSON Schema üretir |
| `npm run typecheck` | Route tiplerini üretir + TypeScript kontrolü |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Şema değişikliği sonrası yeni migration (geliştirme) |
| `npm run db:seed` | Destekleri ve referans verileri yükler ya da günceller. **Firma ve başvuru kayıtlarını silmez.** Panelden düzenlenen destekleri atlar |
| `npm run db:sifirla` | ⚠️ BÜTÜN veriyi siler ve yeniden yükler (yalnızca geliştirme/test) |
| `npm run test:leads` | Tarayıcı testi: faaliyet arama, "Beni arayın" formu, başvuru ekranı, PDF (32 kontrol) |
| `npm run db:studio` | Prisma Studio (veriye göz atma) |

---

## Teknoloji

- **Next.js 16** (App Router, Server Actions, Cache Components açık) + **TypeScript strict** + **Tailwind CSS 4**
- **Prisma 7** + **PostgreSQL** — Rust motoru yok, `@prisma/adapter-pg` ile çalışır
- **Zod 4** — form doğrulama
- **Vitest** — kural motoru testleri

## Klasör yapısı

```
src/
├── app/
│   ├── (marketing)/              # Ana sayfa, herkese açık program sayfaları (/destekler)
│   └── (app)/firmalar/           # Firma listesi, profil formu, eşleştirme sonuçları
├── modules/
│   ├── eligibility/              # ⭐ KURAL MOTORU — saf TS, DB/Next bağımlılığı yok
│   │   ├── facts.ts              # profil → facts (firma yaşı, KOBİ ölçeği, teşvik bölgesi)
│   │   ├── operators.ts          # koşul operatörleri + 3 değerli (Kleene) mantık
│   │   ├── evaluate.ts           # ağaç değerlendirme, sınıflandırma, skor, çağrı durumu
│   │   ├── benefit.ts            # tahmini tutar (aralık)
│   │   ├── documents.ts          # belge kontrol listesi
│   │   └── __tests__/            # 26 test
│   ├── matching/                 # DB ↔ motor köprüsü, server action, sonuç bileşenleri
│   ├── company/                  # Zod şeması, actions, form
│   ├── programs/
│   │   └── definition/           # ⭐ JSON tanım şeması (Zod), normalize, versiyonlu içe aktarıcı, mevzuat testleri
│   └── auth/                     # Faz 1: tek organizasyon (Faz 2'de Supabase Auth)
├── shared/                       # UI bileşenleri, db client, format yardımcıları
└── generated/prisma/             # Prisma client (git'e girmez, postinstall üretir)
prisma/
├── schema.prisma                 # 25 tablo
├── migrations/                   # 6 migration
├── data/                         # ⭐ programs/*.json, facts.json, documents.json, institutions.json, reference-lists.json
└── seed/                         # reference.ts (iller, bölgeler, KOBİ eşikleri, NACE) · index.ts
scripts/programs.ts               # validate / import / schema CLI
```

Bağımlılık yönü: `app → modules → shared`. `eligibility` hiçbir modüle bağımlı değildir.

---

## Arayüz

| Sayfa | Açıklama |
|---|---|
| `/eslestir` | **4 adımlı form** (Şirketiniz → Büyüklük ve ciro → Planlarınız → Size özel sorular) ve ardından **eşleşme sonuç paneli**. Kayıt gerektirmez; `/api/match`'i kullanır. |
| `/firmalar` | Kayıtlı firmalar, eşleştirme geçmişi, belge yönetimi. **Yalnızca yönetici girişiyle** açılır |
| `/cagri-takvimi`, `/iller`, `/hazirlik` | Başvuru takvimi, illere göre teşvik bölgesi, hazırlık rehberi |
| `/destekler` | Program listesi ve şartları |
| `/admin/basvurular` | Sonuç sayfasından "Beni arayın" diyenler: telefon, WhatsApp, şirket bilgisi, uygun destekler, durum ve not |
| `/kvkk` | Kişisel veri metni. Form ancak `.env` içinde `KVKK_UNVAN`, `KVKK_ADRES`, `KVKK_EPOSTA` doluysa görünür |

Yeni başvuruda haber almak için `.env` içine `SMTP_URL` ve `BILDIRIM_EPOSTA` yazın (örnek `.env.example` içinde). E-postada kişisel veri yoktur, yalnızca panel bağlantısı gider. Ayar boşsa bildirim gönderilmez, başvuru yine panelde görünür.

`/iller` haritasının çizimi [turkey-map-react](https://www.npmjs.com/package/turkey-map-react) paketinden alınmıştır (MIT, lisans: `src/modules/site/turkey-map.LICENSE`).

Sihirbaz:
- Her adım API'yle aynı Zod şemasıyla doğrulanır; hata olursa ilk hatalı alana odaklanılır.
- Sunucu bir alanı reddederse kullanıcı ilgili adıma götürülür.
- Taslak `sessionStorage`'da tutulur, sayfa yenilense de kaybolmaz.
- KOBİ ölçeği girilen değerlere göre anında gösterilir.
- "Programlara özel sorular" bölümü alan sözlüğünden otomatik gelir.

Sonuç paneli:
- Yalnızca tüm şartları karşılanan destekler gösterilir; krediler ayrı listelenir.
- Karta tıklayınca "Ne alırsınız? / Neden uygun? / Hazırlanacak belgeler" çekmecesi açılır. Masaüstünde sağdan, mobilde alttan gelir; Esc ile ya da arka plana tıklayarak kapanır ve odak karta geri döner.
- Yükleniyor iskeleti, boş durum ve hata durumu (tekrar deneme düğmesiyle) tanımlıdır.

---

## Yönetim paneli (`/admin/programs`)

`.env` dosyasına en az 16 karakterlik bir `ADMIN_SECRET` ekleyin ve sunucuyu yeniden başlatın. Tanımlı değilse panel kapalıdır; varsayılan bir şifre yoktur.

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"   # güçlü şifre üretir
```

| Ne yapılır | Nasıl |
|---|---|
| Yeni program ekle | **+ Yeni program** → şablonu düzenle → *Doğrula* → *Programı oluştur*. Program taslak eklenir, hazır olunca **Aktif yap**. |
| Şartları güncelle | Programı aç → **Şartlar (JSON kural seti)** → *Doğrula* (yazmadan önizler) → *Kaydet ve yayınla*. Kural değiştiyse yeni versiyon yayınlanır, eskisi emekliye ayrılır. |
| Son başvuru tarihi | **Başvuru dönemleri** formu. Kural setine dokunmaz, versiyon açmaz. |
| Aktif / pasif | **Durum** kartı. Pasif program eşleştirmede, API'de ve herkese açık sayfalarda görünmez. |

Doğrulama, CLI ile aynıdır: önce şema (Zod), sonra veritabanı kontrolü (tanımlı alanlar, alanın tipine uygun operatörler, listeler, belgeler; kalem ve belge koşulları dahil). Hatalar `eligibility.items.3.fact` gibi yollarla gösterilir; JSON sözdizimi hataları satır ve sütun bilgisiyle verilir.

Panelden yapılan her değişiklik denetim kaydına (`audit_logs`) yazılır ve program sayfasındaki "Değişiklik kaydı" bölümünde listelenir.

**Güvenlik**
- Şifre sabit sürede karşılaştırılır; yanlış denemeler yavaşlatılır.
- Oturum çerezi `httpOnly` ve `SameSite=Strict`'tir, 8 saat geçerlidir. Çerezde şifre değil, HMAC imzası bulunur; `ADMIN_SECRET` değişince bütün oturumlar düşer.
- `src/proxy.ts` oturumsuz istekleri giriş sayfasına yönlendirir. Asıl kontrol her sayfada ve her sunucu eyleminde ayrıca yapılır, çünkü Next.js proxy'nin tek başına yetkilendirme için kullanılmamasını önerir.
- Tek bir ortak şifre kullanıldığı için bu düzen tek yöneticili bir MVP içindir. Kişi bazlı hesaplar Faz 2'deki giriş sistemiyle gelir.

---

## API

Tüm yanıtlar aynı zarfı kullanır. Başarılı: `{ "data": …, "meta"?: … }` · Hata: `{ "error": { "code", "message", "details"?, "requestId" } }`

| Endpoint | Açıklama |
|---|---|
| `GET /api/programs` | Aktif programlar. Filtreler: `q`, `institution` (virgülle çoklu), `supportType`, `callStatus` (OPEN/CONTINUOUS/CLOSED/UNKNOWN), `verified`, `page`, `pageSize` (≤100) |
| `GET /api/programs/[id]` | Tek program: UUID **veya** slug. Şart ağacı (insan diliyle açıklamalarla), destek kalemleri, belgeler, kaynaklar, çağrılar |
| `POST /api/match/count` | Formun üstündeki sayaç: verilen bilgilerle henüz elenmemiş destek sayısı (`possible`, `total`) |
| `POST /api/match` | Profili doğrular, motoru çalıştırır, sonuçları skora göre sıralar (uygun olmayanlar en sonda). **Kayıt tutmaz.** Seçenekler: `programIds`, `sortBy` (score/status), `includeNotEligible` |

```bash
curl -X POST http://localhost:3000/api/match -H "content-type: application/json" -d '{
  "company": {
    "legalForm": "LIMITED", "provinceCode": "22", "primaryNaceCode": "C.25.62.01",
    "foundedAt": "2024-04-10", "employeeCount": 18, "annualRevenue": 42000000,
    "hasWomanFounder": true, "plannedInvestmentAmount": 2400000,
    "extraFacts": { "founder_share_pct": 60 }, "documents": { "VERGI_LEVHASI": "VAR" }
  }
}'
```

| Durum | Kod | Ne zaman |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Zod şeması ya da tanımlı veriyle (il kodu, ek alan, belge kodu, program kimliği) uyuşmazlık — `details` her hatalı alanın yolunu verir |
| 400 | `INVALID_JSON` | Gövde JSON değil |
| 404 | `NOT_FOUND` | Program yok ya da aktif değil |
| 413 | `PAYLOAD_TOO_LARGE` | Gövde 64 KB üstü |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `content-type` application/json değil |
| 503 | `SERVICE_UNAVAILABLE` | Veritabanına ulaşılamıyor (`retry-after: 10`) |
| 500 | `INTERNAL_ERROR` | Beklenmeyen hata — ayrıntı yalnızca sunucu logunda, `requestId` ile eşleşir |

Testler: `npm test` (birim) · `npm run test:api` (38 HTTP kontrolü, çalışan sunucu + seed gerekir) · `npm run test:e2e` (tarayıcı).

---

## Kural motoru nasıl çalışır?

1. **Facts:** Profil düz bir haritaya çevrilir (`company.age_years`, `company.is_sme`, `company.investment_region`…). Boş alan `null` olur; **bilinmiyor ≠ hayır**.
2. **Koşullar:** Her kural `PASS / FAIL / UNKNOWN` döner. VE/VEYA grupları Kleene mantığıyla birleştirilir.
3. **Sınıflandırma:**
   - Eleyici (BLOCKING) bir koşul FAIL ise → **Uygun değil**
   - Eleyici bir koşul UNKNOWN ise, ya da tamamlanabilir (FIXABLE) bir koşul FAIL/UNKNOWN ise → **Kısmen uygun**
   - Tüm koşullar PASS ise → **Uygun** (ön değerlendirme)
   - Puan (SCORING) kuralları statüyü değiştirmez, sadece sıralamayı etkiler.
4. **Tutar:** `RATE_CAPPED` = min(baz × oran, üst limit). Durumu bilinmeyen oran artışları alt sınıra eklenmez, üst sınıra eklenir; böylece sonuç bir aralık olur.
5. **Versiyonlama:** `effectiveFrom` ileri bir günse yeni set o gün devreye girer, o güne kadar eskisi geçerli kalır. Her sonuç, hangi kural seti versiyonuyla ve hangi profil verisiyle (`facts_snapshot`) üretildiğini saklar.

### Veri / kod ayrımı
| Veride (JSON → DB) | Kodda (mekanizma) |
|---|---|
| Tüm şartlar, eşik değerleri, oranlar, üst limitler, mesajlar | Operatörlerin nasıl çalıştığı (`lte`, `nace_prefix_in`…) |
| Hangi alanda hangi operatörün kullanılabileceği | Üç değerli mantık ve sınıflandırma |
| Teşvik bölgesi eşlemesi ve hangi bölge şemasının kullanılacağı | İl → bölge, ciro/çalışan → KOBİ ölçeği gibi türetme fonksiyonları |
| KOBİ eşikleri, adlandırılmış listeler, belgeler | Tutar hesaplama formülleri (`fixed`, `rate_capped`…) |
| Programa özel ek profil alanları (formda otomatik görünür) | |

### Yeni program eklemek
`prisma/data/programs/` altına bir JSON dosyası ekleyin, `npm run programs:validate` ile kontrol edip `npm run programs:import` ile yükleyin. Gerçekçi senaryolar için `programs.test.ts`'e birkaç test eklemeniz önerilir. Faz 2'de aynı içe aktarıcı admin panelinden de çağrılacak.

---

## Faz 2 yol haritası

- [ ] Supabase Auth + organizasyon/üyelik (`modules/auth/current.ts` aynı imzayla güncellenir)
- [x] Admin paneli: program ekleme, JSON kural seti, başvuru dönemleri, aktif/pasif (`/admin/programs`)
- [ ] Admin paneli: belge kataloğu, referans listeler ve alan sözlüğü yönetimi; görsel kural düzenleyici
- [x] NACE sınıf listesi (4 haneli) + aranabilir seçici
- [ ] Program verilerinin uzmanla doğrulanması (`verifiedAt`)
- [ ] Belge yükleme (Supabase Storage)
- [ ] Program güncellendiğinde etkilenen firmaları yeniden eşleştirme + bildirim (Inngest / Trigger.dev)
- [ ] PDF rapor çıktısı
- [x] KVKK: aydınlatma metni, açık rıza, 1 yıl saklama (metni yayından önce bir hukukçu görmeli)
- [ ] Yeni başvuruda e-posta / WhatsApp bildirimi

## Destek kapsamı ve gösterim kuralı

- 192 program tanımlı: Kredi Garanti Fonu (41), T.C. Ticaret Bakanlığı (30), Türk Eximbank (18), TÜBİTAK (15), Gelir İdaresi Başkanlığı (13), SGK (13), KOSGEB (12), T.C. Sanayi ve Teknoloji Bakanlığı (8), İŞKUR (7), T.C. Kültür ve Turizm Bakanlığı (7), T.C. Tarım ve Orman Bakanlığı (7), TKDK (3), T.C. Enerji ve Tabii Kaynaklar Bakanlığı (2), Avrupa Komisyonu (2), Ankara Kalkınma Ajansı (1), Ahiler Kalkınma Ajansı (1), Radyo ve Televizyon Üst Kurulu (1), Halkbank ve TESKOMB (1), Orta Karadeniz Kalkınma Ajansı (1), T.C. Çevre, Şehircilik ve İklim Değişikliği Bakanlığı (1), Orman Genel Müdürlüğü (1), İhracatı Geliştirme A.Ş. (1), Orta Anadolu Kalkınma Ajansı (1), Mevlana Kalkınma Ajansı (1), KfW Kalkınma Bankası (1), Türkiye Enerji, Nükleer ve Maden Araştırma Kurumu (1), Çukurova Kalkınma Ajansı (1)
- Formda yalnızca **tüm şartları karşılanan** destekler gösterilir. Tek engeli bilgi eksiği olan destekler için 4. adımda soru sorulur; yanıtlanmazsa destek adı verilmeden eksik bilgi söylenir.
- `extra.need_*` alanları formun "Neler yapmayı planlıyorsunuz?" kutularıdır. Yeni bir kutu için `facts.json`'a alan ekleyip programın kuralında kullanmak yeterlidir.
- Danışmanlık metni ve bağlantıları: `src/modules/consultancy/config.ts`. Renkler: `src/app/globals.css`.
- Veritabanısız önizleme: `node preview/build.mjs` → `preview/dist/index.html`.

## Site sayfaları ve danışmanlık yönlendirmesi

- `/cagri-takvimi`, `/destekler`, `/iller`, `/hazirlik`: içerik program verilerinden üretilir. Tarih değişince (JSON ya da `/admin/programs`) takvim kendiliğinden güncellenir.
- Site adı: `src/modules/site/config.ts`. Yazılım imzası da burada. Yönlendirme bileşenleri: `src/modules/consultancy/ArAd.tsx`. Bağlantılar: `src/modules/consultancy/config.ts`.
- İş ortaklığı bilgisi alt bölümde durur (`src/modules/site/SiteChrome.tsx`).
