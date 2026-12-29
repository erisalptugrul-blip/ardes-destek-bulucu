# Program tanımları — yazım kılavuzu

Destek programlarının tüm şartları bu klasördeki JSON dosyalarında durur. **Kodda hiçbir program şartı yoktur.**
Mevzuat değiştiğinde ilgili JSON'u düzenleyin ve şu iki komutu çalıştırın:

```bash
npm run programs:validate   # biçim + veritabanına karşı anlam kontrolü, hiçbir şey yazmaz
npm run programs:import     # değişen programlar için yeni kural seti versiyonu yayınlar
npm test                    # mevzuat testleri (src/modules/programs/definition/__tests__)
```

- İçerik değişmediyse yeni versiyon açılmaz.
- Değiştiyse eski versiyon `RETIRED` olur, yenisi `PUBLISHED` olur. Eski eşleştirme sonuçları kendi versiyonlarına bağlı kalır.
- VS Code, `$schema` satırı sayesinde alanları ve operatörleri otomatik tamamlar.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `programs/*.json` | Destek programları (her dosya bir program) |
| `facts.json` | Kurallarda kullanılabilecek alanlar ve her alanda izin verilen operatörler. `extra.` önekli alanlar firma formunda otomatik görünür. |
| `reference-lists.json` | Adlandırılmış listeler (örn. teşvik edilen yatırım konuları). `in_list` / `not_in_list` ile kullanılır. |
| `documents.json` | Belge kataloğu |
| `institutions.json` | Kurumlar |
| `program-definition.schema.json` | Otomatik üretilir (`npm run programs:schema`) |

## Kural

```json
{
  "type": "rule",
  "fact": "company.age_years",
  "operator": "lte",
  "value": 3,
  "severity": "blocking",
  "label": "Kuruluştan itibaren en fazla 3 yıl",
  "messages": {
    "fail": "İş Geliştirme Desteğine kuruluş tarihinden itibaren 3 yıl içinde başvurulabilir.",
    "unknown": "Kuruluş tarihi girilmemiş."
  },
  "hint": "Teknogirişim sertifikası olan işletmeler bu şarttan muaftır.",
  "ref": "Yönerge m.5/6"
}
```

| Alan | Açıklama |
|---|---|
| `severity` | `blocking`: sağlanmazsa **Uygun değil** · `fixable`: sağlanmazsa **Kısmen uygun** · `scoring`: sadece sıralamayı etkiler |
| `messages.fail` | Şart sağlanmadığında kullanıcıya gösterilen metin (scoring dışında zorunlu) |
| `messages.unknown` | Bilgi eksik olduğunda gösterilen metin |
| `hint` | Eksik şartın nasıl tamamlanacağı |
| `ref` | Mevzuattaki dayanak (madde/fıkra) |

## Operatörler

| Operatör | Değer | Örnek |
|---|---|---|
| `eq`, `neq` | tekil | `"value": "ANONIM"` |
| `in`, `not_in` | dizi | `"value": ["LIMITED", "ANONIM"]` |
| `gt`, `gte`, `lt`, `lte` | sayı | `"value": 50` |
| `between` | `[alt, üst]` (dahil) | `"value": [10, 249]` |
| `is_true`, `is_false`, `exists` | — | |
| `nace_prefix_in`, `nace_prefix_not_in` | NACE önekleri | `"value": ["C", "J.62"]` |
| `in_list`, `not_in_list` | liste kodu | `"value": "TESVIK_KONULARI"` |

Bir alanda hangi operatörün kullanılabileceği `facts.json`'daki `operators` listesiyle sınırlıdır. Uymayan tanımı içe aktarıcı reddeder.

## Gruplar (VE / VEYA)

```json
{
  "type": "group", "logic": "any", "severity": "blocking",
  "label": "Bölgeye göre asgari sabit yatırım tutarı",
  "messages": { "fail": "…", "unknown": "…" },
  "items": [
    { "type": "group", "logic": "all", "items": [ …1-2. bölge ve ≥12 milyon… ] },
    { "type": "group", "logic": "all", "items": [ …3-6. bölge ve ≥6 milyon… ] }
  ]
}
```

- Kök grup her zaman `"logic": "all"` olur.
- `any` gruplarında grup mesajı zorunludur.
- `any` içindeki kuralların kendi severity değerleri dikkate alınmaz; grubun severity değeri geçerlidir.

## Destek kalemleri

| `calc` | Hesap |
|---|---|
| `fixed` | `max` tutarı |
| `rate` | `base` × `rate` |
| `rate_capped` | min(`base` × `rate`, `max`) |
| `info_only` | Tutar yok, sadece bilgi (KDV istisnası gibi) |

- `when`: kalemin bu firmaya uygulanma koşulu (örn. sadece 6. bölge).
- `modifiers`: koşullu artış, örneğin `{ "when": {…}, "addRate": 0.1, "addMax": 250000 }`.
- Koşullar tek bir `{ "fact", "operator", "value" }` ya da `{ "all": [...] }` / `{ "any": [...] }` olabilir.
- Durumu bilinmeyen artışlar tahmini tutarın alt sınırına eklenmez, üst sınırına eklenir.

## Yeni bir şart türü gerekiyorsa

Örneğin "girişimci engelli mi?" gibi yeni bir bilgi gerekiyorsa:

1. `facts.json`'a `extra.<ad>` anahtarlı, `"showInForm": true` olan bir alan ekleyin.
2. `npm run db:seed` çalıştırın (canlı ortamda ilgili satırı ekleyin).
3. Alan firma formunun "Programlara özel bilgiler" bölümünde otomatik görünür ve kurallarda kullanılabilir.

**Kod değişikliği gerekmez.**

## Doğrulama

`verifiedAt` alanını, programı resmi kaynaklardan kontrol eden uzman doldurur. Dolu olduğunda arayüzdeki "Doğrulanmadı" rozeti kalkar.
