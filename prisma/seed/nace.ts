/**
 * NACE Rev.2 sınıfları (4 haneli). Bütün destek kuralları en fazla bu ayrıntıya bakar.
 * Kullanıcı vergi levhasındaki 6 haneli kodu yazarsa ilk 4 hanesiyle bulunur (bkz. modules/company/nace.ts).
 * Biçim: "kod ad" ya da "kod ad # aramada işe yarayan başka sözcükler"
 */
const SECTIONS: [letter: string, title: string, from: number, to: number][] = [
  ["A", "Tarım, ormancılık ve balıkçılık", 1, 3],
  ["B", "Madencilik ve taş ocakçılığı", 5, 9],
  ["C", "İmalat", 10, 33],
  ["D", "Elektrik, gaz, buhar ve iklimlendirme üretimi ve dağıtımı", 35, 35],
  ["E", "Su temini; kanalizasyon, atık yönetimi ve iyileştirme", 36, 39],
  ["F", "İnşaat", 41, 43],
  ["G", "Toptan ve perakende ticaret; motorlu kara taşıtlarının onarımı", 45, 47],
  ["H", "Ulaştırma ve depolama", 49, 53],
  ["I", "Konaklama ve yiyecek hizmeti faaliyetleri", 55, 56],
  ["J", "Bilgi ve iletişim", 58, 63],
  ["K", "Finans ve sigorta faaliyetleri", 64, 66],
  ["L", "Gayrimenkul faaliyetleri", 68, 68],
  ["M", "Mesleki, bilimsel ve teknik faaliyetler", 69, 75],
  ["N", "İdari ve destek hizmet faaliyetleri", 77, 82],
  ["P", "Eğitim", 85, 85],
  ["Q", "İnsan sağlığı ve sosyal hizmet faaliyetleri", 86, 88],
  ["R", "Kültür, sanat, eğlence, dinlence ve spor", 90, 93],
  ["S", "Diğer hizmet faaliyetleri", 94, 96],
];

