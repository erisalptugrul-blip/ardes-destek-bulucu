# Siteyi internete açma

İki yol var.

| | Sunucusuz (`docs` klasörü) | Sunuculu (Neon + Netlify) |
|---|---|---|
| Form, sonuçlar, destekler, takvim, harita | Var | Var |
| Yönetim paneli, "Beni arayın" formu | Yok | Var |
| Veritabanı | Gerekmez | Gerekir |

## Sunucusuz: GitHub Pages

1. Ücretsiz GitHub hesabında deponun herkese açık olması gerekir: **Settings > General > Danger Zone > Change visibility**.
2. **Settings > Pages** bölümünde **Source: Deploy from a branch**, dal olarak **main**, klasör olarak **/docs** seçin, **Save** deyin.
3. Birkaç dakika sonra adres aynı sayfada çıkar: `https://erisalptugrul-blip.github.io/ardes-destek-bulucu/`

GitHub, Pages'in çevrim içi bir işletme için ücretsiz barındırma olarak kullanılmasına izin vermez.

## Sunucusuz: kendi web alanınız

`docs` klasörünün **içindeki** dosyaları web alanınızda bir klasöre ya da alt alan adına yükleyin. PHP ya da veritabanı gerekmez. Paylaşım görselinin doğru çıkması için siteyi kendi adresinizle üretin: `$env:SITE_URL="https://adresiniz"; npm run site` (PowerShell)

---

# Sunuculu sürüm

İki ücretsiz hesap gerekir: **Neon** (veritabanı) ve **Netlify** (site). Komutlar proje klasöründe, sırayla çalıştırılır.
Şifreleri ve `.env` dosyasını kimseyle paylaşmayın.

## 1. Veritabanı

1. https://neon.com adresinde hesap açın, yeni proje oluşturun. Bölge olarak **Frankfurt** seçin.
2. **Connect** düğmesine basın, `postgresql://` ile başlayan adresi kopyalayın.

## 2. Ayar dosyası

`.env` dosyasını açıp şu satırları doldurun (dosya yoksa `.env.example` dosyasını kopyalayıp adını `.env` yapın):

```
DATABASE_URL="Neon'dan kopyaladığınız adres"
ADMIN_SECRET="yönetim paneli için en az 16 karakterlik, başka yerde kullanmadığınız bir şifre"
SITE_URL=""
```

`KVKK_...` satırlarını şimdilik boş bırakın. Boşken "Beni arayın" formu görünmez, ziyaretçi AR Danışmanlık'a yönlendirilir.

## 3. Veritabanını doldurma

```
npm install
npm run yayin:kur
```

Bir iki dakika sürer. Sonunda "192 yeni" ve "Tamam." yazar.

## 4. Siteyi yükleme

```
npx netlify-cli login
npx netlify-cli sites:create
npx netlify-cli env:import .env
npx netlify-cli build
npx netlify-cli deploy --prod
```

- `login` tarayıcıda Netlify girişini açar.
- `sites:create` bir ad sorar. Örneğin `ardes-destek` yazarsanız adres `https://ardes-destek.netlify.app` olur.
- Son komut sitenin adresini yazar. Bu adresi herkese gönderebilirsiniz.

Hata çıkarsa ekrandaki yazıyı kopyalayın, ancak veritabanı adresini ve şifreleri silin.

## 5. Açılınca kontrol edin

- Ana sayfada formu baştan sona doldurun, sonuç listesi gelmeli.
- `/admin` adresi giriş sayfası açmalı, `ADMIN_SECRET` ile girilmeli.
- `/firmalar` adresi şifresiz açılmamalı.

## Kendi alan adınız

Netlify panelinde **Domain management** bölümünden ekleyin. Sonra `.env` içindeki `SITE_URL` satırına `https://` ile başlayan adresi yazıp 4. adımdaki son üç komutu tekrar çalıştırın.

## Sonradan güncelleme

Yeni dosyaları koyduktan sonra (`.env` dosyanızı silmeden): `npm install`, `npm run yayin:kur`, `npx netlify-cli build`, `npx netlify-cli deploy --prod`.

## "Beni arayın" formunu açmadan önce

Form ad ve telefon toplar. Veritabanı yurt dışında (Frankfurt) olduğu için KVKK'nın yurt dışına aktarım kuralları da geçerlidir. Sitedeki metinde bu aktarım yazmıyor. Formu açmadan önce metni bir hukukçuya gösterin.
