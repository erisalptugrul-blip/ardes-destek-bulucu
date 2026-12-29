# Proje notları

**Geliştiren: Alptuğrul Eriş** (SATT)

ARDES Destek Bulucu, şirketlerin hangi devlet desteğini, hibeyi ve teşviki alabileceğini gösteren bir web sitesidir. Ziyaretçi kısa bir form doldurur, site yalnızca şartlarını karşıladığı destekleri listeler.

## Neler yaptık

### Destek verisi
- KOSGEB, TÜBİTAK, bakanlıklar, SGK, İŞKUR, KGF, Eximbank, TKDK, kalkınma ajansları ve diğer kurumlardan **192 destek** ekledik.
- Her desteğin şartı, tutarı, başvuru dönemi, belgeleri ve kaynağı ayrı bir dosyada durur (`prisma/data/programs`).
- 81 ilin yatırım teşvik bölgesini ve aramalı faaliyet kodu listesini ekledik.

### Eşleştirme
- Şirketin bilgilerini her desteğin şartlarıyla karşılaştıran bir kural motoru yazdık. Her şart için "karşılıyor", "karşılamıyor" ya da "bilgi eksik" sonucu verir.
- Şirketin alamayacağı destekler listede gösterilmez.
- Uygun destekler tahmini tutarıyla sıralanır, eksik bilgi sonuç sayfasında yanıtlanabilir.

### Site
- **Ana sayfa:** slogan ve form. Dairedeki her nokta bir destektir, bilgi girildikçe uymayanlar söner.
- **Destekler:** arama, kurum, tür ve duruma göre filtre, sıralama, kaydetme.
- **Destek sayfası:** tutar, son gün, şartlar, belgeler, kaynaklar, benzer destekler, WhatsApp'ta paylaşma.
- **Çağrı takvimi:** açık ve açılacak çağrılar ay takviminde, takvim dosyası indirme.
- **İller:** tıklanabilir Türkiye haritası, ilin bölgesi ve o ile özel destekler.
- **Hazırlık rehberi:** çağrı açılmadan yapılacaklar.
- Sonuçları yazdırma ve PDF olarak kaydetme, telefon ve bilgisayara uygun tasarım.

### Yönetim (sunuculu sürüm)
- Şifreli yönetim paneli: destekleri ve çağrı tarihlerini düzenleme, gelen başvuruları görme.
- "Beni arayın" formu, KVKK metni ve yeni başvuruda e-posta bildirimi. Form, veri sorumlusu bilgisi girilmeden açılmaz.

## Son eklenenler (29 Aralık 2026)
- Yeni ARDES yazı logosu ve sekme simgesi
- Lacivert ve bordo tasarımın bütün sayfalarda yenilenmesi
- Türkiye haritası, ay takvimi, yeni destek listesi
- gg.aa.yyyy tarih girişi ve kısalan plan listesi
- 2027 asgari ücret desteği tutarı, süresi uzayan SGK teşvikleri, Trakya gıda desteği
- Sunucu ve veritabanı istemeyen site sürümü (`docs` klasörü)

## Bilinen eksikler
- Destek bilgileri yayımlanmış kaynaklardan derlendi, uzman onayından geçmedi. Başvurudan önce kurumun kendi duyurusuna bakılmalıdır.
- Tarih ve tutarlar kendiliğinden güncellenmez, veri dosyalarından elle yenilenir.

Site ön değerlendirme yapar. Destek kararını ilgili kurum verir.
