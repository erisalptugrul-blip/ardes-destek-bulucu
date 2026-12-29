// Referans veriler.
// Kaynaklar:
//  - Teşvik bölgeleri: 9903 sayılı Yatırımlarda Devlet Yardımları Hakkında Karar, EK-2 (RG 30.05.2025)
//  - KOBİ eşikleri: KOBİ Yönetmeliği (2023) + 07.08.2025 değişikliği (orta ölçek üst sınırı 1 milyar TL).
//    Mikro (10 milyon) ve küçük (100 milyon) sınırları 2023 metninden alındı — 2025 değişikliği sonrası teyit edin.

export const PROVINCES: [string, string][] = [
  ["01", "Adana"], ["02", "Adıyaman"], ["03", "Afyonkarahisar"], ["04", "Ağrı"], ["05", "Amasya"],
  ["06", "Ankara"], ["07", "Antalya"], ["08", "Artvin"], ["09", "Aydın"], ["10", "Balıkesir"],
  ["11", "Bilecik"], ["12", "Bingöl"], ["13", "Bitlis"], ["14", "Bolu"], ["15", "Burdur"],
  ["16", "Bursa"], ["17", "Çanakkale"], ["18", "Çankırı"], ["19", "Çorum"], ["20", "Denizli"],
  ["21", "Diyarbakır"], ["22", "Edirne"], ["23", "Elazığ"], ["24", "Erzincan"], ["25", "Erzurum"],
  ["26", "Eskişehir"], ["27", "Gaziantep"], ["28", "Giresun"], ["29", "Gümüşhane"], ["30", "Hakkâri"],
  ["31", "Hatay"], ["32", "Isparta"], ["33", "Mersin"], ["34", "İstanbul"], ["35", "İzmir"],
  ["36", "Kars"], ["37", "Kastamonu"], ["38", "Kayseri"], ["39", "Kırklareli"], ["40", "Kırşehir"],
  ["41", "Kocaeli"], ["42", "Konya"], ["43", "Kütahya"], ["44", "Malatya"], ["45", "Manisa"],
  ["46", "Kahramanmaraş"], ["47", "Mardin"], ["48", "Muğla"], ["49", "Muş"], ["50", "Nevşehir"],
  ["51", "Niğde"], ["52", "Ordu"], ["53", "Rize"], ["54", "Sakarya"], ["55", "Samsun"],
  ["56", "Siirt"], ["57", "Sinop"], ["58", "Sivas"], ["59", "Tekirdağ"], ["60", "Tokat"],
  ["61", "Trabzon"], ["62", "Tunceli"], ["63", "Şanlıurfa"], ["64", "Uşak"], ["65", "Van"],
  ["66", "Yozgat"], ["67", "Zonguldak"], ["68", "Aksaray"], ["69", "Bayburt"], ["70", "Karaman"],
  ["71", "Kırıkkale"], ["72", "Batman"], ["73", "Şırnak"], ["74", "Bartın"], ["75", "Ardahan"],
  ["76", "Iğdır"], ["77", "Yalova"], ["78", "Karabük"], ["79", "Kilis"], ["80", "Osmaniye"],
  ["81", "Düzce"],
];

/** 9903 sayılı Karar EK-2 */
export const INVESTMENT_REGIONS: Record<number, string[]> = {
  1: ["Ankara", "Antalya", "Bursa", "Eskişehir", "İstanbul", "İzmir", "Kocaeli", "Muğla"],
  2: ["Aydın", "Balıkesir", "Bolu", "Çanakkale", "Denizli", "Edirne", "Kayseri", "Konya", "Manisa", "Mersin", "Sakarya", "Tekirdağ", "Yalova"],
  3: ["Adana", "Bilecik", "Burdur", "Düzce", "Gaziantep", "Isparta", "Karabük", "Karaman", "Kırıkkale", "Kırklareli", "Kütahya", "Nevşehir", "Rize", "Samsun", "Trabzon", "Uşak", "Zonguldak"],
  4: ["Afyonkarahisar", "Aksaray", "Amasya", "Artvin", "Çorum", "Elazığ", "Erzincan", "Kastamonu", "Kırşehir", "Malatya", "Sivas"],
  5: ["Bartın", "Bayburt", "Çankırı", "Erzurum", "Giresun", "Hatay", "Kahramanmaraş", "Kilis", "Niğde", "Ordu", "Osmaniye", "Sinop", "Tokat", "Tunceli", "Yozgat"],
  6: ["Adıyaman", "Ağrı", "Ardahan", "Batman", "Bingöl", "Bitlis", "Diyarbakır", "Gümüşhane", "Hakkâri", "Iğdır", "Kars", "Mardin", "Muş", "Siirt", "Şanlıurfa", "Şırnak", "Van"],
};

export const REGION_SCHEME = "YATIRIM_TESVIK_9903";
export const REGION_VALID_FROM = "2025-05-30";

export const SME_THRESHOLDS = {
  validFrom: "2025-08-07",
  rows: [
    { scale: "MIKRO", maxEmployees: 9, maxRevenue: 10_000_000, maxBalance: 10_000_000 },
    { scale: "KUCUK", maxEmployees: 49, maxRevenue: 100_000_000, maxBalance: 100_000_000 },
    { scale: "ORTA", maxEmployees: 249, maxRevenue: 1_000_000_000, maxBalance: 1_000_000_000 },
  ],
} as const;

export { NACE } from "./nace";

