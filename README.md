# ARDES Destek Bulucu

Şirketinizin hangi devlet desteğini, hibeyi ve teşviki alabileceğini gösteren web sitesi. Kısa bir form doldurursunuz, site 192 destek arasından yalnızca şartlarını karşıladıklarınızı listeler. Üyelik gerekmez.

**Geliştiren: Alptuğrul Eriş** (SATT)

**[Siteyi açın](https://erisalptugrul-blip.github.io/ardes-destek-bulucu/)**

![Ana sayfa](gorseller/ana.png)

## Neler yapar

- **Şirkete özel eşleştirme:** 4 adımlı form; bilgi girdikçe uymayan destekler elenir
- **192 destek:** KOSGEB, TÜBİTAK, bakanlıklar, SGK, İŞKUR, KGF, Eximbank, TKDK, kalkınma ajansları
- **Anlaşılır sonuç:** ne alırsınız, neden uygun, hangi belgeler gerekir; yazdırılır veya PDF olarak kaydedilir
- **Çağrı takvimi:** açık ve açılacak başvurular, tarihleri kendi takviminize indirme
- **İl haritası:** 81 ilin yatırım teşvik bölgesi ve ile özel destekler
- **Arama ve filtre:** kuruma, türe ve başvuru durumuna göre

| Form | Destekler |
|---|---|
| ![Form](gorseller/eslestir.png) | ![Destekler](gorseller/destekler.png) |
| **Çağrı takvimi** | **İller** |
| ![Çağrı takvimi](gorseller/takvim.png) | ![İller](gorseller/iller.png) |

Her güncellemede ne yapıldığı: **[Değişiklikler](DEGISIKLIKLER.md)**

## Teknik

Next.js, TypeScript, Tailwind CSS, Prisma ve PostgreSQL. Destek şartları koda gömülü değildir, ayrı veri dosyalarında durur; mevzuat değişince yalnızca dosya güncellenir. Kurulum, API ve yönetim paneli için [teknik kılavuza](KILAVUZ.md), yayınlama için [yayınlama rehberine](YAYINLAMA.md) bakın.

## Bilmeniz gerekenler

- Site ön değerlendirme yapar, destek kararını ilgili kurum verir.
- Bilgiler Aralık 2026'da yayımlanmış kaynaklardan derlendi, uzman onayından geçmedi. Başvurmadan önce kurumun kendi duyurusuna bakın.
- Tarih ve tutarlar kendiliğinden güncellenmez.