const CLASSES = `
01.11 Tahıl, baklagil ve yağlı tohum yetiştirme # buğday arpa mısır ayçiçeği nohut mercimek çiftçi
01.12 Çeltik yetiştirme # pirinç
01.13 Sebze, kavun-karpuz, kök ve yumru bitki yetiştirme # sera domates patates soğan şeker pancarı mantar
01.14 Şeker kamışı yetiştirme
01.15 Tütün yetiştirme
01.16 Lifli bitki yetiştirme # pamuk keten kenevir
01.19 Çiçek, yem bitkisi ve diğer tek yıllık bitki yetiştirme # yonca süs bitkisi
01.21 Üzüm yetiştirme # bağ bağcılık
01.22 Tropikal ve subtropikal meyve yetiştirme # muz kivi avokado
01.23 Turunçgil yetiştirme # portakal limon mandalina
01.24 Yumuşak ve sert çekirdekli meyve yetiştirme # elma armut kiraz kayısı şeftali
01.25 Çilek, fındık, ceviz ve diğer meyve yetiştirme # antep fıstığı badem
01.26 Zeytin ve yağlı meyve yetiştirme
01.27 Çay ve içecek bitkileri yetiştirme
01.28 Baharat, tıbbi ve aromatik bitki yetiştirme # lavanta kekik gül
01.29 Diğer çok yıllık bitki yetiştirme
01.30 Fide ve fidan üretimi # fidanlık
01.41 Süt sığırcılığı # inek süt çiftliği
01.42 Besi sığırı ve manda yetiştiriciliği # besicilik dana
01.43 At ve eşek yetiştiriciliği
01.44 Deve yetiştiriciliği
01.45 Koyun ve keçi yetiştiriciliği # küçükbaş
01.46 Domuz yetiştiriciliği
01.47 Kümes hayvanı yetiştiriciliği ve yumurta # tavuk hindi piliç
01.49 Arıcılık ve diğer hayvan yetiştiriciliği # bal ipek böceği
01.50 Bitkisel ve hayvansal karma çiftçilik
01.61 Bitkisel üretime destek hizmetleri # ilaçlama biçerdöver sulama
01.62 Hayvancılığa destek hizmetleri
01.63 Hasat sonrası ürün hazırlama # çırçırlama kurutma ayıklama
01.64 Tohum işleme
01.70 Avcılık ve ilgili hizmetler
02.10 Orman yetiştirme # silvikültür ağaçlandırma
02.20 Tomrukçuluk
02.30 Yabani orman ürünü toplama
02.40 Ormancılığa destek hizmetleri
03.11 Deniz balıkçılığı
03.12 Tatlı su balıkçılığı
03.21 Deniz ürünleri yetiştiriciliği # çipura levrek balık çiftliği
03.22 Tatlı su ürünleri yetiştiriciliği # alabalık balık çiftliği
05.10 Taş kömürü madenciliği
05.20 Linyit madenciliği # kömür
06.10 Ham petrol çıkarımı
06.20 Doğal gaz çıkarımı
07.10 Demir cevheri madenciliği
07.21 Uranyum ve toryum madenciliği
07.29 Diğer metal cevheri madenciliği # bakır krom altın çinko
08.11 Mermer, süs ve yapı taşı ocakçılığı # traverten granit kireç taşı
08.12 Kum, çakıl ve kil ocakçılığı # kaolin
08.91 Kimyasal ve gübre madenciliği # bor
08.92 Turba çıkarımı
08.93 Tuz çıkarımı
08.99 Diğer madencilik # feldspat kuvars
09.10 Petrol ve gaz çıkarımına destek hizmetleri # sondaj
09.90 Madenciliğe destek hizmetleri # sondaj maden arama
10.11 Et işleme ve saklama # mezbaha kesimhane
10.12 Kümes hayvanı eti işleme # tavuk
10.13 Et ürünleri imalatı # sucuk salam sosis pastırma
10.20 Balık ve su ürünleri işleme # konserve
10.31 Patates işleme # cips
10.32 Meyve ve sebze suyu imalatı
10.39 Meyve ve sebze işleme # salça turşu konserve kuru meyve reçel
10.41 Sıvı ve katı yağ imalatı # zeytinyağı ayçiçek yağı
10.42 Margarin imalatı
10.51 Süt ürünleri ve peynir imalatı # süthane mandıra yoğurt
10.52 Dondurma imalatı
10.61 Un ve öğütülmüş tahıl ürünleri imalatı # değirmen bulgur pirinç
10.62 Nişasta imalatı
10.71 Ekmek, pasta ve taze unlu mamul imalatı # fırın pastane simit
10.72 Bisküvi, peksimet ve dayanıklı unlu mamul imalatı # kraker kek
10.73 Makarna ve erişte imalatı
10.81 Şeker imalatı
10.82 Çikolata ve şekerleme imalatı # lokum helva
10.83 Çay ve kahve işleme
10.84 Baharat, sos ve sirke imalatı
10.85 Hazır yemek imalatı # catering
10.86 Bebek maması ve diyet gıda imalatı
10.89 Diğer gıda imalatı # gıda takviyesi maya hazır çorba
10.91 Çiftlik hayvanı yemi imalatı # yem fabrikası
10.92 Ev hayvanı maması imalatı
11.01 Damıtılmış alkollü içecek imalatı # rakı
11.02 Şarap imalatı
11.03 Elma şarabı ve meyve şarabı imalatı
11.04 Vermut imalatı
11.05 Bira imalatı
11.06 Malt imalatı
11.07 Alkolsüz içecek ve su üretimi # maden suyu gazoz meşrubat
12.00 Tütün ürünleri imalatı # sigara
13.10 İplik üretimi # iplikhane tekstil
13.20 Dokuma kumaş imalatı # tekstil
13.30 Tekstil terbiyesi # boya apre baskı
13.91 Örme kumaş imalatı # tekstil
13.92 Ev tekstili ve hazır tekstil ürünü imalatı # perde nevresim havlu çuval
13.93 Halı ve kilim imalatı
13.94 Halat, sicim ve ağ imalatı
13.95 Dokusuz kumaş imalatı # nonwoven
13.96 Teknik tekstil imalatı # endüstriyel tekstil
13.99 Diğer tekstil imalatı # dantel nakış
14.11 Deri giyim imalatı
14.12 İş giysisi imalatı # iş elbisesi
14.13 Dış giyim imalatı # konfeksiyon hazır giyim atölye
14.14 İç giyim ve tişört imalatı # konfeksiyon pijama gömlek
14.19 Diğer giyim ve aksesuar imalatı # bebek giysisi spor giyim eldiven
14.20 Kürk ürünleri imalatı
14.31 Çorap imalatı
14.39 Triko ve örme giyim imalatı # kazak
15.11 Deri tabaklama ve işleme
15.12 Çanta, saraciye ve deri eşya imalatı # cüzdan kemer bavul
15.20 Ayakkabı ve terlik imalatı
16.10 Kereste ve ahşap biçme
16.21 Kaplama, kontrplak, MDF ve sunta imalatı
16.22 Parke imalatı
16.23 Ahşap kapı, pencere ve doğrama imalatı # marangoz
16.24 Ahşap palet ve ambalaj imalatı # kasa
16.29 Diğer ahşap, mantar ve hasır ürün imalatı
17.11 Kağıt hamuru imalatı
17.12 Kağıt ve karton imalatı
17.21 Oluklu mukavva, koli ve kağıt ambalaj imalatı # kutu
17.22 Temizlik kağıdı, bebek bezi ve hijyen ürünü imalatı # peçete ıslak mendil
17.23 Kağıt kırtasiye imalatı # defter zarf
17.24 Duvar kağıdı imalatı
17.29 Diğer kağıt ürünleri imalatı # etiket
18.11 Gazete basımı # matbaa
18.12 Matbaacılık # baskı katalog broşür ofset
18.13 Baskı öncesi hizmetler
18.14 Ciltçilik
18.20 Kayıtlı medyanın çoğaltılması
19.10 Kok kömürü ürünleri imalatı
19.20 Petrol ürünleri ve briket imalatı # madeni yağ
20.11 Sanayi gazı imalatı # oksijen
20.12 Boya maddesi ve pigment imalatı
20.13 İnorganik kimyasal imalatı
20.14 Organik kimyasal imalatı # biyoyakıt etanol
20.15 Gübre imalatı
20.16 Plastik hammadde imalatı # polimer masterbatch
20.17 Sentetik kauçuk imalatı
20.20 Tarım ilacı imalatı # pestisit dezenfektan
20.30 Boya, vernik ve macun imalatı # inşaat boyası
20.41 Sabun, deterjan ve temizlik ürünü imalatı
20.42 Parfüm ve kozmetik imalatı # krem şampuan
20.51 Patlayıcı madde imalatı # havai fişek
20.52 Tutkal ve yapıştırıcı imalatı
20.53 Uçucu yağ imalatı # gül yağı
20.59 Diğer kimyasal ürün imalatı # yapı kimyasalı
20.60 Suni ve sentetik elyaf imalatı
21.10 İlaç hammaddesi imalatı
21.20 İlaç imalatı # eczacılık serum aşı
22.11 Lastik imalatı ve kaplama
22.19 Diğer kauçuk ürün imalatı # conta hortum
22.21 Plastik levha, boru ve profil imalatı # pvc
22.22 Plastik ambalaj imalatı # poşet şişe kapak
22.23 Plastik inşaat malzemesi imalatı # pvc pencere su deposu
22.29 Diğer plastik ürün imalatı # plastik enjeksiyon kalıp
23.11 Düz cam imalatı
23.12 Cam işleme # temperli cam ayna
23.13 Cam eşya ve şişe imalatı
23.14 Cam elyafı imalatı
23.19 Diğer cam ürün imalatı
23.20 Ateşe dayanıklı ürün imalatı # refrakter
23.31 Seramik karo ve kaplama imalatı # fayans
23.32 Tuğla ve kiremit imalatı
23.41 Seramik ve porselen ev eşyası imalatı # çömlek
23.42 Seramik sağlık gereçleri imalatı # lavabo klozet
23.43 Seramik yalıtım malzemesi imalatı
23.44 Teknik seramik imalatı
23.49 Diğer seramik ürün imalatı
23.51 Çimento imalatı
23.52 Kireç ve alçı imalatı
23.61 Beton yapı elemanı imalatı # parke taşı prefabrik
23.62 Alçı ürünleri imalatı # alçıpan
23.63 Hazır beton imalatı
23.64 Toz harç imalatı # sıva
23.65 Lifli çimento ürünleri imalatı
23.69 Diğer beton ürün imalatı
23.70 Mermer ve doğal taş işleme # granit kesme mutfak tezgahı
23.91 Zımpara ve aşındırıcı ürün imalatı
23.99 Diğer mineral ürün imalatı # asfalt yalıtım
24.10 Demir-çelik üretimi
24.20 Çelik boru imalatı
24.31 Barların soğuk çekilmesi
24.32 Dar şeritlerin soğuk haddelenmesi
24.33 Soğuk şekillendirme
24.34 Tel çekme
24.41 Değerli metal üretimi # altın gümüş rafineri
24.42 Alüminyum üretimi # ekstrüzyon profil
24.43 Kurşun, çinko ve kalay üretimi
24.44 Bakır üretimi
24.45 Diğer demir dışı metal üretimi
24.46 Nükleer yakıt işleme
24.51 Demir döküm # dökümhane
24.52 Çelik döküm # dökümhane
24.53 Hafif metal döküm # alüminyum döküm
24.54 Diğer metal döküm # pirinç bakır döküm
25.11 Metal yapı ve çelik konstrüksiyon imalatı
25.12 Metal kapı ve pencere imalatı # çelik kapı alüminyum doğrama
25.21 Radyatör ve kazan imalatı # kombi
25.29 Metal tank ve depo imalatı
25.30 Buhar jeneratörü imalatı
25.40 Silah ve mühimmat imalatı # savunma
25.50 Metal dövme, presleme ve sac şekillendirme
25.61 Metal kaplama ve yüzey işlem # galvaniz krom toz boya ısıl işlem
25.62 Metallerin makinede işlenmesi # torna freze cnc talaşlı imalat tornacı
25.71 Çatal, bıçak ve kesici imalatı
25.72 Kilit ve menteşe imalatı
25.73 El aleti, kalıp ve takım imalatı # kalıpçı
25.91 Metal varil imalatı
25.92 Metal hafif ambalaj imalatı # teneke konserve kutusu
25.93 Tel ürünler, zincir ve yay imalatı # çivi
25.94 Cıvata, vida ve bağlantı elemanı imalatı
25.99 Diğer metal ürün imalatı # mutfak eşyası tencere
26.11 Elektronik parça imalatı # çip
26.12 Elektronik kart imalatı # pcb
26.20 Bilgisayar ve çevre birimi imalatı
26.30 İletişim ekipmanı imalatı # telefon anten
26.40 Tüketici elektroniği imalatı # televizyon hoparlör
26.51 Ölçme, test ve seyrüsefer aleti imalatı # sayaç sensör
26.52 Saat imalatı
26.60 Elektronik tıbbi cihaz imalatı # röntgen
26.70 Optik alet ve fotoğraf ekipmanı imalatı
26.80 Manyetik ve optik medya imalatı
27.11 Elektrik motoru, jeneratör ve trafo imalatı
27.12 Elektrik panosu ve kontrol cihazı imalatı
27.20 Pil ve akü imalatı # batarya
27.31 Fiber optik kablo imalatı
27.32 Elektrik kablosu imalatı
27.33 Priz, anahtar ve kablolama gereci imalatı
27.40 Aydınlatma ekipmanı imalatı # lamba led avize
27.51 Elektrikli ev aleti imalatı # beyaz eşya
27.52 Elektriksiz ev aleti imalatı # soba ocak
27.90 Diğer elektrikli ekipman imalatı
28.11 Motor ve türbin imalatı
28.12 Hidrolik ve pnömatik ekipman imalatı
28.13 Pompa ve kompresör imalatı
28.14 Musluk ve vana imalatı
28.15 Rulman, dişli ve aktarma parçası imalatı
28.21 Fırın ve ocak imalatı # sanayi fırını
28.22 Kaldırma ve taşıma ekipmanı imalatı # vinç asansör konveyör forklift
28.23 Büro makinesi imalatı
28.24 Motorlu el aleti imalatı # matkap
28.25 Soğutma ve havalandırma ekipmanı imalatı # klima
28.29 Diğer genel amaçlı makine imalatı # ambalaj makinesi terazi filtre
28.30 Tarım makinesi imalatı # traktör pulluk
28.41 Metal işleme makinesi imalatı # takım tezgahı pres
28.49 Diğer takım tezgahı imalatı # ahşap makinesi
28.91 Metalürji makinesi imalatı
28.92 Maden ve inşaat makinesi imalatı # iş makinesi
28.93 Gıda işleme makinesi imalatı
28.94 Tekstil, giyim ve deri makinesi imalatı # dikiş makinesi
28.95 Kağıt makinesi imalatı
28.96 Plastik ve kauçuk makinesi imalatı
28.99 Diğer özel amaçlı makine imalatı # robot otomasyon matbaa makinesi
29.10 Motorlu taşıt imalatı # otomobil otobüs kamyon
29.20 Karoser, treyler ve römork imalatı # dorse
29.31 Taşıtlar için elektrik donanımı imalatı
29.32 Otomotiv yedek parça imalatı # oto yan sanayi
30.11 Gemi inşası # tersane
30.12 Yat ve tekne imalatı
30.20 Demir yolu aracı imalatı
30.30 Hava ve uzay aracı imalatı # uçak drone iha
30.40 Askeri savaş aracı imalatı
30.91 Motosiklet imalatı
30.92 Bisiklet ve tekerlekli sandalye imalatı
30.99 Diğer ulaşım aracı imalatı
31.01 Büro ve mağaza mobilyası imalatı # ofis mobilyası
31.02 Mutfak mobilyası imalatı # mutfak dolabı
31.03 Yatak imalatı
31.09 Diğer mobilya imalatı # koltuk masa sandalye marangoz
32.11 Madeni para basımı
32.12 Mücevher ve kuyum imalatı # takı altın
32.13 İmitasyon takı imalatı # bijuteri
32.20 Müzik aleti imalatı
32.30 Spor malzemesi imalatı
32.40 Oyun ve oyuncak imalatı
32.50 Tıbbi ve dişçilik araç-gereci imalatı # medikal protez diş laboratuvarı
32.91 Süpürge ve fırça imalatı
32.99 Diğer imalat # maske baret kalem mum
33.11 Metal ürün onarımı
33.12 Makine onarımı # bakım servis
33.13 Elektronik ve optik ekipman onarımı
33.14 Elektrikli ekipman onarımı # bobinaj
33.15 Gemi ve tekne onarımı
33.16 Hava aracı onarımı
33.17 Diğer ulaşım aracı onarımı # vagon
33.19 Diğer ekipman onarımı
33.20 Sanayi makinesi kurulumu # montaj
35.11 Elektrik üretimi # güneş ges rüzgar res santral
35.12 Elektrik iletimi
35.13 Elektrik dağıtımı
35.14 Elektrik ticareti # şarj istasyonu
35.21 Gaz üretimi # biyogaz
35.22 Gaz dağıtımı # doğal gaz
35.23 Gaz ticareti
35.30 Buhar ve iklimlendirme temini # ısıtma
36.00 Su toplama, arıtma ve dağıtma
37.00 Kanalizasyon ve atık su
38.11 Tehlikesiz atık toplama # hurda çöp
38.12 Tehlikeli atık toplama
38.21 Tehlikesiz atık bertarafı # kompost
38.22 Tehlikeli atık bertarafı
38.31 Hurda sökümü # araç söküm
38.32 Geri dönüşüm # atık geri kazanım plastik kağıt metal
39.00 Çevre temizleme ve iyileştirme
41.10 İnşaat projesi geliştirme # müteahhit
41.20 Bina inşaatı # konut müteahhit
42.11 Yol inşaatı # asfalt
42.12 Demir yolu ve metro inşaatı
42.13 Köprü ve tünel inşaatı
42.21 Su, kanalizasyon ve boru hattı inşaatı
42.22 Elektrik ve telekom hattı inşaatı
42.91 Su yapıları inşaatı # baraj liman
42.99 Diğer altyapı inşaatı
43.11 Yıkım işleri
43.12 Hafriyat ve şantiye hazırlığı # kazı
43.13 Test sondajı # zemin etüdü
43.21 Elektrik tesisatı # elektrikçi
43.22 Sıhhi, ısıtma ve klima tesisatı # tesisatçı doğal gaz kombi
43.29 Yalıtım, asansör ve diğer tesisat # izolasyon mantolama
43.31 Sıva işleri # alçı
43.32 Doğrama montajı # kapı pencere mutfak
43.33 Yer ve duvar kaplama # fayans parke
43.34 Boya ve cam işleri # boyacı camcı
43.39 Diğer inşaat bitirme işleri
43.91 Çatı işleri
43.99 Diğer özel inşaat işleri # iskele beton kalıp
45.11 Otomobil ticareti # galeri araba
45.19 Kamyon ve diğer motorlu taşıt ticareti
45.20 Motorlu taşıt bakım ve onarımı # oto tamir servis lastikçi kaportacı oto yıkama
45.31 Oto yedek parça toptan ticareti
45.32 Oto yedek parça perakende ticareti
45.40 Motosiklet ticareti ve onarımı
46.11 Tarım ürünleri ve canlı hayvan aracılığı # komisyoncu
46.12 Yakıt, maden ve kimyasal aracılığı
46.13 Kereste ve inşaat malzemesi aracılığı
46.14 Makine ve sanayi ekipmanı aracılığı
46.15 Mobilya ve ev eşyası aracılığı
46.16 Tekstil ve giyim aracılığı
46.17 Gıda ve içecek aracılığı
46.18 Belirli malların aracılığı
46.19 Çeşitli malların aracılığı # komisyoncu ihracat ithalat
46.21 Tahıl, tohum ve yem toptan ticareti
46.22 Çiçek ve bitki toptan ticareti
46.23 Canlı hayvan toptan ticareti
46.24 Deri toptan ticareti
46.31 Meyve ve sebze toptan ticareti # hal
46.32 Et ve et ürünleri toptan ticareti
46.33 Süt ürünü, yumurta ve yağ toptan ticareti
46.34 İçecek toptan ticareti
46.35 Tütün ürünleri toptan ticareti
46.36 Şeker ve çikolata toptan ticareti
46.37 Kahve, çay ve baharat toptan ticareti
46.38 Diğer gıda toptan ticareti # balık
46.39 Karışık gıda toptan ticareti
46.41 Tekstil toptan ticareti # kumaş
46.42 Giysi ve ayakkabı toptan ticareti
46.43 Elektrikli ev aleti toptan ticareti # beyaz eşya
46.44 Porselen, cam ve temizlik ürünü toptan ticareti
46.45 Kozmetik ve parfüm toptan ticareti
46.46 İlaç ve tıbbi ürün toptan ticareti # medikal ecza deposu
46.47 Mobilya, halı ve aydınlatma toptan ticareti
46.48 Saat ve mücevher toptan ticareti
46.49 Diğer ev eşyası toptan ticareti # kırtasiye oyuncak kitap
46.51 Bilgisayar ve yazılım toptan ticareti
46.52 Elektronik ve telekom ekipmanı toptan ticareti
46.61 Tarım makinesi toptan ticareti
46.62 Takım tezgahı toptan ticareti
46.63 Maden ve inşaat makinesi toptan ticareti # iş makinesi
46.64 Tekstil makinesi toptan ticareti
46.65 Büro mobilyası toptan ticareti
46.66 Büro makinesi toptan ticareti # fotokopi yazıcı
46.69 Diğer makine toptan ticareti
46.71 Yakıt toptan ticareti # akaryakıt lpg
46.72 Maden ve metal toptan ticareti # demir çelik
46.73 İnşaat malzemesi toptan ticareti # kereste boya seramik
46.74 Hırdavat ve tesisat malzemesi toptan ticareti
46.75 Kimyasal toptan ticareti # gübre
46.76 Diğer ara malı toptan ticareti # plastik hammadde kağıt
46.77 Hurda ve atık toptan ticareti
46.90 Çeşitli malların toptan ticareti # dış ticaret ihracat ithalat
47.11 Market ve bakkal # süpermarket
47.19 Büyük mağaza ve çok ürünlü perakende
47.21 Manav # meyve sebze
47.22 Kasap # et
47.23 Balıkçı
47.24 Ekmek, pasta ve şekerleme perakendesi
47.25 İçecek perakendesi
47.26 Tütün ürünleri perakendesi # tekel bayi
47.29 Diğer gıda perakendesi # kuruyemiş şarküteri aktar
47.30 Akaryakıt istasyonu # benzin petrol lpg
47.41 Bilgisayar ve yazılım mağazası
47.42 Cep telefonu ve telekom mağazası
47.43 Ses ve görüntü cihazı mağazası
47.51 Kumaş ve tekstil mağazası # tuhafiye
47.52 Hırdavat, boya ve yapı malzemesi mağazası # nalbur
47.53 Halı ve perde mağazası
47.54 Beyaz eşya ve elektrikli ev aleti mağazası
47.59 Mobilya, aydınlatma ve züccaciye mağazası
47.61 Kitapçı
47.62 Kırtasiye ve gazete mağazası
47.63 Müzik ve video mağazası
47.64 Spor malzemesi ve bisiklet mağazası
47.65 Oyuncakçı
47.71 Giyim mağazası # butik
47.72 Ayakkabı ve çanta mağazası
47.73 Eczane
47.74 Medikal ve ortopedik ürün mağazası # işitme cihazı
47.75 Kozmetik mağazası # parfümeri
47.76 Çiçekçi, evcil hayvan ve gübre mağazası # petshop
47.77 Kuyumcu ve saatçi
47.78 Diğer yeni ürün mağazası # optik gözlükçü hediyelik yangın güvenlik
47.79 İkinci el eşya mağazası # antika
47.81 Pazar tezgahında gıda satışı
47.82 Pazar tezgahında giyim satışı
47.89 Pazar tezgahında diğer satış
47.91 İnternetten perakende satış # e-ticaret online pazaryeri
47.99 Diğer mağazasız perakende # doğrudan satış otomat
49.10 Demir yolu yolcu taşımacılığı
49.20 Demir yolu yük taşımacılığı
49.31 Şehir içi yolcu taşımacılığı # minibüs dolmuş belediye
49.32 Taksi
49.39 Diğer kara yolu yolcu taşımacılığı # servis şehirler arası otobüs
49.41 Kara yolu yük taşımacılığı # nakliye kamyon tır
49.42 Evden eve taşımacılık # nakliyat
49.50 Boru hattı taşımacılığı
50.10 Deniz yolcu taşımacılığı # feribot
50.20 Deniz yük taşımacılığı # armatör
50.30 İç su yolcu taşımacılığı
50.40 İç su yük taşımacılığı
51.10 Hava yolu yolcu taşımacılığı
51.21 Hava yolu yük taşımacılığı # kargo
51.22 Uzay taşımacılığı
52.10 Depolama ve antrepo # ambar soğuk hava deposu
52.21 Kara taşımacılığına destek # otopark terminal çekici
52.22 Su yolu taşımacılığına destek # liman
52.23 Hava yolu taşımacılığına destek # yer hizmeti
52.24 Kargo elleçleme # yükleme boşaltma
52.29 Lojistik ve gümrük hizmetleri # gümrük müşaviri taşıma organizatörü
53.10 Posta hizmeti
53.20 Kurye ve kargo dağıtımı # motokurye
55.10 Otel ve konaklama tesisi # pansiyon butik otel tatil köyü
55.20 Kısa süreli tatil konaklaması # apart bungalov
55.30 Kamp ve karavan alanı
55.90 Yurt ve diğer konaklama # öğrenci yurdu
56.10 Lokanta ve yemek servisi # restoran kebapçı pide paket
56.21 Etkinlik yemeği # catering düğün
56.29 Toplu yemek hizmeti # yemekhane catering
56.30 Kafe, kahvehane ve bar # kafeterya çay ocağı
58.11 Kitap yayımı # yayınevi
58.12 Rehber ve adres listesi yayımı
58.13 Gazete yayımı
58.14 Dergi yayımı
58.19 Diğer yayıncılık
58.21 Bilgisayar oyunu yayımlama # oyun stüdyosu
58.29 Paket yazılım yayımlama # yazılım saas
59.11 Film, video ve televizyon programı yapımı # prodüksiyon dizi
59.12 Film ve video çekim sonrası işlemler # kurgu animasyon
59.13 Film ve video dağıtımı
59.14 Sinema salonu
59.20 Ses kaydı ve müzik yayımcılığı # stüdyo
60.10 Radyo yayıncılığı
60.20 Televizyon yayıncılığı
61.10 Kablolu telekomünikasyon # internet servis sağlayıcı
61.20 Kablosuz telekomünikasyon # gsm
61.30 Uydu telekomünikasyonu
61.90 Diğer telekomünikasyon # internet kafe voip
62.01 Yazılım geliştirme # bilgisayar programlama mobil uygulama web
62.02 Bilişim danışmanlığı
62.03 Bilgisayar tesisi yönetimi # sistem yönetimi
62.09 Diğer bilgi teknolojisi hizmetleri # bilgisayar kurulum
63.11 Veri merkezi ve barındırma # hosting bulut
63.12 İnternet portalı işletme # web sitesi
63.91 Haber ajansı
63.99 Diğer bilgi hizmetleri
64.11 Merkez bankacılığı
64.19 Bankacılık
64.20 Holding şirketi
64.30 Yatırım fonu ve benzeri kuruluş
64.91 Finansal kiralama # leasing
64.92 Diğer kredi hizmetleri # faktoring
64.99 Diğer finansal hizmetler
65.11 Hayat sigortası
65.12 Hayat dışı sigorta
65.20 Reasürans
65.30 Emeklilik fonu
66.11 Finansal piyasa yönetimi
66.12 Menkul kıymet aracılığı # borsa
66.19 Finansal hizmetlere destek # döviz bürosu
66.21 Risk ve hasar değerlendirme # eksper
66.22 Sigorta acenteliği # sigortacı
66.29 Diğer sigorta destek hizmetleri
66.30 Fon yönetimi
68.10 Gayrimenkul alım satımı
68.20 Gayrimenkul kiralama ve işletme
68.31 Emlakçılık # gayrimenkul acentesi
68.32 Site ve bina yönetimi
69.10 Hukuk bürosu # avukat noter
69.20 Muhasebe ve mali müşavirlik # smmm
70.10 İdare merkezi faaliyeti
70.21 Halkla ilişkiler danışmanlığı
70.22 İşletme ve yönetim danışmanlığı
71.11 Mimarlık # mimar şehir plancısı peyzaj
71.12 Mühendislik ve teknik danışmanlık # mühendis harita proje
71.20 Teknik test ve analiz # laboratuvar araç muayene
72.11 Biyoteknoloji Ar-Ge
72.19 Doğa bilimleri ve mühendislik Ar-Ge
72.20 Sosyal bilimler Ar-Ge
73.11 Reklam ajansı # dijital pazarlama tabela
73.12 Reklam yeri satışı
73.20 Pazar araştırması # anket
74.10 Tasarım # grafik iç mimar moda endüstriyel
74.20 Fotoğrafçılık
74.30 Tercüme # çeviri
74.90 Diğer mesleki ve teknik hizmetler # iş güvenliği osgb
75.00 Veteriner hizmetleri
77.11 Araç kiralama # rent a car
77.12 Kamyon kiralama
77.21 Spor ve eğlence malzemesi kiralama
77.22 Video ve disk kiralama
77.29 Diğer ev eşyası kiralama # gelinlik
77.31 Tarım makinesi kiralama
77.32 İnşaat makinesi kiralama # iş makinesi vinç
77.33 Büro makinesi kiralama
77.34 Su taşıtı kiralama
77.35 Hava taşıtı kiralama
77.39 Diğer makine kiralama # jeneratör
77.40 Lisans ve marka kiralama # franchise
78.10 İşe yerleştirme # özel istihdam bürosu
78.20 Geçici işçi temini
78.30 Diğer insan kaynağı temini
79.11 Seyahat acentesi # turizm
79.12 Tur operatörü # turizm
79.90 Rezervasyon ve turist rehberliği
80.10 Özel güvenlik
80.20 Güvenlik sistemi hizmetleri # alarm kamera
80.30 Dedektiflik
81.10 Tesis destek hizmetleri # apartman görevlisi
81.21 Bina temizliği
81.22 Sanayi ve dış cephe temizliği
81.29 Diğer temizlik # ilaçlama
81.30 Peyzaj ve bahçe bakımı
82.11 Büro yönetim hizmeti # sanal ofis
82.19 Fotokopi ve sekreterlik
82.20 Çağrı merkezi
82.30 Fuar ve kongre organizasyonu
82.91 Tahsilat ve kredi kayıt büroları
82.92 Paketleme hizmeti # fason ambalaj
82.99 Diğer iş destek hizmetleri
85.10 Okul öncesi eğitim # anaokulu
85.20 İlkokul ve ortaokul
85.31 Lise
85.32 Mesleki ve teknik lise
85.41 Lise sonrası eğitim
85.42 Yükseköğretim # üniversite
85.51 Spor eğitimi # yüzme kursu
85.52 Sanat eğitimi # müzik dans resim kursu
85.53 Sürücü kursu
85.59 Diğer kurs ve eğitim # dil kursu bilgisayar kursu
85.60 Eğitime destek hizmetleri
86.10 Hastane
86.21 Aile hekimi ve genel pratisyen muayenehanesi # doktor
86.22 Uzman hekim muayenehanesi # doktor klinik
86.23 Diş hekimliği # dişçi ağız diş sağlığı
86.90 Diğer sağlık hizmetleri # fizyoterapi laboratuvar ambulans psikolog diyetisyen
87.10 Hemşireli yatılı bakım
87.20 Zihinsel engelli yatılı bakım
87.30 Yaşlı ve engelli yatılı bakım # huzurevi
87.90 Diğer yatılı bakım
88.10 Yaşlı ve engelli gündüz bakımı
88.91 Kreş ve çocuk gündüz bakımı
88.99 Diğer sosyal hizmetler
90.01 Gösteri sanatları # tiyatro konser
90.02 Gösteri sanatlarına destek # sahne ses ışık
90.03 Sanatsal yaratıcılık # ressam yazar heykel
90.04 Kültür merkezi ve salon işletme
91.01 Kütüphane ve arşiv
91.02 Müze
91.03 Tarihi alan ve bina işletme
91.04 Hayvanat ve botanik bahçesi
92.00 Kumar ve bahis # ganyan bayi iddaa
93.11 Spor tesisi işletme # halı saha
93.12 Spor kulübü
93.13 Spor salonu # fitness gym pilates
93.19 Diğer spor faaliyetleri
93.21 Lunapark ve tema parkı
93.29 Diğer eğlence hizmetleri # plaj bilardo oyun salonu
94.11 İşveren kuruluşu
94.12 Meslek kuruluşu
94.20 Sendika
94.91 Dini kuruluş
94.92 Siyasi kuruluş
94.99 Dernek ve diğer üye kuruluşları
95.11 Bilgisayar onarımı
95.12 İletişim cihazı onarımı # telefon tamiri
95.21 Tüketici elektroniği onarımı # televizyon tamiri
95.22 Ev aleti ve bahçe gereci onarımı # beyaz eşya servisi
95.23 Ayakkabı ve deri onarımı # kundura lostra
95.24 Mobilya onarımı # döşemeci
95.25 Saat ve takı onarımı
95.29 Diğer eşya onarımı # terzi anahtarcı bisiklet
96.01 Kuru temizleme ve çamaşırhane # halı yıkama
96.02 Kuaför ve güzellik salonu # berber
96.03 Cenaze hizmetleri
96.04 Hamam, sauna ve masaj # spa
96.09 Diğer kişisel hizmetler # dövme evlilik hayvan bakımı
`;

export interface NaceRow {
  code: string;
  title: string;
  level: 1 | 4;
  section: string;
  keywords: string;
}

export const NACE: NaceRow[] = [
  ...SECTIONS.map(([letter, title]): NaceRow => ({ code: letter, title, level: 1, section: letter, keywords: "" })),
  ...CLASSES.trim()
    .split("\n")
    .map((line): NaceRow => {
      const [head, keywords = ""] = line.split(" # ");
      const digits = head.slice(0, 5);
      const division = Number(digits.slice(0, 2));
      const section = SECTIONS.find(([, , from, to]) => division >= from && division <= to);
      if (!section) throw new Error(`NACE bölümü bulunamadı: ${line}`);
      return { code: `${section[0]}.${digits}`, title: head.slice(6), level: 4, section: section[0], keywords };
    }),
];
